// Percussive Maintenance: where the soundscape goes. A scheduler turns the engine's actions into
// timed calls on an output: LUNA instrument tracks (MIDI through the SDK, recordable) or a small
// built-in preview synth. Classic script: sets globalThis.PMOutputs.
(function (root) {
  'use strict';

  /** Plays engine actions on `getOut()`, honouring `at` delays and note lengths. */
  function createPlayer(getOut) {
    const held = new Map();   // "track:note" -> { track, note }
    const timers = new Set();
    const later = (ms, fn) => {
      if (!(ms > 0)) return fn();
      const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
      timers.add(id);
    };
    function panic() {
      for (const id of timers) clearTimeout(id);
      timers.clear();
      const out = getOut();
      out?.panic([...held.values()]);
      held.clear();
    }
    function apply(actions) {
      for (const a of actions) {
        if (a.kind === 'panic') { panic(); continue; }
        const out = getOut();
        if (!out) continue;
        if (a.kind === 'on') {
          later(a.at, () => {
            out.noteOn(a.track, a.note, a.vel, a.dur);
            held.set(`${a.track}:${a.note}`, { track: a.track, note: a.note });
            if (Number.isFinite(a.dur)) later(a.dur, () => { out.noteOff(a.track, a.note); held.delete(`${a.track}:${a.note}`); });
          });
        } else if (a.kind === 'off') {
          later(a.at, () => { out.noteOff(a.track, a.note); held.delete(`${a.track}:${a.note}`); });
        } else if (a.kind === 'cc') later(a.at, () => out.cc(a.track, a.cc, a.val));
        else if (a.kind === 'bend') later(a.at, () => out.bend(a.track, a.val));
      }
    }
    return { apply, panic, get held() { return held.size; } };
  }

  /**
   * MIDI to LUNA tracks. `target()` returns { midi, sessionUid, tracks: { voice, texture } }
   * (track uids) or undefined. Notes also reach LUNA's record input, so armed tracks record them.
   */
  function lunaOutput(target, onError = () => {}) {
    const send = (fn) => {
      const t = target();
      if (!t) return;
      Promise.resolve().then(() => fn(t)).catch(onError);
    };
    const uid = (t, track) => t.tracks[track];
    return {
      noteOn: (track, note, vel) => send((t) => uid(t, track) && t.midi.sendMidiNote(t.sessionUid, uid(t, track), note, vel, true)),
      noteOff: (track, note) => send((t) => uid(t, track) && t.midi.sendMidiNote(t.sessionUid, uid(t, track), note, 0, false)),
      cc: (track, cc, val) => send((t) => uid(t, track) && t.midi.sendController(t.sessionUid, uid(t, track), cc, val)),
      bend: (track, val) => send((t) => uid(t, track) && t.midi.sendMidi(t.sessionUid, uid(t, track), 0xe0, val & 0x7f, (val >> 7) & 0x7f)),
      panic: (held) => send(async (t) => {
        for (const h of held) if (uid(t, h.track)) await t.midi.sendMidiNote(t.sessionUid, uid(t, h.track), h.note, 0, false);
        for (const id of new Set(Object.values(t.tracks).filter(Boolean))) {
          await t.midi.sendController(t.sessionUid, id, 123, 0);   // all notes off
          await t.midi.sendMidi(t.sessionUid, id, 0xe0, 0, 64);     // bend back to centre
        }
      }),
    };
  }

  /** A small built-in synth so you can hear the idea without LUNA: a pad voice and bell texture. */
  function previewOutput() {
    let ac, master, voiceBus, filter, panner, lfo, lfoGain;
    const voices = new Map();
    let bend = 0;
    function init() {
      if (ac) return ac;
      ac = new (root.AudioContext || root.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.22;
      const delay = ac.createDelay(1); delay.delayTime.value = 0.34;
      const fb = ac.createGain(); fb.gain.value = 0.38;
      const wet = ac.createGain(); wet.gain.value = 0.32;
      master.connect(ac.destination); master.connect(delay); delay.connect(fb).connect(delay); delay.connect(wet).connect(ac.destination);
      filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900; filter.Q.value = 3;
      panner = ac.createStereoPanner();
      voiceBus = ac.createGain(); voiceBus.gain.value = 0.5;
      voiceBus.connect(filter).connect(panner).connect(master);
      lfo = ac.createOscillator(); lfo.frequency.value = 5; lfoGain = ac.createGain(); lfoGain.gain.value = 0; lfo.connect(lfoGain); lfo.start();
      return ac;
    }
    const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
    return {
      resume() { try { init().resume(); } catch { /* no audio */ } },
      noteOn(track, note, vel, dur) {
        try {
          const c = init(), t = c.currentTime, v = vel / 127;
          if (track === 'voice') {
            const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35 * v, t + 0.35);
            const oscs = [-7, 7].map((det) => {
              const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(note); o.det = det; o.detune.value = det + bend;
              lfoGain.connect(o.detune); o.connect(g); o.start(t); return o;
            });
            g.connect(voiceBus);
            voices.set(note, { g, oscs });
          } else {
            const g = c.createGain(), p = c.createStereoPanner(); p.pan.value = Math.random() * 1.4 - 0.7;
            const len = Math.max(0.15, (Number.isFinite(dur) ? dur : 1000) / 1000 * 1.4);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3 * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
            for (const [mult, type, lvl] of [[1, 'triangle', 1], [2.76, 'sine', 0.35]]) {
              const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = hz(note) * mult; og.gain.value = lvl;
              o.connect(og).connect(g); o.start(t); o.stop(t + len + 0.05);
            }
            g.connect(p).connect(master);
          }
        } catch { /* no audio */ }
      },
      noteOff(track, note) {
        if (track !== 'voice' || !ac) return;
        const v = voices.get(note);
        if (!v) return;
        voices.delete(note);
        const t = ac.currentTime;
        v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + 0.9);
        for (const o of v.oscs) o.stop(t + 1);
      },
      cc(track, cc, val) {
        if (track !== 'voice' || !ac) return;
        const t = ac.currentTime;
        if (cc === 74) filter.frequency.setTargetAtTime(180 * Math.pow(2, (val / 127) * 5.5), t, 0.05);
        else if (cc === 10) panner.pan.setTargetAtTime(val / 63.5 - 1, t, 0.05);
        else if (cc === 1) lfoGain.gain.setTargetAtTime((val / 127) * 25, t, 0.1);
      },
      bend(track, val) {
        if (track !== 'voice' || !ac) return;
        bend = ((val - 8192) / 8192) * 400;
        for (const v of voices.values()) for (const o of v.oscs) o.detune.setTargetAtTime(bend + o.det, ac.currentTime, 0.03);
      },
      panic() {
        if (!ac) return;
        for (const n of [...voices.keys()]) this.noteOff('voice', n);
        bend = 0;
      },
    };
  }

  root.PMOutputs = { createPlayer, lunaOutput, previewOutput };
})(globalThis);
