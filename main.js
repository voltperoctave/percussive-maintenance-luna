// Percussive Maintenance for LUNA: screen, keys, sound and LUNA. The rules live in game.js and
// the art in sprites.js.

const PM = globalThis.PercussiveMaintenance;
const S = globalThis.PMSprites;
const V = globalThis.PERCUSSIVE_MAINTENANCE ?? { version: '?', stage: '' };
const STORE = 'com.eventfieldaudio.percussivemaintenance.luna:';
const store = {
  get(k, d) { try { const v = localStorage.getItem(STORE + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(STORE + k, JSON.stringify(v)); } catch { /* storage may be unavailable */ } },
};

const SC = globalThis.PMSoundscape;
const OUT = globalThis.PMOutputs;
const $ = (id) => document.getElementById(id);

// ---------- soundscape settings ----------

const DEFAULTS = { on: true, output: 'luna', voiceTrack: '', textureTrack: '', key: 2, scale: 'dorian', chaos: 30, density: 100, newSeed: true, seed: 0 };
const settings = { ...DEFAULTS, ...store.get('soundscape', {}) };
const saveSettings = () => store.set('soundscape', settings);
let scape = SC.create({ seed: settings.seed || Date.now(), key: settings.key, scale: settings.scale, chaos: settings.chaos / 100, density: settings.density / 100, W: PM.W });
if (!settings.seed) { settings.seed = scape.seed >>> 0; saveSettings(); }
const lunaState = { luna: undefined, session: undefined, midi: undefined };
const preview = OUT.previewOutput();
const lunaOut = OUT.lunaOutput(() => {
  const { session, midi } = lunaState;
  if (!session || !midi) return undefined;
  const byName = (name) => (name ? session.tracks.items.find((t) => t.name.value === name)?.id : undefined);
  return { midi, sessionUid: session.uid, tracks: { voice: byName(settings.voiceTrack), texture: byName(settings.textureTrack) } };
}, (err) => panelStatus(`LUNA: ${err?.message ?? err}`));
const scapePlayer = OUT.createPlayer(() => (!settings.on ? undefined : settings.output === 'luna' ? lunaOut : preview));

function applyScapeSettings() {
  scape.key = settings.key; scape.scale = settings.scale; scape.chaos = settings.chaos / 100; scape.density = settings.density / 100;
}

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const { W, H } = PM;
let game = PM.create(Date.now(), store.get('hi', 0));
let pausedBy = '';   // why we paused: 'you', 'luna', 'focus'

// ---------- layout ----------

let scale = 1, ox = 0, oy = 0;
function fit() {
  const dpr = devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
  scale = Math.min(innerWidth / W, innerHeight / H);
  ox = (innerWidth - W * scale) / 2;
  oy = (innerHeight - H * scale) / 2;
  g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
}
addEventListener('resize', fit);

// ---------- keys ----------

const keys = new Set();
let startPressed = false;
const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', 'KeyA', 'KeyD', 'KeyW', 'Enter', 'KeyP', 'Escape', 'KeyM', 'KeyN', 'KeyS', 'KeyR']);
addEventListener('keydown', (ev) => {
  if (panelOpen()) { if (ev.code === 'Escape') { ev.preventDefault(); closePanel(); } return; }
  if (!GAME_KEYS.has(ev.code)) return;
  if (settings.on && settings.output === 'preview') preview.resume(); // audio may only start after a key or click
  if (ev.code === 'KeyS') { ev.preventDefault(); openPanel(); return; }
  if (ev.code === 'KeyR') { ev.preventDefault(); if (!ev.repeat) toggleLunaRecord(); return; }
  if (ev.code === 'KeyN') { ev.preventDefault(); if (!ev.repeat) setScapeOn(!settings.on); return; }
  ev.preventDefault(); // keep Space etc. away from LUNA while you play
  if (ev.repeat && (ev.code === 'KeyP' || ev.code === 'Escape' || ev.code === 'KeyM')) return;
  keys.add(ev.code);
  if (ev.code === 'Space' || ev.code === 'Enter') startPressed = true;
  if (ev.code === 'KeyP' || ev.code === 'Escape') togglePause();
  if (ev.code === 'KeyM') { sound.on = !sound.on; store.set('sound', sound.on); if (sound.on) sound.blip(660, 0.08); }
});
addEventListener('keyup', (ev) => keys.delete(ev.code));
addEventListener('blur', () => { keys.clear(); if (game.phase === 'playing') { PM.pause(game, true); pausedBy = 'focus'; } });
canvas.addEventListener('pointerdown', () => { canvas.focus(); startPressed = true; if (game.phase === 'paused' && pausedBy !== 'luna') { PM.pause(game, false); pausedBy = ''; } });

function togglePause() {
  if (game.phase === 'playing') { PM.pause(game, true); pausedBy = 'you'; }
  else if (game.phase === 'paused') { PM.pause(game, false); pausedBy = ''; }
}

// ---------- sound (off until you press M) ----------

const sound = {
  on: store.get('sound', false),
  ctx: null,
  ac() { this.ctx ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); return this.ctx; },
  blip(freq, dur = 0.08, type = 'square', vol = 0.06, slide = 0) {
    if (!this.on) return;
    try {
      const ac = this.ac(), t = ac.currentTime, o = ac.createOscillator(), v = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch { /* no audio here */ }
  },
  noise(dur = 0.25, vol = 0.08) {
    if (!this.on) return;
    try {
      const ac = this.ac(), n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ac.createBufferSource(), v = ac.createGain();
      src.buffer = buf; v.gain.value = vol; src.connect(v).connect(ac.destination); src.start();
    } catch { /* no audio here */ }
  },
};
function play(events) {
  for (const e of events) {
    if (e.type === 'throw') sound.blip(880, 0.07, 'square', 0.04, 400);
    else if (e.type === 'explode') { sound.noise(e.what === 'client' ? 0.8 : 0.22, e.what === 'client' ? 0.14 : 0.07); }
    else if (e.type === 'step') sound.blip(e.frame ? 98 : 82, 0.06, 'triangle', 0.05);
    else if (e.type === 'hurt') sound.blip(220, 0.4, 'sawtooth', 0.06, -180);
    else if (e.type === 'powerup') [523, 659, 784].forEach((f, i) => setTimeout(() => sound.blip(f, 0.08, 'square', 0.04), i * 70));
    else if (e.type === 'cleared') [392, 523, 659, 784].forEach((f, i) => setTimeout(() => sound.blip(f, 0.1, 'triangle', 0.05), i * 90));
    else if (e.type === 'over') [392, 330, 262, 196].forEach((f, i) => setTimeout(() => sound.blip(f, 0.18, 'triangle', 0.06), i * 160));
    else if (e.type === 'boss-hit' || e.type === 'gobo') sound.blip(160, 0.05, 'square', 0.03);
    else if (e.type === 'shield') sound.blip(1200, 0.1, 'sine', 0.05, -600);
  }
}

// ---------- drawing ----------

const FONT = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
function text(str, x, y, { size = 14, color = '#ece4da', align = 'left', weight = 600, track = 0 } = {}) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  if ('letterSpacing' in g) g.letterSpacing = `${track}px`;
  g.fillText(str, x, y);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
}

