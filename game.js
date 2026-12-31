// Game flow, input, animation and screens. The rules live in world.js; this file shows them.
{
'use strict';
const VIEW_W = 480, VIEW_H = 270, DT = World.DT;
const $ = id => document.getElementById(id), cv = $('screen'), stage = $('stage');
const R = new Renderer(cv), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// ---- State -----------------------------------------------------------------------------
let mode = 'park', modeT = 0, levelIndex = 0, world = null, scene = null, paused = false, newBest = false;
let cam = { x: 0, y: 0, look: 0 }, shake = 0, freeze = 0, clock = 0, fade = 1, particles = [], labels = [], looks = new WeakMap();
let total = { time: 0, deaths: 0, stars: 0, truffles: 0, allTruffles: 0 }, menuLevel = 0;
let crew = 0, critters = [], bolts = [], toasters = [], beamT = 9, lurch = 0, booted = false, crawled = false, missed = 0, idleT = 0, lastDeaths = 0, lastPew = 0;
let guests = [], pages = [], buttons = [], fish = [], improb = 0, babble = false, tannoyT = 0, lastSaid = -9;
// Whatever is in storage is treated as untrusted: only plain numbers in range come out, because some of it is shown on the page.
const whole = (v, top) => Number.isFinite(v) ? clamp(Math.floor(v), 0, top) : 0;
function readSave() {
  let raw; try { raw = JSON.parse(localStorage.getItem('spacepigs3d')); } catch { /* damaged or blocked */ } if (!raw || typeof raw !== 'object') raw = {};
  const best = { crew: whole(raw.crew, Cast.CREW.length - 1), unlocked: whole(raw.unlocked, LEVELS.length - 1) };
  for (const { song } of LEVELS) { const b = raw[song]; if (b && Number.isFinite(b.time) && b.time >= 0) best[song] = { time: b.time, stars: whole(b.stars, 3) }; }
  return best;
}
const store = { get best() { return readSave(); }, set best(v) { try { localStorage.setItem('spacepigs3d', JSON.stringify(v)); } catch { /* private mode */ } } };
const scenes = [], mesh = {};

// Every few decks the ska band borrows the tannoy. Not in the mine, which has its own reggae, and not for Darth Layer.
let skaIn = 2 + Math.floor(Math.random() * 3), tuned = -1, tuneName = '';
function songFor(i) {
  if (!booted) return LEVELS[i].song; if (i === tuned) return tuneName; tuned = i; tuneName = LEVELS[i].song;
  if (!['dub', 'boss'].includes(tuneName) && --skaIn <= 0) { tuneName = 'ska'; skaIn = 3 + Math.floor(Math.random() * 3); } return tuneName;
}
// Scenery is built the first time it is needed.
function sceneOf(i) { return scenes[i] ??= Scenery.build(R, LEVELS[i]); }
function startLevel(i) {
  paused = false; levelIndex = i; scene = sceneOf(i); particles = []; critters = []; bolts = []; clearLabels(); looks = new WeakMap(); hush();
  world = new World(LEVELS[i], onEvent, hero().hearts); toasters = (LEVELS[i].toasters || []).map(([c, r]) => ({ x: c * 16 + 8, y: r * 16, pop: 9, near: false }));
  const put = ([c, r]) => ({ x: c * 16 + 8, y: r * 16 }), L = LEVELS[i];
  guests = L.guests.map(([who, c, r]) => ({ who, ...put([c, r]), home: c * 16 + 8, near: false, t: c, run: 0 })); pages = L.guides.map((p, n) => ({ ...put(p), n: i * 2 + n, taken: false })); buttons = L.buttons.map(p => ({ ...put(p), down: 0 })); fish = L.fish.map(p => ({ ...put(p), taken: false })); improb = 0; tannoyT = 0;
  cam = { ...target(), look: 0 }; mode = 'play'; modeT = 0; fade = 1; freeze = 0; owed = 0; beamT = 0; lurch = 0; lastDeaths = 0;
  Sound.setSong(songFor(i), booted ? 0.8 : 0);
  if (booted) { Sound.play('beam'); queue.push(...BANTER['start' + i].map(l => ({ l, wait: 0 }))); comm.gap = 2.6; }
}
function target() {
  const p = world.player;
  return { x: clamp(p.x - VIEW_W / 2, 0, world.width - VIEW_W), y: clamp(p.y - VIEW_H * 0.62, 0, world.height - VIEW_H) };
}

// ---- Events from the simulation ----------------------------------------------------------
// Positions arrive with y down; particles live in the 3D world, where y is up.
function puff(n, x, y, opt) {
  for (let i = 0; i < n; i++) {
    const a = opt.angle === undefined ? Math.random() * 6.28 : opt.angle + (Math.random() - 0.5) * (opt.spread || 1), v = opt.speed * (0.35 + Math.random() * 0.65), tilt = (Math.random() - 0.5) * 1.2;
    particles.push({ x: x + (Math.random() - 0.5) * (opt.w || 0), y: -y, z: opt.z ?? 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: tilt * v, t: 0, life: opt.life * (0.6 + Math.random() * 0.4), g: opt.g || 0, size: (opt.size || 3) * (0.7 + Math.random() * 0.6), color: opt.colors[Math.floor(Math.random() * opt.colors.length)], smoke: opt.smoke });
  }
}
const hot = (c, k) => linear(c).map(v => v * k), UP = Math.PI / 2, DUST = [[0.30, 0.32, 0.42]];
const FLAME = [hot('#ffd27a', 4), hot('#ff8f3a', 5), hot('#ff5a2a', 4)], GOLD = [hot('#ffd45e', 3), hot('#ffb327', 3)], ZAP = [hot('#8af5ff', 3), hot('#3a9ae8', 4)], VIOLET = [hot('#d9a8ff', 4), hot('#a855f7', 5)], GREEN = [hot('#6affb0', 3), hot('#2fd48a', 4)], RED = [hot('#ff97a0', 3), hot('#ff3d53', 4)];
function label(x, y, text, color, size = 1) { const el = document.createElement('span'); el.textContent = text; el.style.color = color; el.style.fontSize = `calc(${3.4 * size}cqh * var(--big, 1))`; $('labels').append(el); labels.push({ x, y, el, t: 0 }); }
function clearLabels() { for (const l of labels) l.el.remove(); labels = []; }
function onEvent(name, x, y, e) {
  if (name === 'crush') { const d = Math.hypot(x - world.player.x, y - world.player.y); if (d > 230 || mode !== 'play') return; shake = Math.max(shake, 5 * (1 - d / 230)); puff(8, x, -y + 2, { speed: 70, life: 0.45, colors: DUST, angle: UP, spread: 3, w: 26, smoke: true, size: 6 }); if (d < 130) say('crush', 0.5); }
  if (name === 'tube') { puff(14, x, y, { speed: 70, life: 0.5, colors: ZAP, angle: UP, spread: 1 }); say('tube', 0.6); }
  if (name === 'stomp' && e.type !== 'lord') Sound.play({ egg: 'splat', dribble: 'squeak' }[e.type] || 'cluck');
  Sound.play({ respawn: 'beam', checkpoint: 'sunrise', alert: { egg: 'egg', dribble: 'purr', lord: 'breath' }[e?.type] || 'cluck' }[name] ?? name);
  if (name === 'jump') puff(6, x, y, { speed: 34, life: 0.4, colors: DUST, angle: -UP, spread: 3, smoke: true, size: 6 });
  if (name === 'land') puff(8, x, y, { speed: 46, life: 0.45, colors: DUST, angle: UP, spread: 3.1, w: 12, smoke: true, size: 6 });
  if (name === 'skid') puff(6, x, y, { speed: 40, life: 0.4, colors: DUST, angle: UP, spread: 2.4, w: 8, smoke: true, size: 5 });
  if (name === 'boost') { puff(16, x, y - 8, { speed: 120, life: 0.35, colors: FLAME, angle: -UP, spread: 0.8, size: 6 }); puff(8, x, y - 4, { speed: 60, life: 0.7, colors: DUST, angle: -UP, spread: 1.4, smoke: true, size: 9 }); }
  if (name === 'truffle') { puff(9, x, y, { speed: 60, life: 0.45, colors: GOLD }); if (world.truffles.filter(o => o.taken).length === 42) { puff(60, x, y, { speed: 170, life: 1.3, colors: [...GOLD, ...VIOLET, ...ZAP], size: 5 }); label(x, y - 20, '42!', '#ffe08a', 2.6); Sound.play('fanfare'); hush(); say('fortytwo', 1); } }
  if (name === 'towel') { puff(20, x, y - 6, { speed: 70, life: 0.7, colors: GREEN }); label(x, y - 26, 'Towel!', '#8ff5e6', 1.2); Sound.play('star'); say('towel', 1); }
  if (name === 'towelled') { puff(26, x, y - 16, { speed: 110, life: 0.8, colors: [[0.15, 0.7, 0.62], [0.9, 0.86, 0.75]], g: 160, smoke: true, size: 6 }); freeze = 0.05; shake = 4; label(x, y - 40, 'Towelled!', '#8ff5e6', 1.2); Sound.play('squeak'); say('towelled', 0.7); }
  if (name === 'star') { puff(34, x, y, { speed: 120, life: 0.9, colors: FLAME, size: 5 }); label(x, y - 16, 'Vindaloo!', '#ffb070', 1.2); say('star', 1); }
  if (name === 'stomp') {
    freeze = 0.05; shake = 3;
    if (improb > 0 && e.form === 'petunias') { label(x, y - 34, 'Oh no, not again.', '#ffb0ea', 1.2); say('again', 1); }
    if (e.type === 'trooper') { feathers(x, y, 16); label(x, y - 34, pickOne(['B\u2019gawk!', 'Fowl play!', 'Clucked!']), '#ffffff'); }
    if (e.type === 'egg') { puff(22, x, y - 12, { speed: 120, life: 0.6, colors: [[0.9, 0.55, 0.05], [0.85, 0.82, 0.75]], g: 260, smoke: true, size: 8 }); label(x, y - 34, pickOne(['Scrambled!', 'Omelette!', 'Eggs-it!']), '#ffe98a'); }
    if (e.type === 'dribble') { puff(8, x, y - 8, { speed: 80, life: 0.4, colors: [[0.6, 0.3, 0.12]], smoke: true, size: 8 }); for (let i = 0; i < 3; i++) critters.push({ x, y: -y + 6, vx: (i - 1) * 75 + (Math.random() - 0.5) * 40, vy: 190 + Math.random() * 70, floor: -y, t: 0 }); label(x, y - 28, 'Prrrt!', '#ffc890'); }
    if (e.type === 'lord') { feathers(x, y, 60); shake = 9; label(x, y - 52, 'Nooooooo!', '#ff8a8a', 1.6); Sound.play('fanfare'); hush(); say('victory', 1); } else say(e.type === 'dribble' ? 'relatives' : 'stomp', 0.4);
  }
  if (name === 'bonk') { feathers(x, y - 20, 14); freeze = 0.07; shake = 6; label(x, y - 50, `Bonk! ${e.hp} to go`, '#ffffff', 1.1); say('bonk', 1); }
  if (name === 'alert') { const s = { trooper: ['Halt!', 'Bok bok!', 'Pew pew!'], egg: ['EGGS-TER-MIN-ATE!'], dribble: ['Prrr?'], lord: ['Hhhhhh... pshhhh'] }[e.type]; if (babble && e.type !== 'lord') s.splice(0, 9, ...{ trooper: ['I have a mortgage!', 'Is it lunch yet?', 'We never rehearsed this!', 'My helmet is on backwards!'], egg: ['I ONLY WANT A HUG!', 'WHO PUT STAIRS HERE?'], dribble: ['I have forty children!', 'Pardon me, love!'] }[e.type]); label(x, y - (e.type === 'lord' ? 54 : 38), pickOne(s), '#ff9aa4', e.type === 'egg' ? 1.05 : 1); if (e.type === 'lord') { hush(); say('lord', 1, true); } else say(e.type === 'trooper' ? 'alert' : e.type, 0.5); }
  if (name === 'hurt') { puff(16, x, y - 14, { speed: 140, life: 0.45, colors: RED, size: 4 }); freeze = 0.07; shake = 6; lurch = 1; if (world.player.hp === 1 && world.hearts > 1) { Sound.play('alarm'); say('low', 1); } else if (world.player.hp > 0) say('hurt', 0.6); }
  if (name === 'spring') { puff(14, x, y, { speed: 120, life: 0.4, colors: ZAP, angle: UP, spread: 1.6, size: 4 }); say('spring', 0.4); }
  if (name === 'checkpoint') { puff(30, x, y - 24, { speed: 90, life: 1.2, colors: [[3, 3, 3.6], ...ZAP], size: 3 }); label(x, y - 58, 'Progress saved. Bone thrown.', '#cfe6ff'); say('checkpoint', 0.8); }
  if (name === 'fall') say('fall', 1);
  if (name === 'locked') { label(x, y - 60, 'Jammed! (Apricot)', '#ffb45e', 1.2); puff(26, x, y - 26, { speed: 70, life: 1.3, colors: [hot('#ff8a1f', 1.2), hot('#ffb040', 1.4)], size: 5 }); say('locked', 1); }
  if (name === 'respawn') { fade = 1; cam = { ...target(), look: 0 }; looks.delete(world.player); beamT = 0; if (world.deaths > lastDeaths) { hush(); say(hero().id === 'ensign' ? 'deadensign' : 'dead', 1); } lastDeaths = world.deaths; }
  if (name === 'clear') { hush(); Sound.play('beam'); finishLevel(); }
}
function finishLevel() {
  mode = 'clear'; modeT = 0;
  const stars = world.stars.filter(s => s.taken).length, truffles = world.truffles.filter(s => s.taken).length;
  total.time += world.t; total.deaths += world.deaths; total.stars += stars; total.truffles += truffles; total.allTruffles += world.truffles.length;
  const best = store.best, old = best[LEVELS[levelIndex].song] || { time: Infinity, stars: 0 };
  newBest = !(old.time <= world.t);
  best[LEVELS[levelIndex].song] = { time: Math.min(old.time ?? Infinity, world.t), stars: Math.max(old.stars, stars) };
  best.unlocked = Math.max(best.unlocked || 0, Math.min(LEVELS.length - 1, levelIndex + 1));
  store.best = best;
}

// ---- Comms: the crew, the computer and the toaster all have opinions -------------------------
const hero = () => Cast.CREW[crew], pickOne = a => a[Math.floor(Math.random() * a.length)];
const comm = { t: 0, gap: 0 }, queue = [], used = new Set(), portraits = {}, PITCH = { ham: 150, me: 330, toaster: 520, layer: 85, sirloin: 120, spanner: 140, jar: 175, faye: 470, guide: 230, melvin: 105, crouton: 260, cat: 440, boargon: 65 };
const NAMES = { ham: 'HAM 9000', layer: 'Darth Layer', toaster: 'Toaster', guide: "The Hitch-Hogger's Guide", melvin: 'Melvin, depressed android', crouton: 'Crouton, service mechanoid', cat: "The ship's cat, evolved", sirloin: 'Sir Loin, serious actor', spanner: 'Spanner, a rude robot', jar: 'The head of King Hamry VIII', faye: 'Faye Trotter, screamer', boargon: 'Boargon constructor fleet' };
function hush() { queue.length = 0; comm.t = 0; comm.gap = 0; }
// Say something about an event. Lines aren't repeated until all have been used.
function say(key, chance, all) {
  if (!booted || chance < 1 && (Math.random() > chance * 0.6 || comm.t > 0 || clock - lastSaid < 7) || queue.length > 2) return false; lastSaid = clock;
  if (all) { queue.push(...BANTER[key].map(l => ({ l }))); return true; }
  let left = BANTER[key].filter(l => !used.has(l)); if (!left.length) { BANTER[key].forEach(l => used.delete(l)); left = BANTER[key]; }
  const l = pickOne(left); used.add(l); queue.push({ l }); return true;
}
function runComms(dt) {
  if (comm.gap > 0) { comm.gap -= dt; return; }
  if (comm.t > 0) { comm.t -= dt; if (comm.t <= 0) comm.gap = 0.25; return; }
  const n = queue.shift(); if (!n) return;
  [comm.who, comm.text] = n.l; comm.t = 1.5 + comm.text.length * 0.052; Sound.babble(PITCH[comm.who], comm.text.length);
}

// ---- Little shows that don't affect the rules ---------------------------------------------------
function feathers(x, y, n) { for (let i = 0; i < n; i++) puff(1, x, y - 14, { speed: 110, life: 1.1, colors: [[0.85, 0.86, 0.92]], g: 90, smoke: true, size: 4 }); }
// Where the next shot will go: up over the target's head, always at least 25 degrees off. Imperial standard.
function nextAim(e, p) { e.aim = clamp(Math.atan2(e.y - p.y, Math.abs(p.x - e.x)) + 0.45 + Math.random() * 0.45, 0.35, 1.15); }
function sideshow(dt) {
  for (const c of critters) { c.t += dt; c.vy -= 620 * dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.y < c.floor && c.vy < 0 && c.t < 2.2) { c.y = c.floor; c.vy = 130 + Math.random() * 90; } }
  critters = critters.filter(c => c.t < 3.2);
  const p = world.player;
  for (const e of world.enemies) if (e.type === 'trooper' && !e.dead && e.alert > 0.35 && !p.dead) {
    if (e.aim === undefined) nextAim(e, p);
    e.shot = (e.shot ?? 0.1) - dt;
    if (e.shot <= 0) {
      e.shot = 0.55 + Math.random() * 0.5; const d = e.dir > 0 ? e.aim : Math.PI - e.aim, [mx, my] = e.muzzle || [e.x + e.dir * 17, -e.y + 15];
      bolts.push({ x: mx + Math.cos(d) * 15, y: my + Math.sin(d) * 15, vx: Math.cos(d) * 430, vy: Math.sin(d) * 430, t: 0 }); e.kick = 1; e.flare = 0.07; Sound.play('pew'); nextAim(e, p); if (++missed % 14 === 5) say('miss', 1);
    }
  }
  for (const b of bolts) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; } bolts = bolts.filter(b => b.t < 0.9);
  for (const o of toasters) { o.pop += dt; const near = Math.abs(o.x - p.x) < 60 && Math.abs(o.y - p.y) < 40; if (near && !o.near) { o.pop = 0; Sound.play('ding'); say('toaster', 1); } o.near = near || o.near && Math.abs(o.x - p.x) < 160; }
  for (const e of world.enemies) if (e.type === 'lord' && !e.dead && e.alert) { e.wheeze = (e.wheeze ?? 1) - dt; if (e.wheeze <= 0) { e.wheeze = 3.4; Sound.play('breath'); } }
  passengers(dt, p);
  if (p.still > 11 && !comm.t && !queue.length) { idleT += dt; if (idleT > 9) { idleT = 0; say('idle', 1); } } else if (p.still < 1) idleT = 6;
}

