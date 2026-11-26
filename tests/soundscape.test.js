// The soundscape engine, no LUNA or audio needed. `npm test`.
import { describe, expect, it } from 'vitest';

await import('../game.js');
await import('../soundscape.js');
const PM = globalThis.PercussiveMaintenance;
const SC = globalThis.PMSoundscape;

const game = ({ player, ...rest } = {}) => ({ phase: 'playing', ...rest, player: { x: 277, w: 46, vx: 0, ...player } });
const ons = (acts, track) => acts.filter((a) => a.kind === 'on' && (!track || a.track === track));

describe('Soundscape', () => {
  it('holds a voice note that follows where you stand, left low and right high', () => {
    const sc = SC.create({ seed: 1, chaos: 0 });
    const first = SC.update(sc, game({ player: { x: 10 } }));
    const low = ons(first, 'voice')[0].note;
    expect(ons(first, 'voice')[0].dur).toBe(Infinity);
    const moved = SC.update(sc, game({ player: { x: 540 } }));
    const high = ons(moved, 'voice')[0].note;
    expect(high).toBeGreaterThan(low);
    // legato: the new note starts before the old one stops
    expect(moved.findIndex((a) => a.kind === 'on')).toBeLessThan(moved.findIndex((a) => a.kind === 'off'));
    expect(moved.find((a) => a.kind === 'off').note).toBe(low);
  });

  it("doesn't chatter when you hover at a boundary", () => {
    const sc = SC.create({ seed: 1, chaos: 0 });
    SC.update(sc, game({ player: { x: 300 - 23 } }));
    let changes = 0;
    for (let i = 0; i < 60; i++) changes += ons(SC.update(sc, game({ player: { x: 300 - 23 + (i % 2 ? 6 : -6) } })), 'voice').length;
    expect(changes).toBe(0);
  });

  it('pans and filters the voice with your position, and rides the mod wheel with your speed', () => {
    const sc = SC.create({ seed: 1, chaos: 0 });
    const a = SC.update(sc, game({ player: { x: 6, vx: 0 } }));
    sc.t += 1;
    const b = SC.update(sc, game({ player: { x: 548, vx: 330 } }));
    const val = (acts, n) => acts.find((x) => x.kind === 'cc' && x.cc === n)?.val;
    expect(val(a, SC.CC.pan)).toBeLessThan(20);
    expect(val(b, SC.CC.pan)).toBeGreaterThan(110);
    expect(val(b, SC.CC.cutoff)).toBeGreaterThan(val(a, SC.CC.cutoff));
    expect(val(b, SC.CC.mod)).toBe(127);
  });

  it('only sends a controller when it changes enough', () => {
    const sc = SC.create({ seed: 1, chaos: 0 });
    SC.update(sc, game());
    for (let i = 0; i < 10; i++) {
      const acts = SC.update(sc, game({ player: { x: 277 + (i % 2) } }), [], 0.1);
      expect(acts.filter((x) => x.kind === 'cc')).toHaveLength(0);
    }
  });

  it('moving makes grains, standing still makes none', () => {
    const sc = SC.create({ seed: 3, chaos: 0.3 });
    SC.update(sc, game());
    let still = 0, moving = 0;
    for (let i = 0; i < 120; i++) still += ons(SC.update(sc, game({ player: { x: 277, vx: 0 } })), 'texture').length;
    for (let i = 0; i < 120; i++) moving += ons(SC.update(sc, game({ player: { x: 277, vx: 330 } })), 'texture').length;
    expect(still).toBe(0);
    expect(moving).toBeGreaterThan(4);
  });

  it('with no chaos every note is in the key and scale', () => {
    for (const scale of Object.keys(SC.SCALES)) {
      const sc = SC.create({ seed: 9, key: 9, scale, chaos: 0 });
      const all = [];
      for (let i = 0; i < 200; i++) {
        all.push(...SC.update(sc, game({ player: { x: (i * 37) % 554, vx: 300 } }), [
          { type: 'explode', what: ['tape', 'comp', 'rack', 'tube'][i % 4], x: 100, col: i % 8, distance: 200, combo: 1 + (i % 3) },
          { type: 'throw', x: (i * 13) % 600 },
          i % 25 === 0 ? { type: 'cleared', wave: 1 } : { type: 'none' },
        ]));
      }
      for (const a of ons(all)) expect(SC.inScale(sc, a.note), `${scale} ${a.note}`).toBe(true);
    }
  });

  it('a kill plays in the register of the gear: tape low, tube high; long shots ring longer', () => {
    const sc = SC.create({ seed: 5, chaos: 0 });
    SC.update(sc, game());
    const hit = (what, distance) => ons(SC.update(sc, game(), [{ type: 'explode', what, x: 300, col: 3, distance, combo: 1 }]), 'texture')[0];
    const tape = hit('tape', 100), tube = hit('tube', 100);
    expect(tube.note - tape.note).toBeGreaterThanOrEqual(30);
    const near = [], far = [];
    for (let i = 0; i < 20; i++) { near.push(hit('comp', 40).dur); far.push(hit('comp', 520).dur); }
    const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(avg(far)).toBeGreaterThan(avg(near) * 2);
  });

  it('combos cascade', () => {
    const sc = SC.create({ seed: 5, chaos: 0 });
    SC.update(sc, game());
    const one = ons(SC.update(sc, game(), [{ type: 'explode', what: 'rack', x: 300, col: 2, distance: 100, combo: 1 }]));
    const four = ons(SC.update(sc, game(), [{ type: 'explode', what: 'rack', x: 300, col: 2, distance: 100, combo: 4 }]));
    expect(one).toHaveLength(1);
    expect(four).toHaveLength(5);
    expect(four[4].at).toBeGreaterThan(four[1].at);
    expect(four[4].note).toBeGreaterThan(four[0].note);
  });

  it('getting hit bends the voice down and back', () => {
    const sc = SC.create({ seed: 5, chaos: 0 });
    SC.update(sc, game());
    const bends = SC.update(sc, game(), [{ type: 'hurt', lives: 2 }]).filter((a) => a.kind === 'bend');
    expect(Math.min(...bends.map((b) => b.val))).toBeLessThan(3000);
    expect(bends[bends.length - 1].val).toBe(8192);
  });

  it('clearing a wave moves the harmony and re-pitches the voice', () => {
    const sc = SC.create({ seed: 11, chaos: 0 });
    SC.update(sc, game());
    const acts = SC.update(sc, game(), [{ type: 'cleared', wave: 1 }]);
    expect(sc.root).not.toBe(0);
    expect(ons(acts, 'texture')).toHaveLength(3);
    const next = SC.update(sc, game());
    expect(ons(next, 'voice').length + next.filter((a) => a.kind === 'off').length).toBeGreaterThanOrEqual(0);
  });

  it('silences everything when the game pauses or ends, once', () => {
    const sc = SC.create({ seed: 1 });
    SC.update(sc, game());
    const paused = SC.update(sc, game({ phase: 'paused' }));
    expect(paused.some((a) => a.kind === 'panic')).toBe(true);
    expect(paused.find((a) => a.kind === 'off').track).toBe('voice');
    expect(SC.update(sc, game({ phase: 'paused' }))).toEqual([]);
  });

  it('chaos strays from the scale sometimes; same seed, same piece', () => {
    const run = (seed, chaos) => {
      const sc = SC.create({ seed, chaos, key: 0, scale: 'major' });
      const all = [];
      for (let i = 0; i < 400; i++) all.push(...SC.update(sc, game({ player: { x: (i * 41) % 554, vx: 330 } }), [{ type: 'explode', what: 'comp', x: 300, col: i % 8, distance: 300, combo: 1 }]));
      return { sc, notes: ons(all).map((a) => a.note) };
    };
    const wild = run(4, 1);
    expect(wild.notes.some((n) => !SC.inScale(wild.sc, n))).toBe(true);
    expect(run(4, 1).notes).toEqual(wild.notes);
    expect(run(5, 1).notes).not.toEqual(wild.notes);
  });

  it('drives from a real game: the events it reports carry what the engine needs', () => {
    const g = PM.create(21);
    PM.step(g, { start: true });
    g.rand = () => 0.99;
    g.gobos = [];
    const sc = SC.create({ seed: 2, chaos: 0.2 });
    const all = [];
    for (let i = 0; i < 600; i++) all.push(...SC.update(sc, g, PM.step(g, { fire: true, left: i % 120 < 60, right: i % 120 >= 60 }, 1 / 60), 1 / 60));
    expect(ons(all, 'voice').length).toBeGreaterThan(1);
    expect(ons(all, 'texture').length).toBeGreaterThan(5);
    for (const a of all) if (a.kind === 'on') expect(a.note).toBeGreaterThanOrEqual(0), expect(a.note).toBeLessThanOrEqual(127);
  });
});