function drawHud() {
  const band = g.createLinearGradient(0, 0, 0, 84);
  band.addColorStop(0, 'rgba(10,8,8,.82)'); band.addColorStop(0.62, 'rgba(10,8,8,.6)'); band.addColorStop(1, 'rgba(10,8,8,0)');
  g.fillStyle = band; g.fillRect(0, 0, W, 84);
  text('SCORE', 14, 20, { size: 10, color: '#9b918f', track: 2 });
  text(String(game.score).padStart(6, '0'), 14, 42, { size: 20, weight: 800, color: '#f1dca8' });
  text('HIGH', W / 2, 20, { size: 10, color: '#9b918f', align: 'center', track: 2 });
  text(String(game.hi).padStart(6, '0'), W / 2, 42, { size: 20, weight: 800, align: 'center' });
  text(PM.isBossWave(game.wave) ? `WAVE ${game.wave}  THE CLIENT` : `WAVE ${game.wave}`, W - 14, 20, { size: 10, color: '#9b918f', align: 'right', track: 2 });
  for (let i = 0; i < game.lives; i++) S.draw(g, 'life-icon', W - 36 - i * 28, 26, 22, 22);
  // power-ups in effect
  const p = game.player;
  let x = 14;
  const tag = (name, label) => { S.draw(g, name, x, 60, 18, 18); text(label, x + 22, 74, { size: 11, color: '#e8b923' }); x += 92; };
  if (p.coffeeT > 0) tag('pu-coffee', `${Math.ceil(p.coffeeT)}s`);
  if (p.shield > 0) tag('pu-gaffer', `x${p.shield}`);
  if (game.freezeT > 0) tag('pu-talkback', `${Math.ceil(game.freezeT)}s`);
  const t = lunaState.session?.transport;
  if (t?.punchedIn.value === true || (t?.recordEnabled.value === true && t?.playing.value === true)) {
    g.fillStyle = '#c4161c'; g.beginPath(); g.arc(W - 64, 70, 5, 0, Math.PI * 2); g.fill();
    text('REC', W - 54, 74, { size: 11, weight: 800, color: '#ff6a5c', track: 2 });
  }
}