function passengers(dt, p) {
  const close = (o, w, h = 20) => !p.dead && Math.abs(o.x - p.x) < w && Math.abs(o.y - p.y) < h;
  for (const g of guests) {
    g.t += dt; if (g.who === 'skitter') { const v = close(g, 46) ? 0 : Math.sin(g.t * 0.5) * 34; g.x += v * dt; g.x = clamp(g.x, g.home - 44, g.home + 44); g.run += v * dt; g.v = v; }
    if (close(g, 38) && !g.near && !queue.length && comm.t <= 0) g.near = say(g.who, 1); if (g.near && !close(g, 190, 120)) g.near = false;
  }
  for (const o of pages) if (!o.taken && Math.abs(o.x - p.x) < 15 && o.y > p.y - 24 && o.y < p.y + 26 && !p.dead) {
    o.taken = true; puff(26, o.x, o.y - 18, { speed: 80, life: 0.8, colors: ZAP }); label(o.x, o.y - 40, `Guide page ${pages.filter(q => q.taken).length} of ${pages.length}`, '#ffe08a', 1.1); Sound.play('checkpoint'); hush(); queue.push({ l: ['guide', GUIDE[o.n]] });
  }
  for (const o of fish) if (!o.taken && close(o, 15, 12)) { o.taken = babble = true; puff(26, o.x, o.y - 8, { speed: 90, life: 0.7, colors: ZAP, g: 200 }); label(o.x, o.y - 34, 'Babble Fish!', '#ffe55e', 1.2); Sound.play('star'); hush(); say('fish', 1, true); }
  for (const o of buttons) { const on = p.grounded && close(o, 13, 3); if (on && !o.on && improb <= 0) improbable(o); o.on = on; o.down += ((on || improb > 0 ? 1 : 0) - o.down) * ease(18, dt); }
  if (improb > 0) { improb -= dt; if (improb <= 0) { for (const e of world.enemies) { if (e.form) puff(14, e.x, e.y - 12, { speed: 90, life: 0.5, colors: VIOLET }); e.form = null; } Sound.play('beam'); say('normal', 1); } }
  tannoyT += dt; if (tannoyT > 80 && !queue.length && comm.t <= 0) { tannoyT = Math.random() * 10; say('tannoy', 1); }
}
// The Improbability Drive: for a while the poultry are something else. They still count as poultry.
const FORMS = { petunias: [1.25, 9], whale: [0.42, 14], teapot: [0.95, 11], sofa: [1, 0], duck: [1.15, 0], toaster: [1.2, 0] };
function improbable(o) {
  improb = 14; shake = 7; fade = 0.35; const kinds = Object.keys(FORMS); Sound.play('spring'); Sound.play('beam'); label(o.x, o.y - 44, 'Improbable!', '#e0b8ff', 1.5); puff(50, o.x, o.y - 10, { speed: 190, life: 1, colors: [...VIOLET, ...ZAP, ...GOLD], size: 5 });
  world.enemies.forEach((e, i) => { if (e.type === 'lord' || e.dead) return; e.form = kinds[(i + Math.floor(Math.random() * 2) * 3 + levelIndex) % kinds.length]; puff(14, e.x, e.y - 12, { speed: 90, life: 0.6, colors: VIOLET }); }); hush(); say('button', 1);
}

