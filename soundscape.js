// Percussive Maintenance: the soundscape engine. Turns how you play (where you stand, how you
// move, how you destroy the gear) into musical actions for two instruments, with seeded,
// scale-constrained randomness. No DOM, no LUNA, no audio: actions out, so it can be tested.
// Classic script: sets globalThis.PMSoundscape.
//
// Actions: { kind: 'on', track, note, vel, dur, at }  (dur in ms; Infinity = held until 'off')
//          { kind: 'off', track, note, at }
//          { kind: 'cc', track, cc, val, at }
//          { kind: 'bend', track, val, at }          (0..16383, 8192 = centre)
//          { kind: 'panic' }                          (every note off, on every track)
// `at` is a delay in ms from now. Tracks: 'voice' (sustained, follows you) and 'texture'.
(function (root) {
  'use strict';

  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    'minor pentatonic': [0, 3, 5, 7, 10],
    'major pentatonic': [0, 2, 4, 7, 9],
    'whole tone': [0, 2, 4, 6, 8, 10],
    hirajoshi: [0, 2, 3, 7, 8],
  };
  const KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  // Register per kind of gear: tape machines thud low, tubes ring high.
  const OCTAVE = { tape: 36, comp: 48, rack: 60, tube: 72 };
  const CC = { mod: 1, pan: 10, cutoff: 74 };

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  function create({ seed = Date.now(), key = 2, scale = 'dorian', chaos = 0.3, density = 1, W = 600 } = {}) {
    return {
      seed, rand: rng(seed), key: ((key % 12) + 12) % 12, scale: SCALES[scale] ? scale : 'dorian',
      chaos: Math.max(0, Math.min(1, chaos)), density, W,
      root: 0,                 // scale steps the harmony has drifted (a new "chord" each wave)
      voice: null,             // held voice note
      voiceDeg: null,
      cc: {}, ccT: {},         // last sent controller values and times, per track:cc
      grain: 0, t: 0, active: [], playing: false,
    };
  }

  /** MIDI note for scale `degree` (any integer) above `base` (a C), in the key, plus the drift. */
  function note(sc, degree, base) {
    const steps = SCALES[sc.scale];
    const d = degree + sc.root;
    const oct = Math.floor(d / steps.length);
    const i = ((d % steps.length) + steps.length) % steps.length;
    return Math.max(0, Math.min(127, base + sc.key + oct * 12 + steps[i]));
  }

  function inScale(sc, n) {
    return SCALES[sc.scale].includes(((n - sc.key) % 12 + 12) % 12);
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function scatter(sc) { return sc.rand() * sc.chaos * 80; }

  /** With chaos, sometimes stray: a neighbouring degree, an octave jump, or a note outside the scale. */
  function wander(sc, degree, base) {
    let d = degree;
    if (sc.rand() < sc.chaos * 0.5) d += Math.round((sc.rand() * 2 - 1) * 3);
    let n = note(sc, d, base);
    if (sc.rand() < sc.chaos * 0.2) n += sc.rand() < 0.5 ? 12 : -12;
    if (sc.rand() < sc.chaos * 0.12) n += sc.rand() < 0.5 ? 1 : -1;
    return clamp(n, 0, 127);
  }

  function on(out, sc, track, n, vel, dur, at = 0) {
    out.push({ kind: 'on', track, note: n, vel: clamp(Math.round(vel), 1, 127), dur, at: Math.round(at) });
    if (track === 'texture' && Number.isFinite(dur)) sc.active.push(sc.t * 1000 + at + dur);
  }

  function cc(out, sc, track, num, val, force = false) {
    const v = clamp(Math.round(val), 0, 127);
    const key = `${track}:${num}`;
    if (!force && sc.cc[key] !== undefined && (Math.abs(sc.cc[key] - v) < 2 || sc.t - (sc.ccT[key] ?? -1) < 0.04)) return;
    sc.cc[key] = v; sc.ccT[key] = sc.t;
    out.push({ kind: 'cc', track, cc: num, val: v, at: 0 });
  }

  function stopVoice(out, sc) {
    if (sc.voice !== null) out.push({ kind: 'off', track: 'voice', note: sc.voice, at: 0 });
    sc.voice = null; sc.voiceDeg = null;
  }

  /** Texture voices still sounding (ms clock). Keeps grains from piling into mud. */
  function busy(sc) {
    const now = sc.t * 1000;
    sc.active = sc.active.filter((end) => end > now);
    return sc.active.length;
  }

  /**
   * Advance by `dt` seconds with the game's state and this frame's events. Returns actions.
   */
  function update(sc, game, events = [], dt = 1 / 60) {
    const out = [];
    sc.t += dt;
    const live = game.phase === 'playing';

    if (!live) {
      if (sc.playing) { stopVoice(out, sc); out.push({ kind: 'panic' }); sc.active = []; }
      sc.playing = false;
      return out;
    }
    sc.playing = true;

    const p = game.player;
    const f = clamp((p.x + p.w / 2) / sc.W, 0, 1);       // where you stand, 0 left .. 1 right
    const speed = Math.min(1, Math.abs(p.vx || 0) / 330); // how fast you move, 0 .. 1

    // ----- the voice: a held note that follows you, with hysteresis so it doesn't chatter -----
    const target = f * 10;
    if (sc.voiceDeg === null || Math.abs(target - sc.voiceDeg) > 0.8) {
      const deg = Math.round(target);
      const n = note(sc, deg, 48);
      if (n !== sc.voice) {
        const old = sc.voice;
        on(out, sc, 'voice', n, 64 + speed * 30, Infinity);  // new note first: legato, no gap
        if (old !== null) out.push({ kind: 'off', track: 'voice', note: old, at: 0 });
        sc.voice = n;
      }
      sc.voiceDeg = deg;
    }
    cc(out, sc, 'voice', CC.pan, f * 127);
    cc(out, sc, 'voice', CC.cutoff, 25 + f * 80 + speed * 22);
    cc(out, sc, 'voice', CC.mod, speed * 127);

    // ----- movement: a drizzle of grains, denser the faster you go -----
    sc.grain += dt * speed * (2.5 + sc.chaos * 7) * sc.density;
    while (sc.grain >= 1) {
      sc.grain -= 1;
      if (busy(sc) > 10) continue;
      const deg = Math.round(target) + Math.round((sc.rand() * 2 - 1) * 3);
      on(out, sc, 'texture', wander(sc, deg, 72), 22 + sc.rand() * 22, 300 + sc.rand() * 700, scatter(sc));
    }

    // ----- what happened -----
    for (const e of Array.isArray(events) ? events : []) {
      if (e.type === 'throw') {
        const deg = Math.round((e.x / sc.W) * 10) + 7;
        on(out, sc, 'texture', note(sc, deg, 60), 34, 220, scatter(sc));
      } else if (e.type === 'explode' && e.what !== 'client') {
        const base = OCTAVE[e.what] ?? 60;
        const deg = e.col ?? Math.round((e.x / sc.W) * 7);
        const vel = Math.min(118, 58 + (e.combo - 1) * 10 + sc.rand() * 12);
        const dur = (500 + (e.distance || 0) * 7) * (0.7 + sc.rand() * 0.6); // long shots ring longer
        on(out, sc, 'texture', wander(sc, deg, base), vel, dur, scatter(sc));
        if (e.combo >= 2) {                                                     // combos cascade upwards
          for (let k = 1; k <= Math.min(4, e.combo); k++) {
            on(out, sc, 'texture', note(sc, deg + k * 2, base), vel - k * 6, dur * 0.7, k * 85 + scatter(sc));
          }
        }
      } else if (e.type === 'explode' && e.what === 'client') {
        for (const [k, d] of [[0, 0], [1, 4], [2, 7], [3, 11]]) on(out, sc, 'texture', note(sc, d, 36), 96 - k * 8, 7000, k * 120);
      } else if (e.type === 'miss') {
        if (sc.rand() < 0.6) on(out, sc, 'texture', note(sc, Math.floor(sc.rand() * 7), 84), 18, 110, scatter(sc));
      } else if (e.type === 'hurt') {
        const steps = 8;
        for (let k = 1; k <= steps; k++) out.push({ kind: 'bend', track: 'voice', val: Math.round(8192 - (k / steps) * 6500), at: k * 70 });
        out.push({ kind: 'bend', track: 'voice', val: 8192, at: 1500 });
        on(out, sc, 'texture', note(sc, 0, 36), 92, 450); on(out, sc, 'texture', note(sc, 0, 36) + 1, 88, 450, 20);
      } else if (e.type === 'gobo') {
        if (sc.rand() < 0.5) on(out, sc, 'texture', note(sc, Math.floor(sc.rand() * 3), 36), 30, 140, scatter(sc));
      } else if (e.type === 'powerup') {
        for (const [k, d] of [[0, 0], [1, 2], [2, 4]]) on(out, sc, 'texture', note(sc, d + 7, 60), 48, 3200, k * 160);
      } else if (e.type === 'boss-hit') {
        // The Client's cluster rises as his patience runs out.
        const frac = e.maxHp ? 1 - e.hp / e.maxHp : 0.5;
        on(out, sc, 'texture', note(sc, Math.round(frac * 14), 48), 46, 260, scatter(sc));
      } else if (e.type === 'wave') {
        if (e.boss) { on(out, sc, 'texture', note(sc, 0, 24), 90, 5000); on(out, sc, 'texture', note(sc, 0, 24) + 1, 84, 5000, 60); }
      } else if (e.type === 'cleared') {
        // A new chord: the harmony drifts by a random step, then a slow triad marks it.
        const steps = [2, 3, 4, -2, -3, 1, -1];
        sc.root += steps[Math.floor(sc.rand() * steps.length)];
        if (sc.root > 14 || sc.root < -14) sc.root = 0;
        sc.voiceDeg = null; // re-pitch the voice in the new harmony
        for (const [k, d] of [[0, 0], [1, 2], [2, 4]]) on(out, sc, 'texture', note(sc, d, 48), 54, 4200, k * 200);
      }
    }
    return out;
  }

  /** Make it different: a new seed and harmony (for a new game), keeping the settings. */
  function reseed(sc, seed = Date.now()) {
    sc.seed = seed; sc.rand = rng(seed); sc.root = 0;
  }

  root.PMSoundscape = { SCALES, KEYS, OCTAVE, CC, create, update, reseed, note, inScale };
})(globalThis);