function drawPlay() {
  const f = game.formation.frame;
  const grow = (o, k) => [o.x - (o.w * (k - 1)) / 2, o.y - (o.h * (k - 1)) / 2, o.w * k, o.h * k];
  for (const e of game.enemies) if (e.alive) S.draw(g, `${e.type}-${f ? 'b' : 'a'}`, ...grow(e, 1.25));
  if (game.boss) {
    const b = game.boss;
    S.draw(g, b.hitT > 0 ? 'client-hit' : `client-${b.frame ? 'b' : 'a'}`, b.x, b.y, b.w, b.h, { flash: b.hitT > 0 });
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(b.x + 10, b.y - 10, b.w - 20, 5);
    g.fillStyle = '#c4161c'; g.fillRect(b.x + 10, b.y - 10, (b.w - 20) * Math.max(0, b.hp / b.maxHp), 5);
  }
  for (const gb of game.gobos) if (gb.hp > 0) {
    const stage = gb.hp > 6 ? 1 : gb.hp > 4 ? 2 : gb.hp > 2 ? 3 : 4;
    S.draw(g, `gobo-${stage}`, gb.x, gb.y, gb.w, gb.h);
  }
  for (const fx of game.effects) {
    if (fx.kind === 'pop') {
      if (fx.t < 0.1) S.draw(g, `${fx.type}-hit`, ...grow(fx, 1.25));
      else S.draw(g, `explosion-${Math.min(4, 1 + Math.floor((fx.t - 0.1) / 0.11))}`, ...grow(fx, 1.6));
    } else if (fx.kind === 'boss') {
      if (fx.t < 0.5) S.draw(g, 'client-defeated', fx.x, fx.y, fx.w, fx.h, { alpha: 1 - fx.t });
      S.draw(g, `explosion-${Math.min(4, 1 + Math.floor(fx.t / 0.3))}`, fx.x - 20, fx.y - 20, fx.w + 40, fx.h + 40);
    }
  }
  for (const pu of game.pickups) S.draw(g, `pu-${pu.kind}`, pu.x - 4, pu.y - 4 + Math.sin(game.t * 6) * 2, pu.w + 8, pu.h + 8);
  for (const sh of game.shots) S.draw(g, sh.kind, ...grow(sh, 1.5), { rotate: sh.kind === 'note' ? game.t * 5 : sh.kind === 'tape-loop' ? game.t * 3 : 0 });
  for (const m of game.mics) S.draw(g, 'mic', m.x - 6, m.y - 2, m.w + 12, m.h + 4, { rotate: m.spin });
  const p = game.player;
  const blink = p.hitT > 0 && Math.floor(game.t * 12) % 2 === 0;
  // The assistant is drawn taller than the hit box: full figure, feet on the floor.
  if (!blink) S.draw(g, p.hitT > 1.2 ? 'player-hit' : p.throwT > 0 ? 'player-throw' : 'player-idle', p.x - 6, p.y + p.h + 6 - 96, p.w + 12, 96);
  if (p.shield > 0) { g.beginPath(); g.ellipse(p.x + p.w / 2, p.y + p.h / 2, p.w * 0.8, p.h * 0.7, 0, 0, Math.PI * 2); g.strokeStyle = 'rgba(232,185,35,.5)'; g.lineWidth = 2; g.stroke(); }
  if (game.freezeT > 0) { g.fillStyle = 'rgba(120,180,255,.06)'; g.fillRect(0, 54, W, H - 54); }
}