// ---- Input -----------------------------------------------------------------------------
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'jump', KeyX: 'jump', ShiftLeft: 'jump' };
const held = new Set(), touch = new Set();
let padHeld = new Set(), padMenu = false;
const input = () => { const on = a => [...held].some(k => KEYS[k] === a) || touch.has(a) || padHeld.has(a); return { left: on('left'), right: on('right'), down: on('down'), jump: on('jump') }; };
function confirm() {
  if (paused) { paused = false; return; }
  if (mode === 'park') { mode = 'title'; modeT = 0; fade = 1; Sound.play('fanfare'); }
  else if (mode === 'title') { Sound.play('menu'); total = { time: 0, deaths: 0, stars: 0, truffles: 0, allTruffles: 0 }; if (menuLevel === 0 && !crawled) { crawled = true; mode = 'crawl'; modeT = 0; fade = 1; Sound.play('fanfare'); } else startLevel(menuLevel); }
  else if (mode === 'crawl' && modeT > 0.4) startLevel(0);
  else if (mode === 'warp' && modeT > 0.4) startLevel(levelIndex + 1);
  else if (mode === 'clear' && modeT > 1.3) { if (levelIndex + 1 < LEVELS.length) startWarp(); else { mode = 'end'; modeT = 0; fade = 1; hush(); Sound.play('sunrise'); } }
  else if (mode === 'end' && modeT > 1) { mode = 'title'; modeT = 0; menuLevel = 0; }
}
function pickCrew(d) { crew = (crew + d + Cast.CREW.length) % Cast.CREW.length; const b = store.best; b.crew = crew; store.best = b; looks = new WeakMap(); actors.hero = {}; Sound.play('menu'); Sound.babble(PITCH.me * (0.8 + crew * 0.15), 24); }
function menuMove(d) { const n = (store.best.unlocked || 0) + 1; menuLevel = (menuLevel + d + n) % n; Sound.play('menu'); }
function togglePause() { if (mode === 'play') paused = !paused; }
const quit = () => { if (paused) { paused = false; mode = 'title'; modeT = 0; bolts = []; hush(); } };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (KEYS[e.code] || ['Enter', 'Escape', 'KeyP'].includes(e.code)) e.preventDefault();
  Sound.start();
  if (KEYS[e.code]) held.add(e.code);
  if (e.repeat) return;
  const a = KEYS[e.code];
  if (mode === 'title' && ['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS'].includes(e.code)) pickCrew(a === 'jump' ? -1 : 1);
  else if (mode === 'title' && (a === 'left' || a === 'right')) menuMove(a === 'left' ? -1 : 1);
  else if (e.code === 'Enter' || mode !== 'play' && a === 'jump') confirm();
  else if (e.code === 'Escape' && mode === 'crawl') confirm();
  else if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  else if (e.code === 'KeyQ') quit();
  else if (e.code === 'KeyR' && mode === 'play') startLevel(levelIndex);
  else if (e.code === 'KeyM') Sound.toggleMute();
  else if (e.code === 'KeyF') toggleFull();
});
addEventListener('keyup', e => held.delete(e.code));
const rest = () => { held.clear(); touch.clear(); if (mode === 'play') paused = true; };
addEventListener('blur', rest);
document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); Sound.sleep(document.hidden); });
$('game').addEventListener('pointerdown', e => { if (!booted || e.target.closest('button')) return; Sound.start(); if (mode !== 'play' || paused && !fingers) confirm(); });
cv.addEventListener('webglcontextlost', () => { rest(); const p = $('panel'); overlay = () => {}; p.hidden = false; p.className = ''; p.innerHTML = '<h1>Picture lost</h1><p>The phone or computer took its graphics back.</p><div class="do"><button>Start again</button></div>'; p.querySelector('button').onclick = () => location.reload(); });

// Touch screens. Browsers only allow sound and full screen once a finger lifts, hence pointerup and click.
let fingers = false;
const useFingers = () => { fingers = true; for (const h of LEVELS[0].hints) h[2] = { 'Arrows or A D to run': 'Arrows to run', 'Space to jump. Again in the air for jets': 'Jump. Again in the air for jets' }[h[2]] || h[2]; $('game').classList.add('fingers'); };
if (matchMedia('(hover: none) and (pointer: coarse)').matches) useFingers();
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !fingers) useFingers(); }, true);
for (const t of ['pointerup', 'touchend', 'click', 'keyup']) addEventListener(t, () => { if (booted) Sound.start(); }, true);
addEventListener('contextmenu', e => { if (fingers) e.preventDefault(); });
async function toggleFull() {
  if (document.fullscreenElement) return document.exitFullscreen();
  try { await $('game').requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* not every device allows it */ }
}
if (!document.fullscreenEnabled) document.querySelector('[data-do="full"]').remove();
const DO = { pause: togglePause, resume: togglePause, restart: () => startLevel(levelIndex), quit, sound: () => Sound.toggleMute(), full: toggleFull };
$('game').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) { b.blur(); DO[b.dataset.do](); } });
for (const b of document.querySelectorAll('#touch button')) {
  b.addEventListener('pointerdown', e => { e.preventDefault(); Sound.start(); b.setPointerCapture(e.pointerId); b.classList.add('down'); if (mode === 'play' && !paused) touch.add(b.dataset.key); else if (mode === 'title' && b.dataset.key !== 'jump') { if (b.dataset.key === 'down') pickCrew(1); else menuMove(b.dataset.key === 'left' ? -1 : 1); } else confirm(); });
  for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { for (const o of b.parentNode.children) if (o === b || b.dataset.key === 'left' || b.dataset.key === 'right') { touch.delete(o.dataset.key); o.classList.remove('down'); } });
  if (b.dataset.key === 'left' || b.dataset.key === 'right') b.addEventListener('pointermove', e => {   // a thumb can slide from one arrow to the other
    if (!touch.has('left') && !touch.has('right')) return;
    const [l, r] = b.parentNode.children, right = e.clientX > (l.getBoundingClientRect().right + r.getBoundingClientRect().left) / 2;
    touch.delete(right ? 'left' : 'right'); touch.add(right ? 'right' : 'left'); l.classList.toggle('down', !right); r.classList.toggle('down', right);
  });
}
function readPad() {
  const pad = [...(navigator.getGamepads?.() || [])].find(Boolean), now = new Set();
  if (pad) {
    const b = i => pad.buttons[i]?.pressed, x = pad.axes[0] || 0;
    if (b(14) || x < -0.35) now.add('left'); if (b(15) || x > 0.35) now.add('right');
    if (b(13) || (pad.axes[1] || 0) > 0.6) now.add('down'); if (b(0) || b(1)) now.add('jump');
    const menu = b(9) || b(0);
    if (menu && !padMenu) { if (mode !== 'play' || paused) confirm(); else if (b(9)) togglePause(); }
    if (mode === 'title') for (const d of ['left', 'right']) if (now.has(d) && !padHeld.has(d)) menuMove(d === 'left' ? -1 : 1);
    if (b(12) || (pad.axes[1] || 0) < -0.6) now.add('up'); if (mode === 'title') for (const d of ['up', 'down']) if (now.has(d) && !padHeld.has(d)) pickCrew(d === 'up' ? -1 : 1);
    padMenu = menu;
  }
  padHeld = now;
}

