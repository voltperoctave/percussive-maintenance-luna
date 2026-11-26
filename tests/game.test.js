// The game rules, no LUNA needed. `npm test`.
import { describe, expect, it } from 'vitest';

await import('../game.js');
const PM = globalThis.PercussiveMaintenance;

const run = (s, seconds, input = {}) => {
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 60) events.push(...PM.step(s, input, 1 / 60));
  return events;
};
const playing = (seed = 7) => { const s = PM.create(seed); PM.step(s, { start: true }); return s; };

describe('Percussive Maintenance', () => {
  it('starts on the title screen and begins wave 1 on start', () => {
    const s = PM.create(1);
    expect(s.phase).toBe('title');
    PM.step(s, { start: true });
    expect([s.phase, s.wave, s.lives, s.score]).toEqual(['playing', 1, 3, 0]);
    expect(s.enemies).toHaveLength(40);
    expect(s.gobos).toHaveLength(4);
  });

  it('moves the formation sideways, then down and back at the edge', () => {
    const s = playing();
    s.rand = () => 0.99; // no enemy fire
    const x0 = s.enemies[0].x, y0 = s.enemies[0].y;
    run(s, 0.7);
    expect(s.enemies[0].x).toBeGreaterThan(x0);
    let guard = 0;
    while (s.formation.dir === 1 && guard++ < 2000) PM.step(s, {}, 1 / 60);
    expect(s.enemies[0].y).toBe(y0 + 16);
  });

  it('speeds up as gear is destroyed', () => {
    const s = playing();
    const full = PM.stepInterval(s);
    for (const e of s.enemies.slice(0, 35)) e.alive = false;
    expect(PM.stepInterval(s)).toBeLessThan(full / 3);
  });

  it('throws one mic at a time, and it destroys the gear it hits for points', () => {
    const s = playing();
    s.rand = () => 0.99;
    PM.step(s, { fire: true });
    PM.step(s, { fire: true });
    expect(s.mics).toHaveLength(1);
    const target = s.enemies.filter((e) => e.alive).reduce((a, b) => (b.y > a.y ? b : a));
    s.player.x = target.x + target.w / 2 - s.player.w / 2;
    s.mics = [];
    s.player.cool = 0;
    s.formation.stepT = -999; // hold the formation still
    s.gobos = [];              // nothing in the way
    run(s, 1, { fire: true });
    expect(s.score).toBeGreaterThanOrEqual(PM.ENEMY.tape.points);
    expect(s.enemies.some((e) => !e.alive)).toBe(true);
  });

  it('loses a life when hit, with a moment of safety, and ends at zero', () => {
    const s = playing();
    s.rand = () => 0.99;
    const p = s.player;
    s.shots.push({ kind: 'spark', x: p.x + 10, y: p.y + 5, w: 14, h: 18, vx: 0, vy: 0 });
    PM.step(s, {});
    expect(s.lives).toBe(2);
    s.shots.push({ kind: 'spark', x: p.x + 10, y: p.y + 5, w: 14, h: 18, vx: 0, vy: 0 });
    PM.step(s, {});
    expect(s.lives).toBe(2); // still invulnerable
    for (let i = 0; i < 2; i++) {
      p.hitT = 0;
      s.shots.push({ kind: 'spark', x: p.x + 10, y: p.y + 5, w: 14, h: 18, vx: 0, vy: 0 });
      PM.step(s, {});
    }
    expect([s.lives, s.phase]).toEqual([0, 'over']);
  });

  it('gobos soak up fire and wear down', () => {
    const s = playing();
    s.rand = () => 0.99;
    const g = s.gobos[0];
    s.shots.push({ kind: 'tape-loop', x: g.x + 10, y: g.y + 5, w: 14, h: 18, vx: 0, vy: 0 });
    PM.step(s, {});
    expect(g.hp).toBe(PM.GOBO_HP - 1);
    expect(s.lives).toBe(3);
  });

  it('power-ups: gaffer shields, talkback freezes, cable sweeps the lowest row, coffee doubles up', () => {
    const s = playing();
    s.rand = () => 0.99;
    const p = s.player;
    const drop = (kind) => { s.pickups.push({ kind, x: p.x, y: p.y, w: 28, h: 28 }); PM.step(s, {}); };
    drop('gaffer');
    expect(p.shield).toBe(3);
    s.shots.push({ kind: 'spark', x: p.x + 10, y: p.y + 5, w: 14, h: 18, vx: 0, vy: 0 });
    PM.step(s, {});
    expect([s.lives, p.shield]).toEqual([3, 2]);

    drop('talkback');
    const x = s.enemies[0].x;
    run(s, 1);
    expect(s.enemies[0].x).toBe(x);

    drop('cable');
    expect(s.enemies.filter((e) => e.row === 4).every((e) => !e.alive)).toBe(true);
    expect(s.enemies.filter((e) => e.row === 3).every((e) => e.alive)).toBe(true);

    drop('coffee');
    s.player.cool = 0;
    PM.step(s, { fire: true });
    s.player.cool = 0;
    PM.step(s, { fire: true });
    expect(s.mics).toHaveLength(2);
  });

  it('clears a wave, then the fourth wave is The Client', () => {
    const s = playing();
    s.rand = () => 0.99;
    for (let w = 1; w <= 3; w++) {
      for (const e of s.enemies) e.alive = false;
      PM.step(s, {});
      expect(s.phase).toBe('waveclear');
      run(s, 2);
    }
    expect(s.wave).toBe(4);
    expect(s.boss).toBeTruthy();
    expect(s.enemies).toHaveLength(0);
    const before = s.score;
    s.boss.hp = 1;
    s.mics.push({ x: s.boss.x + 40, y: s.boss.y + 40, w: 12, h: 24, spin: 0 });
    PM.step(s, {});
    expect(s.boss).toBeNull();
    expect(s.score).toBeGreaterThanOrEqual(before + PM.BOSS_POINTS);
    PM.step(s, {});
    expect(s.phase).toBe('waveclear');
  });

  it('ends the session if the gear reaches the assistant', () => {
    const s = playing();
    s.rand = () => 0.99;
    for (const e of s.enemies) e.y += s.H - 200;
    s.formation.stepT = 99;
    PM.step(s, {});
    expect(s.phase).toBe('over');
  });

  it('pauses and resumes, and keeps the high score', () => {
    const s = PM.create(3, 1000);
    PM.step(s, { start: true });
    PM.pause(s, true);
    expect(s.phase).toBe('paused');
    const x = s.enemies[0].x;
    run(s, 1);
    expect(s.enemies[0].x).toBe(x);
    PM.pause(s, false);
    expect(s.phase).toBe('playing');
    s.score = 990;
    s.enemies[0].alive = true;
    expect(s.hi).toBe(1000);
  });

  it('replays exactly from the same seed', () => {
    const a = playing(42), b = playing(42);
    run(a, 5, { fire: true, left: true });
    run(b, 5, { fire: true, left: true });
    expect(JSON.stringify([a.score, a.shots.length, a.enemies.map((e) => [e.x, e.y, e.alive])]))
      .toBe(JSON.stringify([b.score, b.shots.length, b.enemies.map((e) => [e.x, e.y, e.alive])]));
  });
});

describe('sprites', () => {
  it('every sprite name the game draws is in the sprite list', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
    globalThis.document = undefined;
    await import('../sprites.js');
    const names = new Set(globalThis.PMSprites.NAMES);
    const fixed = [...src.matchAll(/S\.draw\(g, '([a-z0-9-]+)'/g)].map((m) => m[1]);
    for (const n of fixed) expect(names.has(n), n).toBe(true);
    for (const t of Object.keys(PM.ENEMY)) for (const f of ['a', 'b', 'hit']) expect(names.has(`${t}-${f}`)).toBe(true);
    for (const k of PM.POWERUPS) expect(names.has(`pu-${k}`)).toBe(true);
    for (const shot of ['tape-loop', 'vu-needle', 'spark', 'note']) expect(names.has(shot)).toBe(true);
  });
});