function panel(y, h) {
  g.fillStyle = 'rgba(20,15,15,.82)';
  g.beginPath(); g.roundRect(60, y, W - 120, h, 14); g.fill();
  g.strokeStyle = 'rgba(241,220,168,.25)'; g.lineWidth = 1.5; g.stroke();
}

function drawOnAir() {
  g.save(); g.shadowColor = '#c4161c'; g.shadowBlur = 30;
  g.fillStyle = '#6b1010'; g.beginPath(); g.roundRect(W / 2 - 48, 20, 96, 26, 5); g.fill(); g.restore();
  text('ON AIR', W / 2, 39, { size: 13, weight: 800, color: 'rgba(255,200,170,.85)', align: 'center', track: 3 });
}

function drawTitle() {
  if (!S.has('background')) drawOnAir(); // the background art has its own sign
  if (S.has('title')) S.draw(g, 'title', 40, 70, W - 80, 180);
  else {
    text('PERCUSSIVE', W / 2, 150, { size: 46, weight: 900, color: '#f1dca8', align: 'center', track: 4 });
    text('MAINTENANCE', W / 2, 200, { size: 46, weight: 900, color: '#e8b923', align: 'center', track: 4 });
    g.fillStyle = '#c4161c'; g.fillRect(W / 2 - 150, 216, 300, 3);
  }
  // the line-up
  const row = [['tube-a', 40], ['rack-a', 30], ['comp-a', 20], ['tape-a', 10]];
  row.forEach(([name, pts], i) => {
    const x = 120 + i * 100;
    S.draw(g, name, x, 262, 52, 42);
    text(`${pts}`, x + 26, 324, { size: 13, color: '#9b918f', align: 'center' });
  });
  S.draw(g, 'client-a', W / 2 - 40, 340, 80, 70);
  text(`THE CLIENT  ${PM.BOSS_POINTS}`, W / 2, 428, { size: 12, color: '#9b918f', align: 'center', track: 2 });
  const blink = Math.floor(game.t * 2) % 2 === 0;
  if (blink) text('PRESS SPACE TO START', W / 2, 480, { size: 18, weight: 800, color: '#ece4da', align: 'center', track: 3 });
  text('\u2190 \u2192 move    SPACE throw    P pause    M sound effects', W / 2, 506, { size: 12, color: '#9b918f', align: 'center' });
  text(settings.on ? `\u266b Soundscape on: ${settings.output === 'luna' ? 'LUNA tracks' : 'preview synth'}    N off    S settings    R record` : 'N  soundscape on: turn your playing into music', W / 2, 526, { size: 12, color: settings.on ? '#e8b923' : '#9b918f', align: 'center' });
  text(`HIGH SCORE  ${game.hi}`, W / 2, 556, { size: 12, color: '#e8b923', align: 'center', track: 2 });
  drawBrand();
}