// ---- Pigs ------------------------------------------------------------------------------
// Each pig remembers how it last looked, so poses flow into one another and turns swing round.
function posePig(o, name, arg, dir, dt, rate) {
  let l = looks.get(o); if (!l) looks.set(o, l = { yaw: Models.facing(dir), pose: null });
  l.pose = Models.blend(l.pose, Models.POSES[name](arg), l.pose ? ease(rate, dt) : 1);
  l.yaw += (Models.facing(dir) - l.yaw) * ease(16, dt);
  return l;
}
function pigItem(kind, l, x, y, sx = 1, sy = 1, more = {}) {
  const place = M4.chain(M4.move(x, -y, more.z || 0), M4.rotY(l.yaw), M4.scale(sx, sy, sx * (more.near || 1)), M4.scale(more.size || 1));
  return { mesh: mesh[hero().id], bones: Models.bones(place, l.pose), pal: hero().pal, rim: 0.75, ...more };
}
function playerItem(p, a, dt, out) {
  const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a), v = Math.abs(p.vx);
  let name = 'idle', arg = clock, rate = 14, sx = 1, sy = 1;
  if (p.dead > 0 || p.safe > 1.1 && !p.fresh && !p.grounded) name = 'hurt';
  else if (p.skid > 0) { name = 'skid'; rate = 22; }
  else if (!p.grounded) { name = p.vy < 30 || p.jet > 0 ? 'rise' : 'fall'; rate = 18; const k = clamp(Math.abs(p.vy) / 3800, 0, 0.09); sx = 1 - k; sy = 1 + k; }
  else if (v > World.WALK_ANIM) { name = 'run'; arg = p.run; rate = 34; }
  else if (v > 6) { name = 'walk'; arg = p.run; rate = 26; }
  if (p.land > 0 && p.grounded) { const k = p.land / 0.12 * 0.15; sx = 1 + k; sy = 1 - k; }
  // The transporter: thin and bright on the way out and on the way in.
  const leaving = mode === 'clear' ? clamp(modeT / 0.9, 0, 1) : 0, coming = clamp(1 - beamT / 0.8, 0, 1), beam = Math.max(leaving, coming);
  if (beam > 0) { sx *= 1 - beam * 0.8; sy *= 1 + beam * 0.25; beamUp(out, x, -y, Math.sin(Math.min(1, beam * 1.3) * Math.PI) * 0.9 + 0.1, dt); }
  if (leaving >= 1) return;
  const ghost = world.deaths > 0, l = posePig(p, name, arg, p.dir, dt, rate), safe = p.safe > 0 && !p.fresh && p.dead <= 0, item = pigItem('hero', l, x, y, sx, sy, { flash: beam * 0.7 + (safe ? 0.05 + 0.05 * Math.sin(clock * 26) : 0) });
  out.items.push(item);
  if (p.towel) out.items.push({ mesh: mesh.scarf, bones: [item.bones[Models.BONE.chest]], pal: NOPAL, rim: 0.4 });
  if (ghost) out.items.push({ mesh: mesh.badgeH, bones: [item.bones[Models.BONE.head]], pal: NOPAL });
  if (p.jet > 0) for (const z of [2.2, -2.2]) {
    const [jx, jy, jz] = M4.apply(item.bones[Models.BONE.chest], -7.1, 9.4, z), len = 13 + Math.random() * 7;
    streak(out.sprites, [jx, jy + 1.5, jz], [jx - p.dir * 3, jy - len, jz], 3.4, [...FLAME[1], 0]); streak(out.sprites, [jx, jy + 1, jz], [jx - p.dir * 2, jy - len * 0.6, jz], 1.7, [9, 7, 5, 0]); glow(out.sprites, jx, jy - 2, jz, 8, FLAME[0]);
    if (dt > 0 && Math.random() < 0.6) puff(1, jx, -jy + 8, { speed: 60, life: 0.35, colors: FLAME, angle: -UP, spread: 0.5, z: jz });
  }
  if (p.jet > 0) out.moving.push({ x: x - p.dir * 7, y: -y + 4, z: 6, r: 95, c: hot('#ff9a4a', 7) });
  out.moving.push({ x: x - 10, y: -y + 46, z: 60, r: 120, c: ghost ? [0.3, 0.5, 0.75] : [0.28, 0.32, 0.42] });
}
function beamUp(out, x, y, k, dt) {
  for (const [w, c] of [[17, 0.10], [10, 0.22], [4, 0.5]]) streak(out.sprites, [x, y, 3], [x, y + 56, 3], w, [0.5 * c * k * 3, 1.4 * c * k * 3, 2 * c * k * 3, 0]);
  if (dt > 0) for (let i = 0; i < 3; i++) particles.push({ x: x + (Math.random() - 0.5) * 22, y: y + Math.random() * 44, z: 6, vx: 0, vy: 20 + Math.random() * 40, vz: 0, t: 0, life: 0.5, g: 0, size: 2.4, color: pickOne([[3, 4.5, 6], [6, 5, 3]]) });
  out.moving.push({ x, y: y + 24, z: 20, r: 110, c: [1.2 * k, 3 * k, 4.2 * k] });
}
function enemyItem(e, a, dt, out) {
  const x = lerp(e.px, e.x, a), y = lerp(e.py, e.y, a), v = Math.abs(e.vx), air = e.y < e.home.y, lord = e.type === 'lord';
  if (e.dead > 0.5) return;
  let sx = 1, sy = 1; if (e.dead) { const k = clamp(e.dead / 0.1, 0, 1), away = clamp((e.dead - 0.3) / 0.2, 0, 1); sx = (1 + 0.55 * k) * (1 - away); sy = Math.max(0.02, (1 - 0.8 * k) * (1 - away)); }
  if (lord && e.stun > 0) sy *= 1 - 0.3 * Math.max(0, Math.sin((0.9 - e.stun) * 9)) * e.stun;
  if (e.form && FORMS[e.form]) {
    const [k, up] = FORMS[e.form], l = turn(e, dt), hop = air ? 0 : Math.abs(Math.sin(e.run / 11)) * 4, m = M4.chain(M4.move(x, -y + hop, 0), M4.rotY(l.yaw + (e.form === 'sofa' || e.form === 'toaster' ? Math.PI / 2 * e.dir : 0)), M4.rotZ(Math.sin(e.run / 11) * 0.12), M4.scale(sx * k, sy * k, sx * k), M4.move(0, up, 0)); out.items.push(prop(e.form, m, NOPAL, { rim: 0.8, flash: 0.04 + 0.04 * Math.sin(clock * 9 + e.home.x0) })); return;
  }
  const flash = e.stun > 0.25 ? 0.15 + 0.15 * Math.sin(clock * 40) : 0;
  if (e.type === 'egg') { out.items.push(eggItem(e, x, y, sx, sy, dt)); glow(out.sprites, x + e.dir * 13, -y + 25, 6, e.alert ? 12 : 7, hot('#4fd0ff', e.alert ? 1.4 : 0.5)); return; }
  if (e.type === 'dribble') {
    const l = turn(e, dt), squash = air ? clamp(Math.abs(e.vy) / 1600, 0, 0.18) : Math.abs(Math.sin(e.run / 13)) * -0.1 + Math.sin(clock * 3 + e.home.x0) * 0.02;
    out.items.push({ mesh: mesh.dribble, bones: [M4.chain(M4.move(x, -y + (air ? 0 : Math.abs(Math.sin(e.run / 13)) * 3), 0), M4.rotY(l.yaw), M4.scale(sx * (1 - squash), sy * (1 + squash), sx * (1 - squash)))], pal: NOPAL, rim: 0.7 }); return;
  }
  const name = e.stun > 0.25 ? 'hurt' : air ? 'fall' : v > 80 ? 'run' : v > 5 ? 'walk' : 'idle', l = posePig(e, name, name === 'idle' || name === 'hurt' ? clock + e.home.x0 : e.run, e.dir, dt, 26);
  const armed = !!e.alert && !e.dead && !(e.stun > 0), near = l.yaw < -Math.PI / 2 ? -1 : 1; e.up = (e.up || 0) + ((armed ? 1 : 0) - (e.up || 0)) * ease(16, dt); e.kick = (e.kick || 0) * (1 - ease(11, dt));
  const base = l.pose; l.pose = { ...base };              // the weapon arm comes up over whatever the legs are doing
  if (e.up > 0.01) { const lift = lord ? 1.5 : 1.5 + (e.aim ?? 0.4) + e.kick * 0.5, k = e.up; l.pose.elL += (0.12 - base.elL) * k; l.pose.shL += (lift - 0.12 - base.twist * 0.2 - base.lean - base.shL) * k; l.pose.outL += (0.02 - base.outL) * k; if (!lord) { l.pose.shR += (1.05 - base.shR) * k; l.pose.elR += (0.9 - base.elR) * k; l.pose.twist *= 1 - k * 0.8; } }
  l.pose.nod += Math.sin(e.run / 6.5) * dt * 4;             // chickens will do that
  const it = { ...pigItem('', l, x, y, sx, sy, { size: lord ? 1.35 : 1, near }), mesh: lord ? mesh.layer : mesh.trooper, pal: NOPAL, flash, rim: lord ? 1.5 : 0.6 }; l.pose = base; out.items.push(it);
  if (!lord) { const tip = M4.apply(it.bones[Models.BONE.foreL], 0.8, -6.5, 7.6); e.muzzle = [tip[0], tip[1]]; if (e.flare > 0) { e.flare -= dt; glow(out.sprites, ...tip, 9, [6, 1.2, 0.7]); out.moving.push({ x: tip[0], y: tip[1], z: tip[2] + 6, r: 60, c: hot('#ff5a3a', 4) }); } }
  if (lord && !e.dead) { const h = M4.apply(it.bones[Models.BONE.foreL], 0.8, 2, 7.6), q = M4.apply(it.bones[Models.BONE.foreL], 0.8, -18, 7.6); streak(out.sprites, h, q, 5, [2.6, 0.25, 0.25, 0]); out.moving.push({ x: (h[0] + q[0]) / 2, y: (h[1] + q[1]) / 2, z: q[2] + 8, r: 95, c: hot('#ff3a3a', 4) }); }
}
// Swing round to face the way it's going.
function turn(e, dt) { let l = looks.get(e); if (!l) looks.set(e, l = { yaw: Models.facing(e.dir) }); l.yaw += (Models.facing(e.dir) - l.yaw) * ease(12, dt); return l; }
function eggItem(e, x, y, sx, sy, dt, size = 1) {
  const l = turn(e, dt), base = M4.chain(M4.move(x, -y, 0), M4.rotY(l.yaw), M4.rotZ(-e.vx * e.dir * 0.0011 + Math.sin(e.run / 5) * 0.02), M4.scale(sx * size, sy * size, sx * size));
  return { mesh: mesh.egg, bones: [base, M4.mul(base, M4.rotY(e.alert ? Math.sin(clock * 9) * 0.08 : Math.sin(clock * 1.3 + x * 0.01) * 0.7))], pal: NOPAL, rim: 0.5 };
}

// ---- Sprites and props --------------------------------------------------------------------
function glow(out, x, y, z, r, c, a = 0, kind = 0) { Scenery.quad(out, [[x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]], [...c, a], kind); }
function streak(out, p, q, w, c) { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w; Scenery.quad(out, [[p[0] - nx, p[1] - ny, p[2]], [q[0] - nx, q[1] - ny, q[2]], [q[0] + nx, q[1] + ny, q[2]], [p[0] + nx, p[1] + ny, p[2]]], c, 1); }
const NOPAL = new Array(32).fill(0), slot = (c, k) => { const p = NOPAL.slice(); p.splice(0, 4, ...linear(c), k); return p; };
const prop = (name, m, pal = NOPAL, more = {}) => ({ mesh: mesh[name], bones: [m], pal, ...more });
function zapItem(z, out) {
  const live = z.live, x = z.x, low = -z.y + 13, len = -z.top + z.y - 13, now = z.t0 ??= { k: 0 }; now.k += ((live ? 1 : 0) - now.k) * 0.3;
  const high = low + (-z.top - low) * now.k, c = live ? slot('#ff5050', 6) : z.warn ? slot('#ff5050', 2 + 2 * Math.sin(clock * 40)) : slot('#5a2a34', 0.1);
  out.items.push(prop('zap', M4.move(x, -z.y, 0), c));
  if (z.warn && Math.random() < 0.6) { glow(out.sprites, x, low, 4, 9, hot('#ff4a4a', 2)); if (Math.random() < 0.3) streak(out.sprites, [x, low, 1], [x, low + 14, 1], 2, [3, 0.6, 0.6, 0]); }
  if (now.k < 0.05) return;
  const hum = 1 + Math.sin(clock * 47) * 0.06; streak(out.sprites, [x, low - 2, 1], [x, high + 3, 1], 11 * hum, [0.75, 0.05, 0.06, 0]); streak(out.sprites, [x, low - 1, 1.5], [x, high + 1.5, 1.5], 5 * hum, [5, 0.5, 0.5, 0]); streak(out.sprites, [x, low - 1, 2], [x, high, 2], 2.6, [7, 6, 6, 0]);
  out.moving.push({ x, y: (low + high) / 2, z: 14, r: 115, c: hot('#ff4a4a', 5 * now.k) });
}

