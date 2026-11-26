// Percussive Maintenance: sprites. Each name loads assets/sprites/<name>.png; until that file
// exists, a stand-in is drawn in code so the game is always playable. Drop real art in and it
// replaces the stand-in automatically (no code changes).
(function (root) {
  'use strict';

  const C = {
    cream: '#f1dca8', paper: '#e9d3a1', brown: '#8a5a3c', dark: '#2a2220', ink: '#1b1514', steel: '#6f6a66',
    light: '#b9b1a8', gold: '#e8b923', orange: '#e2722b', red: '#c4161c', glow: '#ffb347', teal: '#4fb3a9', skin: '#e9b98f',
  };

  const NAMES = [
    'player-idle', 'player-throw', 'player-hit', 'life-icon',
    'mic', 'tape-loop', 'vu-needle', 'spark',
    'tape-a', 'tape-b', 'tape-hit', 'comp-a', 'comp-b', 'comp-hit', 'rack-a', 'rack-b', 'rack-hit', 'tube-a', 'tube-b', 'tube-hit',
    'explosion-1', 'explosion-2', 'explosion-3', 'explosion-4',
    'client-a', 'client-b', 'client-hit', 'client-defeated', 'note',
    'pu-coffee', 'pu-gaffer', 'pu-cable', 'pu-talkback',
    'gobo-1', 'gobo-2', 'gobo-3', 'gobo-4',
    'title', 'background', 'game-over', 'avatar',
  ];

  // ---------- drawing helpers ----------

  function rr(g, x, y, w, h, r, fill, stroke, lw = 2) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.stroke(); }
  }
  function circle(g, x, y, r, fill, stroke, lw = 2) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.stroke(); }
  }
  function line(g, x1, y1, x2, y2, color, lw = 2) {
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
    g.lineWidth = lw; g.strokeStyle = color; g.lineCap = 'round'; g.stroke();
  }
  function brows(g, x1, x2, y, w, angry = true) {
    line(g, x1 - w / 2, y - (angry ? 3 : 0), x1 + w / 2, y + (angry ? 3 : 0), C.ink, 3);
    line(g, x2 - w / 2, y + (angry ? 3 : 0), x2 + w / 2, y - (angry ? 3 : 0), C.ink, 3);
  }

  // ---------- stand-ins, drawn in a w x h box ----------

  function tape(g, w, h, frame, hit) {
    rr(g, 2, 4, w - 4, h - 6, 5, hit ? '#f3b49a' : C.paper, C.ink);
    const r = h * 0.27, y = h * 0.42;
    for (const [i, x] of [w * 0.29, w * 0.71].entries()) {
      circle(g, x, y, r, C.dark, C.ink);
      circle(g, x, y, r * 0.35, C.light);
      for (let k = 0; k < 3; k++) {
        const a = (frame ? 0.6 : 0) + k * 2.09 + i;
        line(g, x, y, x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, C.light, 2);
      }
      if (!hit) circle(g, x + 1, y + 1, r * 0.16, C.ink);
    }
    brows(g, w * 0.29, w * 0.71, y - r - 3, r * 1.2);
    rr(g, w * 0.36, h * 0.78, w * 0.28, h * 0.1, 2, C.dark);
    if (hit) for (let k = 0; k < 5; k++) line(g, w * 0.5, h * 0.5, w * 0.5 + Math.cos(k) * w * 0.6, h * 0.5 + Math.sin(k) * h * 0.6, C.orange, 2);
  }

  function comp(g, w, h, frame, hit) {
    rr(g, 0, h * 0.18, w, h * 0.66, 4, hit ? '#7a4b3c' : '#4a4442', C.ink);
    rr(g, 2, h * 0.24, 4, h * 0.54, 1, C.light); rr(g, w - 6, h * 0.24, 4, h * 0.54, 1, C.light);
    for (const x of [w * 0.32, w * 0.68]) {
      g.beginPath(); g.arc(x, h * 0.6, w * 0.15, Math.PI, 0); g.closePath();
      g.fillStyle = C.cream; g.fill(); g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke();
      const a = Math.PI + (hit ? Math.PI * 0.95 : frame ? Math.PI * 0.62 : Math.PI * 0.25);
      line(g, x, h * 0.6, x + Math.cos(a) * w * 0.13, h * 0.6 + Math.sin(a) * w * 0.13, C.red, 2);
    }
    brows(g, w * 0.32, w * 0.68, h * 0.3, w * 0.2);
    for (let k = 0; k < 4; k++) circle(g, w * (0.2 + k * 0.2), h * 0.76, 2.4, C.light);
    if (hit) for (let k = 0; k < 3; k++) circle(g, w * (0.3 + k * 0.2), h * 0.1 - k * 2, 4 + k, 'rgba(200,190,180,.7)');
  }

  function rack(g, w, h, frame, hit) {
    rr(g, 1, 1, w - 2, h - 2, 3, '#3b3433', C.ink);
    const n = 4, mw = (w - 10) / n;
    for (let k = 0; k < n; k++) {
      const x = 5 + k * mw + (hit && k % 2 ? 3 : 0), y = 4 + (hit && k % 2 ? -4 : 0);
      rr(g, x, y, mw - 2, h - 8, 2, k % 2 ? '#c7beb0' : '#9e9488', C.ink, 1.5);
      circle(g, x + (mw - 2) / 2, y + h * 0.28, 3.5, C.dark);
      circle(g, x + (mw - 2) / 2, y + h * 0.5, 2.5, (frame + k) % 2 ? C.red : '#4b2222');
      // teeth
      rr(g, x + 2, y + h * 0.66, mw - 6, h * 0.12, 1, C.cream, C.ink, 1);
    }
    brows(g, w * 0.32, w * 0.68, h * 0.12, w * 0.22);
  }

  function tube(g, w, h, frame, hit) {
    const glow = hit ? '#ffffff' : frame ? C.glow : C.orange;
    for (const x of [w * 0.25, w * 0.5, w * 0.75]) {
      g.save();
      g.shadowColor = glow; g.shadowBlur = frame || hit ? 10 : 4;
      rr(g, x - 6, 2, 12, h * 0.42, 6, 'rgba(255,220,170,.35)', C.ink, 1.5);
      g.restore();
      rr(g, x - 3, h * 0.14, 6, h * 0.22, 2, glow);
    }
    rr(g, 2, h * 0.44, w - 4, h * 0.52, 4, hit ? '#a0523a' : C.brown, C.ink);
    circle(g, w * 0.35, h * 0.66, 4.5, C.cream, C.ink, 1.5); circle(g, w * 0.65, h * 0.66, 4.5, C.cream, C.ink, 1.5);
    circle(g, w * 0.35 + 1, h * 0.67, 2, C.ink); circle(g, w * 0.65 - 1, h * 0.67, 2, C.ink);
    brows(g, w * 0.35, w * 0.65, h * 0.55, w * 0.18);
    line(g, w * 0.4, h * 0.85, w * 0.6, h * 0.85, C.ink, 2);
    if (hit) for (let k = 0; k < 3; k++) line(g, w * (0.25 + k * 0.25) - 4, h * 0.1, w * (0.25 + k * 0.25) + 3, h * 0.3, C.ink, 1.5);
  }

  function player(g, w, h, pose) {
    // From behind: shoulders, head, headphones round the neck, a lanyard.
    rr(g, w * 0.12, h * 0.48, w * 0.76, h * 0.5, 10, pose === 'hit' ? '#6b5a55' : '#3e5b73', C.ink);
    circle(g, w * 0.5, h * 0.36, w * 0.24, '#5b3a2a', C.ink);
    g.beginPath(); g.arc(w * 0.5, h * 0.5, w * 0.27, Math.PI * 0.1, Math.PI * 0.9); g.lineWidth = 4; g.strokeStyle = C.dark; g.stroke();
    circle(g, w * 0.25, h * 0.56, 5, C.dark); circle(g, w * 0.75, h * 0.56, 5, C.dark);
    line(g, w * 0.42, h * 0.62, w * 0.5, h * 0.84, C.red, 2); line(g, w * 0.58, h * 0.62, w * 0.5, h * 0.84, C.red, 2);
    if (pose === 'throw') {
      line(g, w * 0.8, h * 0.6, w * 0.92, h * 0.12, C.skin, 6);
      circle(g, w * 0.92, h * 0.1, 4, C.skin, C.ink, 1);
    } else {
      line(g, w * 0.82, h * 0.62, w * 0.94, h * 0.4, C.skin, 6);
    }
    line(g, w * 0.18, h * 0.62, w * 0.08, h * 0.84, C.skin, 6);
    if (pose === 'hit') {
      for (let k = 0; k < 4; k++) {
        g.beginPath(); g.ellipse(w * (0.3 + k * 0.14), h * (0.3 + (k % 2) * 0.3), 8, 4, k, 0, Math.PI * 2);
        g.lineWidth = 2; g.strokeStyle = C.brown; g.stroke();
      }
    }
  }

  function client(g, w, h, frame, state) {
    const suit = state === 'hit' ? '#5e4b52' : '#2f3a52';
    rr(g, w * 0.2, h * 0.45, w * 0.6, h * 0.55, 14, suit, C.ink);
    g.beginPath(); g.moveTo(w * 0.5, h * 0.45); g.lineTo(w * 0.44, h * 0.62); g.lineTo(w * 0.5, h * 0.8); g.lineTo(w * 0.56, h * 0.62); g.closePath();
    g.fillStyle = C.cream; g.fill();
    line(g, w * 0.5, h * 0.5, w * 0.5, h * 0.72, C.red, 4);
    circle(g, w * 0.5, h * 0.3, w * 0.17, C.skin, C.ink);
    // hair, sunglasses, smirk
    g.beginPath(); g.arc(w * 0.5, h * 0.26, w * 0.17, Math.PI * 1.05, Math.PI * 1.95); g.fillStyle = '#6b4b2a'; g.fill();
    const tilt = state === 'hit' ? 0.25 : 0;
    g.save(); g.translate(w * 0.5, h * 0.3); g.rotate(tilt);
    rr(g, -w * 0.15, -h * 0.03, w * 0.13, h * 0.06, 3, C.ink); rr(g, w * 0.02, -h * 0.03, w * 0.13, h * 0.06, 3, C.ink);
    line(g, -w * 0.02, -h * 0.01, w * 0.02, -h * 0.01, C.ink, 2);
    g.restore();
    if (state === 'defeated') line(g, w * 0.44, h * 0.4, w * 0.56, h * 0.39, C.ink, 2);
    else { g.beginPath(); g.arc(w * 0.52, h * 0.37, w * 0.05, 0.1, Math.PI * 0.8); g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke(); }
    // arms, then coffee (left) and phone (right); phone up on frame b
    line(g, w * 0.24, h * 0.55, w * 0.12, h * 0.64, suit, 9);
    line(g, w * 0.76, h * 0.55, w * 0.88, frame ? h * 0.44 : h * 0.62, suit, 9)
    rr(g, w * 0.06, h * 0.55, w * 0.1, h * 0.16, 3, state === 'hit' ? '#d9c3a0' : C.cream, C.ink);
    rr(g, w * 0.06, h * 0.55, w * 0.1, h * 0.04, 2, C.brown);
    if (state === 'hit') for (let k = 0; k < 3; k++) circle(g, w * 0.11 + k * 4, h * 0.76 + k * 6, 3, C.brown);
    rr(g, w * 0.84, frame ? h * 0.32 : h * 0.55, w * 0.08, h * 0.14, 3, C.ink);
    rr(g, w * 0.855, frame ? h * 0.34 : h * 0.57, w * 0.05, h * 0.1, 2, C.teal);
    if (state === 'defeated') {
      rr(g, w * 0.3, h * 0.6, w * 0.4, h * 0.18, 2, C.gold, C.ink);
      g.fillStyle = C.ink; g.font = `bold ${Math.round(h * 0.06)}px sans-serif`; g.textAlign = 'center';
      g.fillText('sounds great', w * 0.5, h * 0.7); g.fillText('mate', w * 0.5, h * 0.76);
    }
  }

  function explosion(g, w, h, k) {
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) * [0.2, 0.42, 0.48, 0.5][k - 1];
    if (k < 4) {
      circle(g, cx, cy, r, k === 1 ? C.cream : C.orange);
      circle(g, cx, cy, r * 0.6, k === 1 ? C.glow : C.gold);
    }
    if (k >= 2) for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + k, d = r * (0.8 + k * 0.15);
      circle(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, k === 4 ? 3 : 2.5, i % 3 ? C.light : C.ink);
    }
    if (k >= 3) for (let i = 0; i < 4; i++) circle(g, cx + (i - 1.5) * r * 0.5, cy - r * 0.2 * i, r * 0.35, 'rgba(120,110,105,.45)');
  }

  function gobo(g, w, h, stage) {
    const dent = stage - 1;
    rr(g, 2, 0, w - 4, h - 8, 6, ['#6d5a49', '#665343', '#5a493b', '#4a3c31'][dent], C.ink);
    for (let k = 1; k < 6; k++) line(g, 4 + k * (w - 8) / 6, 3, 4 + k * (w - 8) / 6, h - 11, 'rgba(0,0,0,.25)', 1);
    for (let k = 0; k < dent * 2; k++) circle(g, 8 + ((k * 23) % (w - 16)), 6 + ((k * 13) % (h - 18)), 4 + (k % 3), 'rgba(0,0,0,.45)');
    circle(g, 10, h - 4, 4, C.dark); circle(g, w - 10, h - 4, 4, C.dark);
  }

  const STAND_INS = {
    'tape-a': (g, w, h) => tape(g, w, h, 0), 'tape-b': (g, w, h) => tape(g, w, h, 1), 'tape-hit': (g, w, h) => tape(g, w, h, 0, true),
    'comp-a': (g, w, h) => comp(g, w, h, 0), 'comp-b': (g, w, h) => comp(g, w, h, 1), 'comp-hit': (g, w, h) => comp(g, w, h, 0, true),
    'rack-a': (g, w, h) => rack(g, w, h, 0), 'rack-b': (g, w, h) => rack(g, w, h, 1), 'rack-hit': (g, w, h) => rack(g, w, h, 0, true),
    'tube-a': (g, w, h) => tube(g, w, h, 0), 'tube-b': (g, w, h) => tube(g, w, h, 1), 'tube-hit': (g, w, h) => tube(g, w, h, 0, true),
    'player-idle': (g, w, h) => player(g, w, h, 'idle'), 'player-throw': (g, w, h) => player(g, w, h, 'throw'), 'player-hit': (g, w, h) => player(g, w, h, 'hit'),
    'life-icon': (g, w, h) => { circle(g, w / 2, h * 0.42, w * 0.3, '#5b3a2a', C.ink); rr(g, w * 0.15, h * 0.68, w * 0.7, h * 0.3, 5, '#3e5b73', C.ink); },
    mic: (g, w, h) => { rr(g, w * 0.3, h * 0.38, w * 0.4, h * 0.6, 3, C.dark, C.ink); circle(g, w / 2, h * 0.24, w * 0.42, '#9a9590', C.ink); for (let k = -1; k <= 1; k++) line(g, w * 0.2, h * (0.24 + k * 0.08), w * 0.8, h * (0.24 + k * 0.08), C.steel, 1); },
    'tape-loop': (g, w, h) => { g.beginPath(); for (let t = 0; t < 12.6; t += 0.2) g.lineTo(w / 2 + Math.sin(t) * w * 0.4, h * 0.1 + t / 12.6 * h * 0.8 + Math.cos(t * 2) * 2); g.lineWidth = 3; g.strokeStyle = C.brown; g.stroke(); },
    'vu-needle': (g, w, h) => { line(g, w * 0.2, h * 0.9, w * 0.8, h * 0.1, C.red, 3); circle(g, w * 0.2, h * 0.9, 3, C.ink); },
    spark: (g, w, h) => { g.save(); g.shadowColor = C.glow; g.shadowBlur = 8; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? w * 0.18 : w * 0.48, a = k * Math.PI / 5; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.closePath(); g.fillStyle = C.gold; g.fill(); g.restore(); },
    note: (g, w, h) => { rr(g, 1, 1, w - 2, h - 2, 2, C.gold, C.ink, 1.5); for (let k = 1; k < 4; k++) line(g, w * 0.2, h * k / 4.4 + 2, w * 0.8, h * k / 4.4 + 2, C.ink, 1); },
    'client-a': (g, w, h) => client(g, w, h, 0), 'client-b': (g, w, h) => client(g, w, h, 1),
    'client-hit': (g, w, h) => client(g, w, h, 0, 'hit'), 'client-defeated': (g, w, h) => client(g, w, h, 0, 'defeated'),
    'explosion-1': (g, w, h) => explosion(g, w, h, 1), 'explosion-2': (g, w, h) => explosion(g, w, h, 2),
    'explosion-3': (g, w, h) => explosion(g, w, h, 3), 'explosion-4': (g, w, h) => explosion(g, w, h, 4),
    'pu-coffee': (g, w, h) => { g.beginPath(); g.moveTo(w * 0.22, h * 0.25); g.lineTo(w * 0.78, h * 0.25); g.lineTo(w * 0.68, h * 0.95); g.lineTo(w * 0.32, h * 0.95); g.closePath(); g.fillStyle = C.cream; g.fill(); g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke(); rr(g, w * 0.18, h * 0.14, w * 0.64, h * 0.13, 3, C.brown, C.ink); rr(g, w * 0.3, h * 0.48, w * 0.4, h * 0.2, 2, C.brown); },
    'pu-gaffer': (g, w, h) => { circle(g, w / 2, h / 2, w * 0.44, '#5d5956', C.ink); circle(g, w / 2, h / 2, w * 0.2, C.dark, C.ink); },
    'pu-cable': (g, w, h) => { for (let k = 0; k < 3; k++) circle(g, w / 2, h / 2, w * (0.18 + k * 0.1), null, C.ink, 3); line(g, w * 0.78, h * 0.6, w * 0.95, h * 0.95, C.ink, 3); },
    'pu-talkback': (g, w, h) => { rr(g, w * 0.08, h * 0.3, w * 0.84, h * 0.6, 5, '#4a4442', C.ink); circle(g, w / 2, h * 0.52, w * 0.28, C.red, C.ink); },
    'gobo-1': (g, w, h) => gobo(g, w, h, 1), 'gobo-2': (g, w, h) => gobo(g, w, h, 2), 'gobo-3': (g, w, h) => gobo(g, w, h, 3), 'gobo-4': (g, w, h) => gobo(g, w, h, 4),
    background: (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, '#120e0e'); grad.addColorStop(1, '#231b19');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 6; k++) rr(g, k < 3 ? 8 + k * 26 : w - 34 - (k - 3) * 26, h * 0.2 + (k % 3) * 18, 22, h * 0.7, 3, 'rgba(255,255,255,.035)');
      g.beginPath(); g.moveTo(0, h * 0.86); g.bezierCurveTo(w * 0.3, h * 0.8, w * 0.6, h * 0.95, w, h * 0.84); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.05)'; g.stroke();
    },
  };

  // ---------- loading and drawing ----------

  const images = new Map();   // name -> HTMLImageElement once loaded
  const cache = new Map();    // stand-in canvases by name@WxH

  function load(base = 'assets/sprites/') {
    return Promise.all(NAMES.map((name) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { images.set(name, img); resolve(); };
      img.onerror = () => resolve();
      img.src = `${base}${name}.png`;
    })));
  }

  function standIn(name, w, h) {
    const draw = STAND_INS[name];
    if (!draw) return null;
    const key = `${name}@${Math.round(w)}x${Math.round(h)}@${root.devicePixelRatio || 1}`;
    let c = cache.get(key);
    if (!c) {
      const dpr = root.devicePixelRatio || 1;
      c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      draw(g, w, h);
      cache.set(key, c);
    }
    return c;
  }

  /** Draw `name` into the box (x, y, w, h); real art keeps its aspect and is centred. */
  function draw(g, name, x, y, w, h, { alpha = 1, rotate = 0, flash = false } = {}) {
    const img = images.get(name);
    g.save();
    g.globalAlpha = alpha;
    if (rotate) { g.translate(x + w / 2, y + h / 2); g.rotate(rotate); g.translate(-(x + w / 2), -(y + h / 2)); }
    const paint = () => {
      if (img) {
        const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
        const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
        g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      } else {
        const c = standIn(name, w, h);
        if (c) g.drawImage(c, x, y, w, h);
      }
    };
    paint();
    if (flash) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * 0.6; paint(); } // brighten the sprite only
    g.restore();
  }

  root.PMSprites = { NAMES, load, draw, has: (name) => images.has(name), C };
})(globalThis);