// ---------- EventField Audio logo and version (title and game over) ----------

const brandLogo = new Image();
brandLogo.src = 'assets/EventFieldLogo.png';
function drawBrand() {
  const label = `${V.version}${V.stage ? ` ${V.stage.toUpperCase()}` : ''}`;
  if (brandLogo.complete && brandLogo.naturalWidth) {
    const h = 13, w = Math.round(h * brandLogo.naturalWidth / brandLogo.naturalHeight);
    g.save(); g.globalAlpha = 0.7; g.drawImage(brandLogo, Math.round(W / 2 - w / 2), H - 46, w, h); g.restore();
    text(label, W / 2, H - 20, { size: 10, color: '#6d6466', align: 'center', track: 3 });
  } else {
    text(`EVENTFIELD AUDIO  /  ${label}`, W / 2, H - 22, { size: 10, color: '#6d6466', align: 'center', track: 3 });
  }
}

function drawOver() {
  const art = S.has('game-over');
  const top = art ? 120 : 200;
  panel(top, art ? 430 : 260);
  if (art) S.draw(g, 'game-over', W / 2 - 160, top + 18, 320, 215);
  else text('SESSION OVER', W / 2, top + 70, { size: 34, weight: 900, color: '#c4161c', align: 'center', track: 3 });
  const y = art ? top + 262 : top + 140;
  if (art) text('SESSION OVER', W / 2, y, { size: 28, weight: 900, color: '#c4161c', align: 'center', track: 3 });
  text('The assistant has gone home.', W / 2, y + 30, { size: 14, color: '#9b918f', align: 'center' });
  text(`SCORE  ${game.score}`, W / 2, y + 68, { size: 20, weight: 800, align: 'center' });
  if (game.score && game.score >= game.hi) text('NEW HIGH SCORE', W / 2, y + 94, { size: 12, color: '#e8b923', align: 'center', track: 3 });
  if (game.phaseT > 0.8 && Math.floor(game.t * 2) % 2 === 0) text('SPACE TO PLAY AGAIN', W / 2, y + 128, { size: 14, weight: 700, align: 'center', track: 2 });
  drawBrand();
}

function render() {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#120e0e'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.restore();
  g.save();
  g.beginPath(); g.rect(0, 0, W, H); g.clip();
  S.draw(g, 'background', 0, 0, W, H);
  if (game.phase === 'title') drawTitle();
  else {
    drawPlay();
    drawHud();
    if (game.phase === 'waveclear') {
      const next = game.wave + 1;
      text(PM.isBossWave(next) ? 'HERE COMES THE CLIENT' : `WAVE ${game.wave} CLEARED`, W / 2, H / 2 - 10, { size: 26, weight: 900, color: '#e8b923', align: 'center', track: 3 });
      text(`+${50 * game.wave}`, W / 2, H / 2 + 22, { size: 16, align: 'center' });
    }
    if (game.phase === 'paused') {
      panel(H / 2 - 70, 120);
      text('PAUSED', W / 2, H / 2 - 18, { size: 28, weight: 900, color: '#f1dca8', align: 'center', track: 4 });
      text(pausedBy === 'luna' ? 'LUNA is playing. Stop it, then press P.' : 'Press P to carry on', W / 2, H / 2 + 18, { size: 14, color: '#9b918f', align: 'center' });
    }
    if (game.phase === 'over') drawOver();
  }
  g.restore();
}

// ---------- soundscape panel ----------