// ---- The level -------------------------------------------------------------------------
function drawLevel(a, dt) {
  const w = world, p = w.player, px = lerp(p.px, p.x, a), py = lerp(p.py, p.y, a), out = { items: [], sprites: [], moving: [] };
  if (dt > 0) {                                           // the camera leads the way you run and eases vertically
    cam.look += (clamp(p.vx * 0.42, -80, 80) - cam.look) * ease(2.6, dt);
    const tx = clamp(px + cam.look - VIEW_W / 2, 0, w.width - VIEW_W), ty = clamp(py - VIEW_H * 0.6 + clamp(p.vy * 0.12, -10, 55), 0, w.height - VIEW_H), far = Math.abs(ty - cam.y);
    cam.x += (tx - cam.x) * ease(9, dt); cam.y += (ty - cam.y) * ease(p.grounded ? 6 : far > 50 ? 9 : 2.5, dt);
    cam.y = clamp(cam.y, Math.max(0, py - VIEW_H + 30), Math.max(0, Math.min(w.height - VIEW_H, py - 48)));
    shake = Math.max(0, shake - dt * 22);
  }
  const sh = calm ? 0 : shake, cx = cam.x + VIEW_W / 2 + (Math.random() - 0.5) * sh, cy = -(clamp(cam.y, 0, w.height - VIEW_H) + VIEW_H / 2) + (Math.random() - 0.5) * sh;
  const seen = (x, y, m = 70) => Math.abs(x - cx) < VIEW_W / 2 + m && Math.abs(-y - cy) < VIEW_H / 2 + m, { items, sprites, moving } = out, accent = linear(scene.theme.accent);

  drifters(items, cx, cy); for (const [p, q] of wires) string(sprites, p, q);
  for (const z of w.crushers) if (seen(z.x, z.y, 130)) { const m = [z.x + (z.warn && !calm ? Math.sin(clock * 90) * 0.7 : 0), -z.y]; items.push(prop('crusher', M4.move(m[0], m[1] + z.gap, 0), NOPAL, { front: 0 }), prop('crusherTop', M4.move(z.x, -z.y, 0), NOPAL, { front: 0 })); }
  if (seen(w.goal.x, w.goal.y, 120)) {
    const o = w.goal, y = -o.y, k = w.guarded ? 0.25 : 1; items.push(prop('goal', M4.move(o.x, y, -4), NOPAL, { front: 0 }));
    for (let i = 0; i < 3; i++) streak(sprites, [o.x, y + 1, -4], [o.x, y + 56, -4], 17 - i * 5, accent.map((v, j) => (0.10 + 0.05 * Math.sin(clock * (3 + i) + i)) * k * [1, 2, 2.6][j]).concat(0));
    for (let i = 0; i < 9; i++) { const t = (clock * 0.45 + i * 0.37) % 1, q = i * 2.4 + clock; glow(sprites, o.x + Math.cos(q) * 13, y + t * 54, -4 + Math.sin(q) * 8, 2.6, [2 * k, 3.6 * k, 4.6 * k]); }
    moving.push({ x: o.x, y: y + 26, z: 16, r: 125, c: [1.4 * k, 2.6 * k, 3.6 * k] });
  }
  for (const c of w.checkpoints) if (seen(c.x, c.y, 100)) {
    const y = -c.y; items.push(prop('monolith', M4.move(c.x, y, -24), NOPAL, { front: 0, rim: c.lit ? 1.6 : 0.5 }));
    if (c.lit) { for (const [r, k] of [[34, 0.28], [18, 0.4]]) streak(sprites, [c.x, y - 6, -28], [c.x, y + 62, -28], r, [0.5 * k, 0.8 * k, 1.5 * k, 0]); for (let i = 0; i < 7; i++) { const t = (clock * 0.25 + i / 7) % 1, q = i * 2.4; glow(sprites, c.x + Math.cos(q) * 16 * (0.4 + t), y + 6 + t * 52, -18, 2.2 * (1 - t) + 0.6, [2.4, 2.6, 3.4]); } moving.push({ x: c.x, y: y + 30, z: 10, r: 95, c: [1, 1.5, 2.8] }); }
  }
  for (const o of toasters) if (seen(o.x, o.y)) {
    const jolt = Math.exp(-o.pop * 6) * Math.sin(o.pop * 40) * 0.12, y = -o.y; items.push(prop('toaster', M4.chain(M4.move(o.x, y, -14), M4.rotY(-0.25 + Math.sin(clock * 1.1) * 0.06), M4.scale(1.05, 1.05 + jolt, 1.05)), NOPAL, { front: 0, rim: 0.5 }));
    const h = 13 + Math.max(0, 120 * o.pop - 190 * o.pop * o.pop); for (const s of [1, -1]) items.push(prop('toast', M4.chain(M4.move(o.x + s * 0.8, y + h, -14 + s * 1.8), M4.rotY(-0.25), M4.rotZ(h > 13.1 ? o.pop * 6 * s : 0), M4.scale(0.95)), NOPAL, { front: 0 }));
  }
  for (const g of guests) if (seen(g.x, g.y)) items.push(guestItem(g));
  for (const o of pages) if (!o.taken && seen(o.x, o.y)) { const y = -o.y + 18 + Math.sin(clock * 2.2 + o.x) * 2; items.push(prop('guide', M4.chain(M4.move(o.x, y, 0), M4.rotY(Math.sin(clock * 1.3 + o.x) * 0.55), M4.rotX(-0.08)), NOPAL, { rim: 0.8 })); glow(sprites, o.x, y, -8, 24, hot('#4a7aff', 0.8)); moving.push({ x: o.x, y, z: 16, r: 70, c: hot('#7aa0ff', 2) }); }
  for (const o of w.towels) if (!o.taken && seen(o.x, o.y)) { items.push(prop('towel', M4.chain(M4.move(o.x, -o.y + 3 + Math.sin(clock * 2.4) * 1.4, 0), M4.rotY(clock * 0.8)), NOPAL, { rim: 0.7 })); glow(sprites, o.x, -o.y + 8, -8, 22, hot('#35c4b4', 0.6)); }
  for (const o of fish) if (!o.taken && seen(o.x, o.y)) { const m = M4.move(o.x, -o.y, 0), q = clock * 1.4; items.push({ mesh: mesh.bowl, bones: [m, M4.chain(m, M4.move(Math.sin(q) * 1.4, Math.abs(Math.sin(q * 1.7)) * 3.4, 0), M4.rotY(Math.cos(q) > 0 ? 0.3 : PI_ + 0.3))], pal: NOPAL, rim: 0.6 }); }
  for (const o of buttons) if (seen(o.x, o.y)) { const m = M4.move(o.x, -o.y, 0); items.push({ mesh: mesh.button, bones: [m, M4.mul(m, M4.move(0, -2.6 * o.down, 0))], pal: NOPAL, rim: 0.5 }); glow(sprites, o.x, -o.y + 7, 2, 16 + Math.sin(clock * 4) * 3, improb > 0 ? hot('#b46aff', 1.6) : hot('#ff3a3a', 0.8)); }
  if (improb > 0) moving.push({ x: px, y: -py + 40, z: 40, r: 210, c: [0.9 + Math.sin(clock * 5) * 0.6, 0.5, 1.4 + Math.sin(clock * 3.1) * 0.7] });
  w.lifts.forEach((l, i) => { const x = lerp(l.px, l.x, a), y = lerp(l.py, l.y, a); if (!seen(x, y, 90)) return; items.push({ mesh: scene.lifts[i], bones: [M4.move(x, -y, 0)], pal: NOPAL, front: 0 }); if (w.def.saucers) for (const s of [0.12, 0.88]) string(sprites, [x + l.len * s, -y, -30], [x + l.len * s, -y + 420, -30]); glow(sprites, x + l.len / 2, -y - 24, 2, 26, accent.map(v => v * 0.7)); moving.push({ x: x + l.len / 2, y: -y - 26, z: 0, r: 85, c: accent.map(v => v * 2.5) }); });
  for (const s of w.springs) if (seen(s.x, s.y)) { const k = s.t < 0.5 ? Math.exp(-s.t * 7) * Math.sin(s.t * 26) * 13 : 0, h = Math.max(1.5, 4 + k); items.push(prop('springBase', M4.move(s.x, -s.y, 0)), prop('coil', M4.chain(M4.move(s.x, -s.y + 2, 0), M4.scale(1, h, 1))), prop('springTop', M4.move(s.x, -s.y + 3 + h, 0))); }
  for (const z of w.zaps) if (seen(z.x, z.y, 90)) zapItem(z, out);
  for (const o of w.truffles) if (!o.taken && seen(o.x, o.y, 20)) items.push(prop('truffle', M4.chain(M4.move(o.x, -o.y + Math.sin(clock * 3 + o.x * 0.05) * 1.5, 0), M4.rotY(clock * 2 + o.x * 0.03), M4.rotX(0.4)), NOPAL, { rim: 0.4 }));
  for (const o of w.stars) if (!o.taken && seen(o.x, o.y)) {
    const y = -o.y + Math.sin(clock * 2) * 2; items.push(prop('star', M4.chain(M4.move(o.x, y, 0), M4.rotX(0.42), M4.rotY(clock * 0.9), M4.scale(1.15)), NOPAL, { rim: 0.8 })); glow(sprites, o.x, y + 2, -8, 26, hot('#ff6a1a', 0.7)); moving.push({ x: o.x, y: y + 6, z: 14, r: 70, c: hot('#ff7a2a', 3) });
    if (dt > 0 && Math.random() < 0.12) puff(1, o.x, -y - 5, { speed: 22, life: 1.1, colors: [[0.5, 0.42, 0.4]], angle: UP, spread: 0.4, w: 9, smoke: true, size: 5 });
  }
  for (const e of w.enemies) if (seen(e.x, e.y)) enemyItem(e, a, dt, out);
  for (const c of critters) items.push({ mesh: mesh.dribble, bones: [M4.chain(M4.move(c.x, c.y, 8), M4.rotY(Models.facing(Math.sign(c.vx) || 1)), M4.scale(0.42 * clamp((3.2 - c.t) * 3, 0, 1)))], pal: NOPAL, rim: 0.7 });
  for (const b of bolts) { const l = Math.hypot(b.vx, b.vy), q = [b.x - b.vx / l * 15, b.y - b.vy / l * 15, 2]; streak(sprites, q, [b.x, b.y, 2], 3.2, [5, 0.4, 0.3, 0]); streak(sprites, q, [b.x, b.y, 2.5], 1.1, [6, 5, 4, 0]); }
  if (mode === 'play' || modeT < 1) playerItem(p, a, dt, out);
  drawParticles(sprites);
  show({ cx, cy, viewH: VIEW_H, ox: cam.look * -0.35, oy: 62, ...out, film: w.def.mono ? calm ? 0.5 : 1 : 0, skyAt: [0.1 + 0.08 * clamp(cam.x / Math.max(1, w.width - VIEW_W), 0, 1), 0.02 + 0.16 * (1 - clamp(cam.y / Math.max(1, w.height - VIEW_H), 0, 1))], dim: paused ? 0.35 : mode === 'clear' ? 1 - clamp((modeT - 0.7) * 1.5, 0, 0.72) : 1 });
  for (const l of labels) { l.el.style.transform = `translate(${(l.x - cx + VIEW_W / 2) / VIEW_W * size.w}px, ${(l.y + cy + VIEW_H / 2 - l.t * 16) / VIEW_H * size.h}px) translate(-50%, -50%)`; l.el.style.opacity = clamp(3 - l.t * 3, 0, 1); }
}
// Lost property floating past the windows, and the waltzing space station.
let wires = [];                                           // the strings you are not supposed to notice
function drifters(items, cx, cy) {
  wires = [];
  const L = LEVELS[levelIndex], list = L.drift, span = 1500, z = -330;
  const far = improb > 0 ? 1.8 : 1, ship = ((clock * 30 + 500 - cx * 0.2) % 2600 + 2600) % 2600 - 1300;
  if (L.crimson && Math.abs(ship) < 1050) items.push(prop('crimson', M4.chain(M4.move(cx + ship, cy + 150, -720), M4.rotY(-0.28), M4.scale(2.4)), NOPAL, { front: 0, rim: 0.5 }));   // three miles long, and it needs a wash
  if (L.fleet) for (const [x, y, zz, yaw] of [[-420, 215, -900, 0.5], [120, 290, -1250, 0.35], [560, 170, -1050, 0.6]]) items.push(prop('boargon', M4.chain(M4.move(cx * 0.72 + 300 + x, cy * 0.72 + y - 60, zz), M4.rotY(yaw), M4.scale(2.4)), NOPAL, { front: 0, rim: 0.4 }));   // hanging there, exactly as bricks do not
  for (const [n, v, ph, dy, k0] of list) { const k = k0 * far;
    const x = ((clock * v + ph - cx * 0.35) % span + span) % span - span / 2; if (Math.abs(x) > 560) continue;
    items.push(prop(n, M4.chain(M4.move(cx + x, cy + dy + Math.sin(clock * 0.3 + ph) * 26, z), M4.rotZ(Math.sin(clock * 0.21 + ph) * 0.5), M4.rotY(clock * 0.24 + ph), M4.rotX(Math.sin(clock * 0.17) * 0.3), M4.scale(k)), NOPAL, { front: 0, rim: 0.6 }));
    if (n === 'saucer' || n === 'cardplanet') { const y = cy + dy + Math.sin(clock * 0.3 + ph) * 26; for (const s of [-1, 1]) wires.push([[cx + x + s * 8 * k, y + 6 * k, z], [cx + x + s * 8 * k, y + 700, z]]); }
  }
  if (L.giant) {                                          // fifty feet tall and out for a stroll
    const x = (world.t * 17 + 900) % (world.width + 900) - 450, l = posePig(actors.giant, 'walk', clock * 9, 1, 1 / 60, 20); items.push({ ...pigItem('', l, x, world.height + 40, 1, 1, { size: 11, z: -470 }), mesh: mesh.trooper, pal: NOPAL, rim: 0.5, front: 0 });
  }
  if (L.wheel) items.push(prop('wheel', M4.chain(M4.move(cx * 0.6 + 330, cy * 0.75 + 60, -820), M4.rotY(0.75), M4.rotX(0.25), M4.rotZ(clock * 0.16), M4.scale(2)), NOPAL, { front: 0, rim: 0.6 }));
}
function drawParticles(out) { for (const o of particles) { const k = o.t / o.life; if (o.smoke) glow(out, o.x, o.y, o.z, o.size * (0.6 + k), o.color.map(v => v * 0.55 * (1 - k)), 0.5 * (1 - k), 4); else glow(out, o.x, o.y, o.z, o.size * (1 - k * 0.5), o.color.map(v => v * (1 - k * k))); } }
const string = (out, [x, y, z], [X, Y]) => { const w = 0.55; Scenery.quad(out, [[x - w, y, z], [x + w, y, z], [X + w, Y, z], [X - w, Y, z]], [0.75, 0.75, 0.75, 0.85], 1); };
const PI_ = Math.PI;
function guestItem(g, z = -17) {
  if (Cast.EXTRAS[g.who]) { const dir = (world?.player.x ?? g.x) < g.x ? -1 : 1, l = z ? posePig(g, g.who === 'faye' && g.near ? 'hurt' : 'idle', clock, dir, 1 / 60, 10) : { yaw: -0.75, pose: Models.POSES.idle(0) }; return { ...pigItem('', l, g.x, g.y, 1, 1, { z }), mesh: mesh[g.who], pal: Cast.EXTRAS[g.who], front: 0 }; }
  const y = -g.y, t = clock + g.home * 0.1; let body = M4.move(g.x, y, z), head;
  if (g.who === 'skitter') { body = M4.mul(body, M4.rotY((g.v ?? 0) < 0 ? PI_ - 0.3 : 0.3)); head = M4.chain(body, M4.move(-3, 7, 0), M4.rotZ(Math.sin(t * 2.3) * 0.22), M4.rotY(Math.sin(t * 1.1) * 0.7), M4.move(3, -7, 0)); }
  else {
    const look = clamp(((world?.player.x ?? g.x) - g.x) / 90, -1, 1) * 0.6; body = M4.chain(body, M4.rotY(0.12 + look * 0.3), M4.scale(1, 1 + Math.sin(t * 2) * 0.008, 1));
    const [nod, neck] = { melvin: [0.32 + Math.sin(t * 0.7) * 0.07, 14], crouton: [Math.sin(t * 2.6) * 0.05, 20], cat: [-0.06 + Math.sin(t * 1.7) * 0.05, 21], spanner: [Math.sin(t * 1.3) * 0.06, 20], jar: [Math.sin(t * 0.9) * 0.1, 12] }[g.who]; head = M4.chain(body, M4.move(0, neck, 0), M4.rotY(look * (g.who === 'melvin' ? 0.4 : 1)), M4.rotX(nod), M4.rotZ(g.who === 'cat' ? Math.sin(t * 1.7) * 0.09 : g.who === 'melvin' ? 0.1 : 0), M4.move(0, -neck, 0));
  }
  return { mesh: mesh[g.who], bones: [body, head], pal: NOPAL, front: 0, rim: 0.8 };
}
// Hand a finished picture to the renderer.
function show(o) { R.draw({ env: scene.env, still: scene.still, far: scene.far, glass: scene.glass, atlas: scene.atlas, sky: scene.sky, time: clock, fade: fade > 0 ? fade : 0, items: o.items, lights: { moving: o.moving, fixed: scene.lamps }, ...o }); }

