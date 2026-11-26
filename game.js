// Percussive Maintenance: the game rules. No DOM, no LUNA: state in, state out, so it can be
// tested. Classic script: sets globalThis.PercussiveMaintenance.
(function (root) {
  'use strict';

  const W = 600, H = 660;
  const PLAYER_Y = H - 64, PLAYER_W = 46, PLAYER_H = 52;
  const GOBO_Y = H - 182, GOBO_W = 46, GOBO_H = 74, GOBO_HP = 8;
  const COLS = 8, ROWS = 5, CELL_W = 56, CELL_H = 46, ENEMY_W = 42, ENEMY_H = 34;
  const TOP = 92;

  const ENEMY = {
    tape: { points: 10, shot: 'tape-loop' },
    comp: { points: 20, shot: 'vu-needle' },
    rack: { points: 30, shot: 'vu-needle' },
    tube: { points: 40, shot: 'spark' },
  };
  const ROW_SETS = [
    ['tube', 'rack', 'comp', 'comp', 'tape'],
    ['rack', 'tube', 'comp', 'tape', 'tape'],
    ['tube', 'tube', 'rack', 'comp', 'comp'],
  ];
  const POWERUPS = ['coffee', 'gaffer', 'cable', 'talkback'];
  const BOSS_POINTS = 500;

  /** Small seeded RNG so a game (and a test) can be replayed exactly. */
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  const isBossWave = (wave) => wave % 4 === 0;

  function create(seed = Date.now(), hi = 0) {
    return {
      W, H, phase: 'title', t: 0, seed, rand: rng(seed),
      score: 0, hi, lives: 3, wave: 0,
      player: { x: W / 2 - PLAYER_W / 2, y: PLAYER_Y, w: PLAYER_W, h: PLAYER_H, vx: 0, cool: 0, throwT: 0, hitT: 0, shield: 0, coffeeT: 0 },
      lastKillT: -99, combo: 0,
      mics: [], shots: [], pickups: [], effects: [], gobos: [], enemies: [],
      formation: { dir: 1, stepT: 0, frame: 0 }, boss: null,
      freezeT: 0, phaseT: 0, events: [],
    };
  }

  function makeGobos() {
    const gap = (W - 4 * GOBO_W) / 5;
    return [0, 1, 2, 3].map((i) => ({ x: gap + i * (GOBO_W + gap), y: GOBO_Y, w: GOBO_W, h: GOBO_H, hp: GOBO_HP }));
  }

  function startWave(s) {
    s.wave++;
    s.mics = []; s.shots = []; s.pickups = [];
    s.gobos = makeGobos();
    s.formation = { dir: 1, stepT: 0, frame: 0 };
    s.enemies = [];
    s.boss = null;
    if (isBossWave(s.wave)) {
      const hp = 30 + 10 * (s.wave / 4 - 1);
      s.boss = { x: W / 2 - 60, y: TOP + 2, w: 120, h: 152, hp, maxHp: hp, dir: 1, fireT: 1.5, hitT: 0, frame: 0, frameT: 0 };
    } else {
      const rows = ROW_SETS[(s.wave - 1) % ROW_SETS.length];
      const left = (W - COLS * CELL_W) / 2 + (CELL_W - ENEMY_W) / 2;
      const drop = Math.min(4, Math.floor((s.wave - 1) / 4)) * 12; // later waves start a little lower
      rows.forEach((type, r) => {
        for (let c = 0; c < COLS; c++) {
          s.enemies.push({ type, x: left + c * CELL_W, y: TOP + drop + r * CELL_H, w: ENEMY_W, h: ENEMY_H, col: c, row: r, alive: true });
        }
      });
    }
    s.total = s.enemies.length;
    s.phase = 'playing';
    s.events.push({ type: 'wave', wave: s.wave, boss: Boolean(s.boss) });
  }

  function start(s) {
    s.score = 0; s.lives = 3; s.wave = 0;
    Object.assign(s.player, { x: W / 2 - PLAYER_W / 2, vx: 0, cool: 0, throwT: 0, hitT: 0, shield: 0, coffeeT: 0 });
    s.lastKillT = -99; s.combo = 0;
    s.effects = []; s.freezeT = 0;
    startWave(s);
  }

  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const alive = (s) => s.enemies.filter((e) => e.alive);

  /** Seconds between formation steps: faster with fewer enemies left and on later waves. */
  function stepInterval(s) {
    const left = alive(s).length;
    const frac = s.total ? left / s.total : 1;
    return Math.max(0.045, (0.06 + 0.5 * frac) * Math.pow(0.9, s.wave - 1));
  }

  function addScore(s, n) {
    s.score += n;
    if (s.score > s.hi) s.hi = s.score;
  }

  /** `distance`: how far the mic flew (0 for a cable sweep). Kills within 0.6 s build a combo. */
  function kill(s, e, distance = 0) {
    e.alive = false;
    addScore(s, ENEMY[e.type].points);
    s.effects.push({ kind: 'pop', type: e.type, x: e.x, y: e.y, w: e.w, h: e.h, t: 0 });
    s.combo = s.t - s.lastKillT < 0.6 ? s.combo + 1 : 1;
    s.lastKillT = s.t;
    s.events.push({ type: 'explode', what: e.type, x: e.x + e.w / 2, y: e.y + e.h / 2, row: e.row, col: e.col, distance, combo: s.combo });
    if (s.rand() < 0.07) {
      const kind = POWERUPS[Math.floor(s.rand() * POWERUPS.length)];
      s.pickups.push({ kind, x: e.x + e.w / 2 - 14, y: e.y, w: 28, h: 28 });
    }
  }

  function hitPlayer(s) {
    const p = s.player;
    if (p.hitT > 0) return;
    if (p.shield > 0) { p.shield--; s.events.push({ type: 'shield' }); return; }
    s.lives--;
    p.hitT = 1.6;
    s.shots = [];
    s.events.push({ type: 'hurt', lives: s.lives });
    if (s.lives <= 0) gameOver(s);
  }

  function gameOver(s) {
    s.phase = 'over';
    s.phaseT = 0;
    s.events.push({ type: 'over', score: s.score });
  }

  function applyPowerup(s, kind) {
    const p = s.player;
    s.events.push({ type: 'powerup', kind });
    if (kind === 'coffee') p.coffeeT = 10;
    else if (kind === 'gaffer') p.shield = 3;
    else if (kind === 'talkback') { s.freezeT = 3; s.shots = []; }
    else if (kind === 'cable') {
      // Sweep the lowest row still standing (or hurt the boss).
      if (s.boss) { s.boss.hp -= 5; s.boss.hitT = 0.15; if (s.boss.hp <= 0) bossDown(s); return; }
      const list = alive(s);
      if (!list.length) return;
      const lowest = Math.max(...list.map((e) => e.row));
      for (const e of list) if (e.row === lowest) kill(s, e);
    }
  }

  function bossDown(s) {
    const b = s.boss;
    addScore(s, BOSS_POINTS);
    s.effects.push({ kind: 'boss', x: b.x, y: b.y, w: b.w, h: b.h, t: 0 });
    s.events.push({ type: 'explode', what: 'client', x: b.x + b.w / 2, y: b.y + b.h / 2, distance: 0, combo: 1 });
    s.boss = null;
  }

  function enemyFire(s, dt) {
    const rate = 0.55 + 0.14 * s.wave;
    if (s.rand() > rate * dt) return;
    const list = alive(s);
    if (!list.length) return;
    const cols = [...new Set(list.map((e) => e.col))];
    const col = cols[Math.floor(s.rand() * cols.length)];
    const shooter = list.filter((e) => e.col === col).reduce((a, b) => (b.y > a.y ? b : a));
    s.shots.push({ kind: ENEMY[shooter.type].shot, x: shooter.x + shooter.w / 2 - 7, y: shooter.y + shooter.h, w: 14, h: 18,
      vx: 0, vy: 150 + 10 * s.wave });
  }

  function stepFormation(s) {
    const list = alive(s);
    if (!list.length) return;
    const f = s.formation;
    const dx = 9 * f.dir;
    const minX = Math.min(...list.map((e) => e.x)), maxX = Math.max(...list.map((e) => e.x + e.w));
    if (minX + dx < 8 || maxX + dx > W - 8) {
      for (const e of list) e.y += 16;
      f.dir = -f.dir;
    } else {
      for (const e of list) e.x += dx;
    }
    f.frame ^= 1;
    s.events.push({ type: 'step', frame: f.frame });
    // Rack gear reaching the gobos flattens them; reaching the assistant ends the session.
    const bottom = Math.max(...list.map((e) => e.y + e.h));
    if (bottom >= GOBO_Y) for (const g of s.gobos) if (list.some((e) => overlap(e, g))) g.hp = 0;
    if (bottom >= PLAYER_Y) gameOver(s);
  }

  function stepBoss(s, dt) {
    const b = s.boss;
    b.frameT += dt;
    if (b.frameT > 0.5) { b.frameT = 0; b.frame ^= 1; }
    b.hitT = Math.max(0, b.hitT - dt);
    const speed = 80 + 20 * (s.wave / 4);
    b.x += b.dir * speed * dt;
    if (b.x < 10) { b.x = 10; b.dir = 1; }
    if (b.x + b.w > W - 10) { b.x = W - 10 - b.w; b.dir = -1; }
    b.fireT -= dt;
    if (b.fireT <= 0) {
      b.fireT = Math.max(0.7, 1.6 - 0.1 * (s.wave / 4));
      for (const vx of [-70, 0, 70]) {
        s.shots.push({ kind: 'note', x: b.x + b.w / 2 - 10, y: b.y + b.h - 10, w: 20, h: 20, vx, vy: 170 + 10 * (s.wave / 4) });
      }
      s.events.push({ type: 'boss-fire' });
    }
  }

  /**
   * Advance the game by `dt` seconds. `input` is { left, right, fire, start }.
   * Returns the events that happened (for sound), and leaves them on s.events until the next step.
   */
  function step(s, input = {}, dt = 1 / 60) {
    dt = Math.min(dt, 1 / 20); // a dropped frame must not let things tunnel
    s.events = [];
    s.t += dt;
    for (const fx of s.effects) fx.t += dt;
    s.effects = s.effects.filter((fx) => fx.t < (fx.kind === 'boss' ? 1.2 : 0.55));

    if (s.phase === 'title' || s.phase === 'over') {
      s.phaseT += dt;
      if (input.start && (s.phase === 'title' || s.phaseT > 0.8)) start(s);
      return s.events;
    }
    if (s.phase === 'paused') return s.events;
    if (s.phase === 'waveclear') {
      s.phaseT += dt;
      if (s.phaseT > 1.8) startWave(s);
      return s.events;
    }

    // ----- playing -----
    const p = s.player;
    const speed = p.coffeeT > 0 ? 330 : 260;
    const x0 = p.x;
    if (input.left) p.x -= speed * dt;
    if (input.right) p.x += speed * dt;
    p.x = Math.max(6, Math.min(W - 6 - p.w, p.x));
    p.vx = dt > 0 ? (p.x - x0) / dt : 0;
    p.cool = Math.max(0, p.cool - dt);
    p.throwT = Math.max(0, p.throwT - dt);
    p.hitT = Math.max(0, p.hitT - dt);
    p.coffeeT = Math.max(0, p.coffeeT - dt);

    const maxMics = p.coffeeT > 0 ? 2 : 1;
    if (input.fire && p.cool === 0 && s.mics.length < maxMics && p.hitT < 1.2) {
      s.mics.push({ x: p.x + p.w / 2 - 6, y: p.y - 18, w: 12, h: 24, spin: 0 });
      p.cool = p.coffeeT > 0 ? 0.16 : 0.28;
      p.throwT = 0.18;
      s.events.push({ type: 'throw', x: p.x + p.w / 2 });
    }

    // Mics fly up and spin.
    const micSpeed = p.coffeeT > 0 ? 620 : 470;
    for (const m of s.mics) { m.y -= micSpeed * dt; m.spin += dt * 14; }
    for (const m of s.mics) if (m.y + m.h <= 0) s.events.push({ type: 'miss', x: m.x + m.w / 2 });
    s.mics = s.mics.filter((m) => m.y + m.h > 0);

    const frozen = s.freezeT > 0;
    s.freezeT = Math.max(0, s.freezeT - dt);

    if (!frozen) {
      if (s.boss) stepBoss(s, dt);
      else {
        s.formation.stepT += dt;
        if (s.formation.stepT >= stepInterval(s)) { s.formation.stepT = 0; stepFormation(s); }
        if (s.phase !== 'playing') return s.events;
        enemyFire(s, dt);
      }
      for (const sh of s.shots) { sh.x += sh.vx * dt; sh.y += sh.vy * dt; }
    }
    s.shots = s.shots.filter((sh) => sh.y < H && sh.x > -30 && sh.x < W + 30);
    for (const pu of s.pickups) pu.y += 95 * dt;
    s.pickups = s.pickups.filter((pu) => pu.y < H);

    // Mics hit gear, the boss or the gobos.
    for (const m of s.mics) {
      if (m.dead) continue;
      for (const e of s.enemies) {
        if (e.alive && overlap(m, e)) { kill(s, e, PLAYER_Y - m.y); m.dead = true; break; }
      }
      if (m.dead) continue;
      if (s.boss && overlap(m, s.boss)) {
        m.dead = true;
        s.boss.hp--; s.boss.hitT = 0.12;
        addScore(s, 5);
        s.events.push({ type: 'boss-hit', hp: s.boss.hp, maxHp: s.boss.maxHp, x: m.x });
        if (s.boss.hp <= 0) bossDown(s);
        continue;
      }
      for (const g of s.gobos) if (g.hp > 0 && overlap(m, g)) { g.hp--; m.dead = true; break; }
    }
    s.mics = s.mics.filter((m) => !m.dead);

    // Incoming: gobos soak it up, otherwise it is the assistant's problem.
    for (const sh of s.shots) {
      for (const g of s.gobos) if (g.hp > 0 && overlap(sh, g)) { g.hp--; sh.dead = true; s.events.push({ type: 'gobo' }); break; }
      if (!sh.dead && overlap(sh, p)) { sh.dead = true; hitPlayer(s); }
    }
    s.shots = s.shots.filter((sh) => !sh.dead);

    for (const pu of s.pickups) if (overlap(pu, p)) { pu.dead = true; applyPowerup(s, pu.kind); }
    s.pickups = s.pickups.filter((pu) => !pu.dead);

    if (s.phase === 'playing' && !s.boss && alive(s).length === 0) {
      s.phase = 'waveclear'; s.phaseT = 0;
      addScore(s, 50 * s.wave);
      s.events.push({ type: 'cleared', wave: s.wave });
    }
    return s.events;
  }

  function pause(s, on = true) {
    if (on && s.phase === 'playing') { s.phase = 'paused'; s.events.push({ type: 'pause' }); }
    else if (!on && s.phase === 'paused') { s.phase = 'playing'; }
  }

  root.PercussiveMaintenance = {
    W, H, ENEMY, POWERUPS, BOSS_POINTS, GOBO_HP, rng, create, start, startWave, step, pause, isBossWave, stepInterval, overlap,
  };
})(globalThis);