let pausedForPanel = false;
const panelOpen = () => $('panel').classList.contains('open');
function panelStatus(msg) { $('status').textContent = msg; }
function openPanel() {
  syncPanel();
  $('panel').classList.add('open');
  if (game.phase === 'playing') { PM.pause(game, true); pausedBy = 'you'; pausedForPanel = true; }
  keys.clear();
}
function closePanel() {
  $('panel').classList.remove('open');
  canvas.focus();
  if (pausedForPanel && game.phase === 'paused') { PM.pause(game, false); pausedBy = ''; }
  pausedForPanel = false;
}
function fillTracks() {
  const all = lunaState.session ? lunaState.session.visibleTracks ?? lunaState.session.tracks.items : [];
  // MIDI only means something on an instrument track, so audio tracks (and buses) are left out.
  const tracks = all.filter((t) => t.name.value && t.trackType?.value === 'instrument');
  const names = tracks.map((t) => t.name.value);
  // Fill an empty slot, or one whose track isn't in this session, with the first instrument
  // track the other slot isn't using: Voice gets the first, Texture the second.
  const valid = (key) => Boolean(settings[key]) && names.includes(settings[key]);
  let changed = false;
  if (!valid('voiceTrack')) {
    const pick = names.find((n) => !valid('textureTrack') || n !== settings.textureTrack);
    if (pick) { settings.voiceTrack = pick; changed = true; }
  }
  if (!valid('textureTrack')) {
    const pick = names.find((n) => n !== settings.voiceTrack);
    if (pick) { settings.textureTrack = pick; changed = true; }
  }
  if (changed) saveSettings();
  for (const [id, key] of [['sc-voice', 'voiceTrack'], ['sc-texture', 'textureTrack']]) {
    const sel = $(id);
    sel.innerHTML = '';
    sel.add(new Option(!lunaState.session ? 'Open a session in LUNA' : names.length ? '(choose a track)' : 'Add an instrument track in LUNA', ''));
    for (const n of names) sel.add(new Option(n, n));
    if (settings[key] && !names.includes(settings[key])) sel.add(new Option(`${settings[key]} (missing)`, settings[key]));
    sel.value = settings[key] || '';
  }
}
function syncPanel() {
  $('sc-on').checked = settings.on;
  $('sc-out').value = settings.output;
  $('luna-only').hidden = settings.output !== 'luna';
  $('sc-key').value = String(settings.key);
  $('sc-scale').value = settings.scale;
  $('sc-chaos').value = String(settings.chaos);
  $('sc-density').value = String(settings.density);
  $('sc-new').checked = settings.newSeed;
  $('sc-seed').value = String(settings.seed);
  showScapeState();
  fillTracks();
}
SC.KEYS.forEach((k, i) => $('sc-key').add(new Option(k, String(i))));
Object.keys(SC.SCALES).forEach((name) => $('sc-scale').add(new Option(name[0].toUpperCase() + name.slice(1), name)));
/** Switch the soundscape on or off: off sends every note off and stops all MIDI to LUNA. */
function setScapeOn(on) {
  settings.on = on; saveSettings();
  if (on && settings.output === 'preview') preview.resume();
  if (!on) scapePlayer.panic();
  showScapeState();
}
function showScapeState() {
  $('sc-on').checked = settings.on;
  $('scape-toggle').textContent = settings.on ? '\u266b On' : '\u266b Off';
  $('scape-toggle').classList.toggle('on', settings.on);
  $('scape-toggle').title = settings.on ? 'Soundscape on: click or press N to stop it' : 'Soundscape off: click or press N to start it';
  $('sound-btn').classList.toggle('on', settings.on);
}
$('sc-on').onchange = () => setScapeOn($('sc-on').checked);
$('scape-toggle').onclick = () => { setScapeOn(!settings.on); canvas.focus(); };
showScapeState();
$('sc-out').onchange = () => { scapePlayer.panic(); settings.output = $('sc-out').value; saveSettings(); if (settings.output === 'preview') preview.resume(); syncPanel(); };
$('sc-voice').onchange = () => { scapePlayer.panic(); settings.voiceTrack = $('sc-voice').value; saveSettings(); };
$('sc-texture').onchange = () => { scapePlayer.panic(); settings.textureTrack = $('sc-texture').value; saveSettings(); };
$('sc-key').onchange = () => { settings.key = Number($('sc-key').value); saveSettings(); applyScapeSettings(); };
$('sc-scale').onchange = () => { settings.scale = $('sc-scale').value; saveSettings(); applyScapeSettings(); };
$('sc-chaos').oninput = () => { settings.chaos = Number($('sc-chaos').value); saveSettings(); applyScapeSettings(); };
$('sc-density').oninput = () => { settings.density = Number($('sc-density').value); saveSettings(); applyScapeSettings(); };
$('sc-new').onchange = () => { settings.newSeed = $('sc-new').checked; saveSettings(); };
$('sc-seed').onchange = () => {
  const n = Number.parseInt($('sc-seed').value, 10);
  if (Number.isFinite(n) && n > 0) { settings.seed = n; SC.reseed(scape, n); saveSettings(); panelStatus(`Seed ${n}: replays the same choices for the same playing.`); }
};
$('sc-panic').onclick = () => { scapePlayer.panic(); panelStatus('All notes off.'); };
$('sc-close').onclick = closePanel;
$('sound-btn').onclick = () => (panelOpen() ? closePanel() : openPanel());
$('panel').addEventListener('click', (ev) => { if (ev.target === $('panel')) closePanel(); });
addEventListener('pagehide', () => scapePlayer.panic());
// LUNA keeps a closed window's page loaded (hidden) unless it unloads it: either way, stop.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  keys.clear();
  if (game.phase === 'playing') { PM.pause(game, true); pausedBy = 'focus'; }
  scapePlayer.panic();
});