// ---- Opening logo, title and ending --------------------------------------------------------
const PARK = 3.4;                                         // seconds the logo is up; the tape settles after about one and a half
function tapePicture(image) {                             // the logo as it was "recorded", with the player's own lettering
  const c = Object.assign(document.createElement('canvas'), { width: 1280, height: 960 }), g = c.getContext('2d'); g.fillStyle = '#030308'; g.fillRect(0, 0, 1280, 960);
  g.drawImage(image, 110, 480 - 530 * image.height / image.width, 1060, 1060 * image.height / image.width);
  g.font = '700 52px Consolas, "Courier New", monospace'; g.fillStyle = '#f4f4f4'; g.fillText('PLAY', 110, 135); g.beginPath(); g.moveTo(252, 97); g.lineTo(252, 137); g.lineTo(286, 117); g.fill(); g.fillText('SP', 1105, 135);
  return R.texture(c);
}
const actors = { giant: {}, hero: {}, trooper: {}, egg: {}, layer: {}, rider: {} };
function drawTitle(dt) {
  scene = { ...scenes[0], still: [], far: [], glass: [], lamps: [] };
  const out = { items: [], sprites: [], moving: [{ x: 30, y: 60, z: 60, r: 170, c: hot('#ff9ab0', 1) }, { x: -80, y: 30, z: 50, r: 120, c: hot('#6fb4ff', 1) }] }, slide = clock * 95 % 96, bob = (f, k) => Math.sin(clock * f) * k;
  for (let i = -2; i < 4; i++) out.items.push({ mesh: mesh.walkway, bones: [M4.move(i * 96 - slide, 0, 0)], pal: NOPAL, front: 0 });
  const run = (key, m, x, size, v, z, aim) => { const l = posePig(actors[key], 'run', clock * v, 1, dt, 34); if (aim) { l.pose.shL += (1 - l.pose.shL) * 0.8; l.pose.elL += (0.55 - l.pose.elL) * 0.8; } const it = pigItem(key === 'hero' ? 'hero' : '', l, x, 0, 1, 1, { size, z }); if (m) { it.mesh = m; it.pal = NOPAL; } out.items.push(it); return it; };
  run('hero', null, 50 + bob(0.9, 5), 1.28, 150, 4);
  const hop = Math.abs(Math.sin(clock * 5)), dx = 14 + bob(1.3, 3); out.items.push({ mesh: mesh.dribble, bones: [M4.chain(M4.move(dx, hop * 10, 8), M4.rotY(Models.facing(1)), M4.scale(0.85 * (1.08 - hop * 0.12), 0.85 * (0.9 + hop * 0.2), 0.85))], pal: NOPAL, rim: 0.7 });
  run('trooper', mesh.trooper, -18 + bob(1.1, 4), 1, 165, 0, true); actors.egg.vx = 105; actors.egg.dir = 1; actors.egg.alert = 1; actors.egg.run = clock * 90; out.items.push(eggItem(actors.egg, -48 + bob(0.8, 3), 0, 1, 1, dt));
  const lord = run('layer', mesh.layer, -82 + bob(0.7, 3), 1.22, 140, -4, true), tip = [2, -18].map(y => M4.apply(lord.bones[Models.BONE.foreL], 0.8, y, 7.6)); streak(out.sprites, tip[0], tip[1], 4, [2.6, 0.25, 0.25, 0]);
  if (Math.floor(clock * 2.2) !== lastPew && clock % 3 < 1.6) { lastPew = Math.floor(clock * 2.2); bolts.push({ x: -8, y: 15, vx: 230, vy: 90 + Math.random() * 90, t: 0 }); }
  for (const b of bolts) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; const l = Math.hypot(b.vx, b.vy); streak(out.sprites, [b.x - b.vx / l * 9, b.y - b.vy / l * 9, 2], [b.x, b.y, 2], 1.8, [5, 0.5, 0.4, 0]); } bolts = bolts.filter(b => b.t < 1.1);
  const zoom = 1 + 2.4 * Math.exp(-modeT * 3.2);
  out.items.push({ mesh: mesh.title, bones: [M4.chain(M4.move(0, 58 + bob(1.7, 0.8), -4), M4.rotX(-0.06), M4.rotY(bob(0.8, 0.07)), M4.scale(zoom, 1 / Math.sqrt(zoom), 1))], pal: NOPAL, rim: 0.3 });
  show({ cx: 0, cy: 32, viewH: 126, ox: 0, oy: 6, ...out, skyAt: [0.15 + Math.sin(clock * 0.07) * 0.015, 0.02] });
}
// The crawl is set in type once, onto a picture. Browsers draw only part of a tall, tilted, moving page element.
function crawlPicture() {
  const K = 16, W = 128, lines = [], c = document.createElement('canvas'), g = c.getContext('2d'), box = document.createElement('template'); box.innerHTML = CRAWL; let y = 0;
  const face = size => `${size > 10 ? 800 : 700} ${size * K}px "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`;
  for (const el of box.content.children) {
    const head = el.tagName !== 'P', size = el.tagName === 'H1' ? 11 : 6.4, step = size * (head ? 1.1 : 1.3); g.font = face(size); let row = [];
    const put = last => { lines.push({ row, size, y: y + step / 2, head, last }); y += step; row = []; };
    for (const w of el.textContent.trim().split(/\s+/)) { if (row.length && g.measureText([...row, w].join(' ')).width > W * K) put(false); row.push(w); } put(true); y += size * (head ? 0.5 : 1);
  }
  c.width = W * K; c.height = Math.ceil(y * K); g.fillStyle = '#fff'; g.textBaseline = 'middle';
  for (const l of lines) { g.font = face(l.size); const widths = l.row.map(w => g.measureText(w).width), full = g.measureText(l.row.join(' ')).width, gap = l.last || l.row.length < 2 ? g.measureText(' ').width : (W * K - widths.reduce((a, b) => a + b)) / (l.row.length - 1); let x = l.head ? (W * K - full) / 2 : 0; l.row.forEach((w, i) => { g.fillText(w, x, l.y * K); x += widths[i] + gap; }); }
  return { t: R.texture(c), w: W, h: c.height / K };
}
function drawCrawl() {                                    // the ship goes overhead. And keeps going.
  scene = { ...scenes[0], still: [], far: [], glass: [], lamps: [] };
  // It climbs away to the top left as it shrinks, and is gone before the words get that far.
  const t = modeT, z = 240 - t * 62 - t * t * 9, away = (256 - z) / 256, k = clamp((13 - t) / 3, 0, 1), out = { items: [], sprites: [], moving: [] };
  const place = M4.chain(M4.move(8 - 72 * away, -10 + Math.hypot(66, 66 * away), z), M4.rotY(Math.PI / 2 + 0.3), M4.rotZ(0.24), M4.scale(3.4, 1.7, 2.1), M4.scale(k));
  if (k > 0) { out.items.push({ mesh: mesh.ship, bones: [place], pal: NOPAL, rim: 0.8, front: 0 }); const j = M4.apply(place, -54, 0, 0); glow(out.sprites, ...j, 34 * k, hot('#ff9a4a', 1.4 * k)); }
  show({ cx: 0, cy: 0, viewH: 165, ox: 0, oy: -10, ...out, skyAt: [0.0, 0.03], dim: 0.75 }); R.crawl(mesh.crawl ??= crawlPicture(), t * 8.05 + 8, 1 - Math.max(0, fade));
}
// Between decks the ship goes too fast. There are three settings.
const WARP = 3, GEARS = [[0, 'Light speed', 'Sensible. Tidy. Dull.'], [0.8, 'Silly speed', 'Please hold on to your trotters'], [1.6, 'Tartan speed', 'They have gone the full kilt']];
const TARTAN = [['#ff2a3a', 13, 2.2], ['#1fd05f', 6, 1.8], ['#ffe04a', 1.6, 4], ['#ff2a3a', 13, 2.2], ['#3f7dff', 6, 2], ['#ffffff', 1.4, 3]];
function startWarp() { if (calm) return startLevel(levelIndex + 1); sceneOf(levelIndex + 1); mode = 'warp'; modeT = 0; fade = 1; hush(); clearLabels(); Sound.play('warp'); }
function drawWarp(dt) {
  scene = { ...scenes[0], still: [], far: [], glass: [], lamps: [] };
  const t = modeT, out = { items: [], sprites: [], moving: [{ x: 0, y: 70, z: 40, r: 260, c: hot('#ffd0a0', 1.5) }] }, plaid = clamp((t - 1.5) / 0.35, 0, 1), silly = clamp((t - 0.7) / 0.3, 0, 1), X = 165, Y = 96;
  const bar = (p, q, dx, dy, dz, c) => Scenery.quad(out.sprites, [[p[0] - dx, p[1] - dy, p[2] - dz], [q[0] - dx, q[1] - dy, q[2] - dz], [q[0] + dx, q[1] + dy, q[2] + dz], [p[0] + dx, p[1] + dy, p[2] + dz]], [...c, 0], 1);
  if (silly > 0) Scenery.quad(out.sprites, [[-9000, -4000, -2650], [9000, -4000, -2650], [9000, 4000, -2650], [-9000, 4000, -2650]], [0.004, 0.002, 0.012, silly], 1);   // the scenery cannot keep up
  if (plaid < 1) for (let i = 0; i < 110; i++) {          // stars, drawn out into lines
    const a = i * 2.4, r = 40 + (i * 37 % 110) * 1.7, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.7, z = (i * 211 + t * (500 + 700 * silly)) % 2200 - 2000, l = 20 + 160 * Math.min(1, t) + 260 * silly;
    const c = hot(silly > 0.5 ? ['#ff8ad0', '#8af5ff', '#ffe04a'][i % 3] : '#dfe8ff', 1.6 * (1 - plaid)); bar([x, y, z], [x, y, z - l], -Math.sin(a) * 0.9, Math.cos(a) * 0.9, 0, c);
  }
  if (plaid > 0) {                                         // a tunnel of woven light
    const near = 150, far = -2600; TARTAN.forEach(([c, w, k], n) => { const col = hot(c, k * plaid * 0.36);
      for (let i = -2; i < 2; i++) { const u = (i + (n + 0.5) / 6) / 2; for (const s of [-1, 1]) { bar([u * X, s * Y, near], [u * X, s * Y, far], w, 0, 0, col); bar([s * X, u * Y, near], [s * X, u * Y, far], 0, w * 0.6, 0, col); } }
      for (let i = 0; i < 9; i++) { const z = ((i + n / 6) * 300 + t * 520) % 2700 - 2560, q = hot(c, k * plaid * 0.36 * clamp((120 - z) / 160, 0, 1)); for (const s of [-1, 1]) { bar([-X, s * Y, z], [X, s * Y, z], 0, 0, w * 2.4, q); bar([s * X, -Y, z], [s * X, Y, z], 0, 0, w * 2.4, q); } }
    });
  }
  const j = 0.6 + silly + plaid * 1.4, place = M4.chain(M4.move(Math.sin(clock * 31) * j * 0.5, -6 + Math.sin(clock * 27) * j * 0.5, -40 - 60 * plaid), M4.rotY(UP - 0.35), M4.rotZ(0.1), M4.rotX(Math.sin(clock * 2.3) * 0.12), M4.scale(1 + plaid * 0.25, 1, 1));
  out.items.push({ mesh: mesh.ship, bones: [place], pal: NOPAL, rim: 0.8, front: 0 }); const c = hero(), l = posePig(actors.rider, 'ride', clock, 1, dt, 20); out.items.push({ mesh: mesh[c.id], bones: Models.bones(M4.mul(place, M4.move(-1, -4.5, 0)), l.pose), pal: c.pal, rim: 0.75, front: 0 });
  glow(out.sprites, ...M4.apply(place, -56, 0, 0), 17 + silly * 7, hot('#ff9a4a', 1.6));
  show({ cx: 0, cy: 0, viewH: 165, ox: 0, oy: 12, ...out, skyAt: [0.0, 0.1], dim: 0.9 });
}
function drawEnd(dt) {
  scene = { ...sceneOf(LEVELS.length - 1), still: [], far: [], glass: [], lamps: [] };
  const x = -60 + Math.min(modeT * 26, 60), y = -8 + Math.min(modeT * 6, 20) + Math.sin(clock * 1.7) * 2.5, tilt = 0.1 + Math.sin(clock * 1.7 + 0.8) * 0.03, place = M4.chain(M4.move(x, y, 0), M4.rotZ(tilt), M4.rotY(-0.42), M4.rotX(0.12)), out = { items: [], sprites: [], moving: [] };
  out.items.push({ mesh: mesh.ship, bones: [place], pal: NOPAL, rim: 0.7 });
  const c = hero(), l = posePig(actors.rider, 'ride', clock, 1, dt, 20); out.items.push({ mesh: mesh[c.id], bones: Models.bones(M4.mul(place, M4.move(-1, -4.5, 0)), l.pose), pal: c.pal, rim: 0.75 });
  out.items.push(prop('wheel', M4.chain(M4.move(-150, 62, -330), M4.rotY(0.7), M4.rotX(0.25), M4.rotZ(clock * 0.2), M4.scale(0.8)), NOPAL, { front: 0, rim: 0.6 }));
  // Darth Layer, clinging on for the sequel.
  const w = posePig(actors.layer, 'hurt', clock, 1, dt, 20), q = modeT * 0.5; out.items.push({ mesh: mesh.layer, bones: Models.bones(M4.chain(M4.move(120 - modeT * 9, 30 + Math.sin(clock) * 5, -90), M4.rotZ(q), M4.rotY(q * 0.7), M4.scale(0.9)), w.pose), pal: NOPAL, rim: 1.5, front: 0 });
  const [jx, jy, jz] = M4.apply(place, -52, 0, 0), [kx, ky, kz] = M4.apply(place, -96 - Math.random() * 12, 0, 0);
  streak(out.sprites, [jx, jy, jz], [kx, ky, kz], 13, [...hot('#ff8f3a', 2.2), 0]); streak(out.sprites, [jx, jy, jz], [lerp(jx, kx, 0.6), lerp(jy, ky, 0.6), lerp(jz, kz, 0.6)], 6, [7, 5, 3, 0]); glow(out.sprites, jx - 2, jy, jz, 26, hot('#ff9a4a', 2));
  out.moving.push({ x: jx - 10, y: jy, z: jz + 20, r: 110, c: hot('#ff9a4a', 5) });
  if (dt > 0) puff(2, jx - 18, -jy, { speed: 110, life: 0.9, colors: FLAME, angle: Math.PI + tilt, spread: 0.4, z: jz, size: 5 });
  drawParticles(out.sprites);
  show({ cx: 0, cy: 0, viewH: 165, ox: 0, oy: 20, ...out, skyAt: [0.02 + Math.min(modeT, 30) * 0.003, 0.05] });
}

// ---- Text on top: plain page elements, touched only when something changes --------------------
const time = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const HEART = '<svg viewBox="0 0 24 24"><path fill="#ff4d67" d="M12 21C5 15.6 2 12 2 8a5.3 5.3 0 0 1 10-2.6A5.3 5.3 0 0 1 22 8c0 4-3 7.600-10 13z"/><ellipse cx="7.400" cy="7.600" rx="2.300" ry="1.600" fill="#ffc2ca" transform="rotate(-35 7.400 7.600)"/></svg>', CHILLI = '<svg viewBox="0 0 24 24"><path fill="#ff5a1f" d="M15 6c3 1 4 4 3 7-1.600 5-7 8.600-14 8.400 5-1.600 7-4.400 7.600-8C12 10 12 7 15 6z"/><path fill="none" stroke="#46c24f" stroke-width="2.400" stroke-linecap="round" d="M12.600 7.600c1.400-1.600 4-1.800 5.600-.200M15.600 6c0-1.600.600-2.800 2-3.600"/></svg>';
$('stars').innerHTML = CHILLI.repeat(3);
const shown = {};
function put(key, value, apply) { if (shown[key] !== value) { shown[key] = value; apply(value); } }
let overlay = () => {
  put('mode', paused ? 'paused' : mode, v => { $('game').dataset.mode = v; $('go').textContent = v === 'title' ? 'Start' : 'Jump'; if (v !== 'play') { touch.clear(); document.querySelectorAll('#touch .down').forEach(b => b.classList.remove('down')); } });
  put('muted', Sound.muted, v => document.querySelector('[data-do="sound"]').classList.toggle('muted', v));
  put('tune', mode === 'title' ? 'parade' : mode === 'crawl' ? 'crawl' : mode === 'end' ? 'waltz' : mode === 'play' ? null : shown.tune, v => { if (v === 'parade' || v === 'waltz') Sound.setSong(v, 2.6); else if (v === 'crawl') Sound.setSong(null); });
  const level = mode === 'play' || mode === 'clear', w = world, me = hero();
  put('hud', mode === 'play', v => { $('hud').hidden = !v; });
  if (mode === 'play') {
    put('hearts', w.hearts, v => { $('hearts').innerHTML = HEART.repeat(v); delete shown.hp; });
    put('hp', w.player.hp, v => [...$('hearts').children].forEach((e, i) => e.classList.toggle('off', i >= v)));
    put('towel', !!w.player.towel, v => { $('towel').hidden = !v; });
    put('truffles', `${w.truffles.filter(o => o.taken).length}/${w.truffles.length}`, v => { $('truffles').textContent = v; });
    put('stars', w.stars.map(s => +s.taken).join(''), v => [...$('stars').children].forEach((e, i) => e.classList.toggle('off', v[i] !== '1')));
    put('clock', (Sound.muted ? 'Muted  ' : '') + time(w.t), v => { $('clock').textContent = v; });
  }
  put('mono', level && !!w.def.mono, v => stage.classList.toggle('mono', v));
  put('alert', mode === 'play' && w.hearts > 1 && w.player.hp === 1, v => stage.classList.toggle('alert', v));
  const tilt = calm || lurch <= 0 ? '' : `rotate(${(Math.sin(lurch * 9) * lurch * 1.7).toFixed(2)}deg) scale(${(1 + lurch * 0.035).toFixed(3)})`; put('tilt', tilt, v => { cv.style.transform = v; });
  const talking = mode === 'play' && comm.t > 0; put('comm', talking ? comm.who + comm.text : '', v => { $('comm').hidden = !v; if (v) { $('comm').children[0].src = portraits[comm.who === 'me' ? me.id : comm.who]; $('comm').querySelector('b').textContent = NAMES[comm.who] || me.name; $('comm').querySelector('p').textContent = comm.text; } });
  const intro = mode === 'play' && modeT < 3.6;
  put('intro', intro ? levelIndex : -1, v => { $('intro').hidden = v < 0; if (v >= 0) { $('intro').children[0].textContent = LEVELS[v].episode; $('intro').children[1].textContent = LEVELS[v].name; } });
  if (intro) $('intro').style.opacity = clamp(Math.min(modeT * 4, (3.6 - modeT) * 3), 0, 1);
  put('crawl', mode === 'crawl', v => { $('crawl').hidden = !v; $('crawl').innerHTML = v ? CRAWL : ''; });
  if (!level && labels.length) clearLabels();
  let html = '', low = false; put('warp', mode === 'warp', v => $('panel').classList.toggle('warp', v));
  if (paused) html = '<h1>Paused</h1><p>' + (Sound.running ? 'The universe will wait. It has a book.' : 'This browser is blocking the sound. Check its autoplay setting for this site.') + '</p>' + (fingers ? '<div class="do"><button data-do="resume">Resume</button><button data-do="restart">Restart deck</button><button data-do="quit">Quit</button></div>' : '<p class="go">Enter resume &nbsp; R restart &nbsp; Q quit &nbsp; M sound</p>');
  else if (mode === 'title') {
    const best = store.best[LEVELS[menuLevel].song]; low = true;
    html = `<h1>&lsaquo; ${LEVELS[menuLevel].episode}: ${LEVELS[menuLevel].name} &rsaquo;</h1><p class="go">Starring <b>${me.name}</b>. ${me.about}</p><p>${best ? `Best ${time(best.time)}, ${best.stars} of 3 vindaloos. ` : ''}${fingers ? 'Left, right: episode &nbsp; Down: star' : 'Up/Down change star &nbsp; Left/Right episode &nbsp; Enter start'}</p>`;
  } else if (mode === 'crawl') { low = true; html = `<p>${fingers ? 'Tap' : 'Enter'} to skip, as is tradition</p>`; }
  else if (mode === 'warp') { low = true; const g = GEARS.filter(g => modeT >= g[0]).pop(); html = `<h1>${g[1]}</h1><p>${g[2]}</p>`; }
  else if (mode === 'clear' && modeT > 1) {
    const row = (i, a, b) => `<dt style="--i:${i}">${a}</dt><dd style="--i:${i}">${b}</dd>`, n = a => a.filter(o => o.taken).length, [date, log] = LOGS[levelIndex];
    html = `<h1>${me.name}\u2019s log</h1><p class="log">${date} ${log}</p><dl>${row(0, 'Time', time(w.t))}${row(1, 'Truffles', `${n(w.truffles)} of ${w.truffles.length}`)}${row(2, 'Vindaloos', `${n(w.stars)} of 3`)}${row(3, 'Guide pages', `${n(pages)} of ${pages.length}`)}${row(4, 'Clucked', w.stomps)}</dl>${newBest ? '<p style="color:#9dffc4">New best time!</p>' : ''}<p class="go">${fingers ? 'Tap' : 'Enter'} to energize</p>`;
  } else if (mode === 'end') { low = true; html = `<h1>Escaped! Tune in next week</h1><p class="go">Time ${time(total.time)}, ${total.truffles} of ${total.allTruffles} truffles, ${total.stars} vindaloos, ${total.deaths} holograms</p><p>Will ${me.name} find Earth? Will Darth Layer land? Will anybody have toast? And who has the towel?</p><p>1993 demo by DreamPark</p>`; }
  put('panel', html, v => { $('panel').hidden = !v; $('panel').innerHTML = v; $('panel').classList.toggle('low', low); });
};