async function toggleLunaRecord() {
  const t = lunaState.session?.transport;
  if (!t) return;
  try { await t.toggleRecord(); } catch { /* LUNA said no */ }
}

// ---------- loop ----------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const input = {
    left: keys.has('ArrowLeft') || keys.has('KeyA'),
    right: keys.has('ArrowRight') || keys.has('KeyD'),
    fire: keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW'),
    start: startPressed,
  };
  startPressed = false;
  const before = game.hi;
  const wasPlaying = game.phase === 'playing';
  const events = PM.step(game, input, dt);
  if (!wasPlaying && game.phase === 'playing' && game.wave === 1 && events.some((e) => e.type === 'wave') && settings.newSeed) {
    SC.reseed(scape, Date.now()); settings.seed = scape.seed >>> 0; saveSettings(); syncPanel();
  }
  play(events);
  if (settings.on) scapePlayer.apply(SC.update(scape, game, events, dt));
  if (game.hi !== before) store.set('hi', game.hi);
  render();
  requestAnimationFrame(frame);
}

// ---------- LUNA: pause when the transport plays ----------

async function connectLuna() {
  if (!globalThis.Luna) return;
  let luna;
  for (let i = 0; i < 40; i++) {
    try { luna = await Luna.connect(); break; } catch { await new Promise((r) => setTimeout(r, 3000)); }
  }
  if (!luna) return;
  lunaState.luna = luna;
  lunaState.midi = new Luna.SendMidi(luna);
  let off = () => {};
  let gen = 0;
  const bind = async () => {
    const mine = ++gen;
    const s = luna.sessions.current();
    off(); off = () => {};
    if (!s) return;
    await s.ready().catch(() => undefined);
    if (mine !== gen) return;
    const t = s.transport;
    lunaState.session = s;
    const check = () => {
      // With the soundscape on, LUNA playing (and recording) is the point: keep going.
      if (!settings.on && t.playing.value === true && game.phase === 'playing') { PM.pause(game, true); pausedBy = 'luna'; }
    };
    const offs = [t.playing.onChange(check), s.tracks.onChange(() => fillTracks())];
    off = () => offs.forEach((o) => o());
    check();
    fillTracks();
  };
  await luna.sessions.ready().catch(() => undefined);
  luna.sessions.focused.onChange(bind);
  luna.sessions.items.onChange(bind);
  await bind();
}

fit();
syncPanel();
S.load().then(() => requestAnimationFrame(frame));
connectLuna();