// ---- Main loop -------------------------------------------------------------------------
// Share of full resolution, and whether to use the best (slow) edge smoothing. Chosen by a test at start-up.
const DETAIL = [[1, true], [1, false], [0.85, false], [0.7, false], [0.55, false]];
let last = 0, owed = 0, frames = 0, late = 0, detail = 0, size = { w: 960, h: 540 };
function fit() {
  const r = stage.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, (fingers ? 1280 : 1920) / r.width) * DETAIL[detail][0];
  size = { w: r.width, h: r.height }; R.resize(Math.max(320, Math.round(r.width * k)), Math.max(180, Math.round(r.height * k)), DETAIL[detail][1]);
}
addEventListener('resize', fit);
// Draws a busy scene and waits for it, dropping detail until a frame takes a comfortable time.
function chooseDetail() {
  const gl = R.gl, px = new Uint8Array(4), once = () => { const t = performance.now(); draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  for (detail = 0; ; detail++) { fit(); once(); once(); const a = [once(), once(), once(), once(), once()].sort((x, y) => x - y); if (a[1] < 11 || detail === DETAIL.length - 1) return; }
}
function watchSpeed(dt) {

  if (mode !== 'play' || paused || detail === DETAIL.length - 1 || dt >= 0.1) return;
  frames++; if (dt > 0.024) late++;
  if (frames < 90) return;
  if (late > 7) { detail++; fit(); }
  frames = late = 0;
}
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.1); last = now;   // the first frame can be stamped earlier than the end of loading
  readPad(); watchSpeed(dt);
  if (!paused) advance(dt);
  draw(paused ? 0 : dt);
  requestAnimationFrame(frame);
}
function advance(dt) {
  clock += dt; modeT += dt; beamT += dt; lurch = Math.max(0, lurch - dt * 1.6); fade = Math.max(0, fade - dt * 2.4);
  if (mode === 'park' && modeT > PARK) { mode = 'title'; modeT = 0; fade = 1; }
  if (mode === 'play' || mode === 'clear') {
    if (freeze > 0) freeze -= dt; else for (owed += dt; owed >= DT; owed -= DT) { if (mode === 'clear') world.t -= DT; world.step(mode === 'play' ? input() : {}); }
  }
  if (mode === 'crawl' && modeT > 34) startLevel(0);
  if (mode === 'warp' && modeT > WARP) startLevel(levelIndex + 1);
  if (mode === 'play') { sideshow(dt); runComms(dt); }
  for (const o of particles) { o.t += dt; o.vy -= o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; }
  particles = particles.filter(o => o.t < o.life);
  for (const o of labels) { o.t += dt; if (o.t >= 1) o.el.remove(); } labels = labels.filter(o => o.t < 1);
}
function draw(dt) {
  if (mode === 'title') drawTitle(dt); else if (mode === 'crawl') drawCrawl(); else if (mode === 'end') drawEnd(dt); else if (mode === 'warp') drawWarp(dt); else if (mode === 'park') R.tape(mesh.parkTape, modeT + 0.55, clamp(Math.min(modeT * 5, (PARK - modeT) * 5), 0, 1), calm); else drawLevel(clamp(owed / DT, 0, 1), dt);
  overlay();
}
async function boot() {
  const pause = () => new Promise(r => setTimeout(r)), park = new Image(); park.src = DREAMPARK; await park.decode(); mesh.parkTape = tapePicture(park);
  await pause(); fit();
  for (const c of Cast.CREW) { const b = Models.buildPig({ pack: true, visor: c.visor !== false, gloves: c.gloves }); c.dress(b); mesh[c.id] = R.mesh(b); await pause(); }
  const bit = Cast.extras(); for (const k in bit) mesh[k] = R.mesh(bit[k]); await pause();
  mesh.trooper = R.mesh(Cast.chicken(false)); mesh.layer = R.mesh(Cast.chicken(true)); mesh.egg = R.mesh(Cast.egg()); mesh.dribble = R.mesh(Cast.fluff()); await pause();
  for (const p of [Models.props(), Cast.things(), Guests.models(), Guests.things()]) { for (const k in p) mesh[k] = R.mesh(p[k]); await pause(); }
  mesh.title = R.mesh(Models.lettering('SPACEPIGS!')); await pause();
  const walk = new MeshBuilder(); walk.set({ color: '#8f9cbf', rough: 0.34, metal: 0.35 }).box(48, -2, -2, 48, 2, 22, 1); walk.set({ rough: 0.45, metal: 0.2, kind: 2 }).box(48, -8, -3, 48, 4.5, 20, 0.5); walk.set({ color: '#8390b4', rough: 0.35, metal: 0.45 }).box(48, -14, -2.5, 48, 2, 21, 1.2); mesh.walkway = R.mesh(walk);
  const h = new MeshBuilder(); h.set({ color: '#bfe4ff', glow: 3 }).box(8.4, 29.6, 1.1, 0.35, 1.7, 0.4, 0.15).box(8.4, 29.6, -1.1, 0.35, 1.7, 0.4, 0.15).box(8.4, 29.6, 0, 0.35, 0.4, 1, 0.15); mesh.badgeH = R.mesh(h);
  startLevel(0); draw(0); await pause();
  paintPortraits(); startLevel(0); chooseDetail();
  crew = clamp(store.best.crew || 0, 0, Cast.CREW.length - 1);
  mode = 'park'; modeT = 0; clock = 0; R.gl.bindFramebuffer(R.gl.FRAMEBUFFER, null); R.gl.clearColor(0, 0, 0, 1); R.gl.clear(R.gl.COLOR_BUFFER_BIT); last = performance.now(); Sound.setSong(null); booted = true;
  $('loading').remove();
  requestAnimationFrame(frame);
}
// Faces for the comms panel, photographed from the models themselves.
function paintPortraits() {
  const shoot = (key, items, cy, viewH, extra = {}) => {
    scene = { ...scenes[0], still: [], far: [], glass: [], lamps: [] }; show({ cx: 0, cy, viewH, ox: 0, oy: 0, items, sprites: [], moving: [], skyAt: [0.1, 0.1], fade: 0, ...extra });
    const c = Object.assign(document.createElement('canvas'), { width: 160, height: 160 }), s = cv.height; c.getContext('2d').drawImage(cv, (cv.width - s) / 2, 0, s, s, 0, 0, 160, 160); portraits[key] = c.toDataURL();
  };
  const sit = (yaw = -0.75) => ({ yaw, pose: Models.blend(null, Models.POSES.idle(0), 1) });
  for (const c of Cast.CREW) shoot(c.id, [{ ...pigItem('', sit(), -1, 0), mesh: mesh[c.id], pal: c.pal }], 24.5, 24);
  shoot('layer', [{ ...pigItem('', sit(), -1, 0), mesh: mesh.layer, pal: NOPAL, rim: 1.6 }], 26, 31, { skyAt: [0.2, 0.2] });
  shoot('toaster', [prop('toaster', M4.rotY(-0.3))], 9, 25);
  for (const [who, cy, h] of [['melvin', 20, 25], ['crouton', 25, 18], ['cat', 26, 18], ['sirloin', 25.5, 26], ['faye', 24.5, 26], ['spanner', 25, 21], ['jar', 15, 29]]) shoot(who, [guestItem({ who, x: 0, y: 0, home: 0 }, 0)], cy, h, { skyAt: [0.2, 0.2] });
  shoot('guide', [prop('guide', M4.id(), NOPAL, { front: 0 })], 0, 19); shoot('boargon', [{ ...pigItem('', { yaw: -0.75, pose: Models.blend(null, Models.POSES.idle(0), 1) }, -1, 0), mesh: mesh.ensign, pal: Models.pal('#7f9a4c', '#4a4030', '#2a261e', '#1c1a16', '#2a261e', '#ffffff', '#ffffff', '#5a5648') }], 24.5, 24, { skyAt: [0.2, 0.2] });
  const eye = new MeshBuilder(), m = M4.rotX(Math.PI / 2); eye.set({ color: '#0a0a0e', rough: 0.2 }).box(0, 0, -3, 30, 20, 2, 0.5).set({ color: '#c3cbe0', rough: 0.2, metal: 0.7 }).lathe(0, 0, 0, [[7.6, -1], [9, 0], [9, 1.4], [7.6, 2]], 40, m).set({ color: '#c80a10', glow: 0.9, rough: 0.05 }).lathe(0, 0, 0, [[7.6, 0.6], [5.6, 2.4], [2.4, 3.6], [0, 3.9]], 40, m).set({ color: '#ffd24a', glow: 6 }).lathe(0, 0, 0, [[1.7, 3.6], [1.2, 4.2], [0, 4.5]], 24, m);
  shoot('ham', [{ mesh: R.mesh(eye), bones: [M4.id()], pal: NOPAL }], 0, 22);
}
const ready = boot();
ready.catch(e => { $('loading').textContent = 'Could not start: ' + e.message; throw e; });

// For the automated checks.
if (location.protocol === 'file:') window.SpacePigsDebug = { ready, portraits, get pages() { return pages; }, get improb() { return improb; }, get babble() { return babble; }, get guests() { return guests; }, comm, get detail() { return DETAIL[detail]; }, setDetail(i) { detail = i; fit(); }, scenes, startLevel, advance, draw, show, actors, posePig, pigItem, R, mesh, get world() { return world; }, get mode() { return mode; }, set mode(v) { mode = v; modeT = 2; }, set modeT(v) { modeT = v; }, held, set paused(v) { paused = v; }, setScene(s) { scene = s; }, cam: () => { const t = target(); cam.x = t.x; cam.y = t.y; cam.look = 0; } };
}
