// Platforms and signs: the parts of the scenery with the most personality.
const Fixtures = (() => {
'use strict';
const T = 16, WALL = -40, ATLAS = 1020, { hash } = Art, Q = Math.PI / 2;

// ---- Platforms ---------------------------------------------------------------------------------
// Every style has a flat top at y and reaches from z -40 to 22, so they all play the same.
// Each returns how far down it goes. Moving lifts are always hazard-striped.
const STEEL = { color: '#8f9cbf', rough: 0.36, metal: 0.4 }, along = (y, z) => M4.chain(M4.move(0, y, z), M4.rotZ(-Q));
const LEDGES = {
  hazard(m, cx, hx, y) {
    m.set(STEEL).box(cx, y - 2, -9, hx, 2, 31, 1.3); m.set({ color: '#ffffff', rough: 0.45, metal: 0.2, kind: 2 }).box(cx, y - 7.6, -10, hx - 1, 4, 29.4, 0.6);
    m.set({ color: '#8390b4', rough: 0.35, metal: 0.45 }).box(cx, y - 12.8, -9.5, hx - 0.4, 1.8, 30.4, 1.2); return 14.6;
  },
  grate(m, cx, hx, y, th) {                              // catwalk: open mesh on a braced girder
    m.set({ color: '#a3aecb', rough: 0.4, metal: 0.5, kind: 11 }).box(cx, y - 1.1, -9, hx, 1.1, 31, 0.5); m.set({ color: th.trim, rough: 0.35, metal: 0.45 });
    for (const z of [19, -36]) { m.box(cx, y - 3.2, z, hx, 1.2, 1.6, 0.6).box(cx, y - 12.6, z, hx, 1.2, 1.6, 0.6); const n = Math.max(2, Math.round(hx / 7)); for (let i = 0; i < n; i++) { const a = cx - hx + 1.5 + i / n * (hx * 2 - 3), b = a + (hx * 2 - 3) / n, up = i % 2; m.tube(t => [a + (b - a) * t, y - (up ? 12 - 8 * t : 4 + 8 * t), z], 0.85, 1, 6); } }
    return 13.8;
  },
  neon(m, cx, hx, y, th) {                               // the expensive end of the ship: white, curved and smug
    m.set({ color: '#a9b4d0', rough: 0.22, metal: 0.15 }).box(cx, y - 3.6, -9, hx, 3.6, 31, 2.6); m.set({ color: '#252b48', rough: 0.3, metal: 0.4 }).box(cx, y - 9.4, -11, Math.max(4, hx - 4), 3.4, 26, 2.4);
    m.set({ color: th.accent, glow: 2.6 }).box(cx, y - 7.6, 19.4, hx - 3, 0.7, 1, 0.4); return 12.8;
  },
  crates(m, cx, hx, y, th, seed) {                       // a plate laid over whatever cargo was handy
    m.set({ ...STEEL, color: '#99a3bf' }).box(cx, y - 1.2, -9, hx, 1.2, 31, 0.6); const n = Math.max(1, Math.round(hx / 13)), w = hx / n, paint = ['#4c78b4', '#4c78b4', '#c4513a', '#7f8cb4'];
    for (let i = 0; i < n; i++) { const r = hash(seed, i, 80), h = 4.8 + r * 1.3, x = cx - hx + (i * 2 + 1) * w, c = paint[Math.floor(hash(seed, i, 81) * 4)]; m.set({ color: c, rough: 0.6, metal: 0.15, kind: 12 }).box(x, y - 2.4 - h, -10 + r * 2, w - 0.7, h, 28.6, 0.7); m.set({ color: '#3a3f58', rough: 0.4, metal: 0.4 }); for (const s of [-1, 1]) m.box(x + s * (w - 1.8), y - 2.4 - h, 19.4 + r * 2, 0.9, h - 0.2, 0.7, 0.3); }
    return 13.6;
  },
  diner(m, cx, hx, y) {                                  // salvaged from the Restaurant at the End of the Corridor
    m.set({ color: '#f1e9d8', rough: 0.2, kind: 13 }).box(cx, y - 1.2, -9, hx, 1.2, 31, 0.9); m.set({ color: '#c9233b', rough: 0.28 }).box(cx, y - 7.4, -10, hx - 0.8, 4.8, 30.4, 3.4);
    m.set({ color: '#dfe5f2', rough: 0.12, metal: 0.8 }).box(cx, y - 3.4, 21, hx - 0.2, 0.6, 1, 0.4).box(cx, y - 11.6, 20, hx - 0.8, 0.6, 1, 0.4);
    for (let i = 0, n = Math.max(2, Math.round(hx / 6)); i < n; i++) m.set({ color: '#ffd98a', glow: 2 }).box(cx - hx + (i + 0.5) / n * hx * 2, y - 7.4, 20.6, 0.95, 0.95, 0.6, 0.5); return 12.4;
  },
  miner(m, cx, hx, y) {                                  // red-painted girders, three million years past their service
    const red = { color: '#a8402f', rough: 0.6, metal: 0.2, kind: 14 }; m.set({ ...red, color: '#b8503c' }).box(cx, y - 1.6, -9, hx, 1.6, 31, 0.7); m.set({ ...red, color: '#74281f' }).box(cx, y - 7.6, -12, hx - 0.6, 5, 27, 0.5); m.set(red).box(cx, y - 13.2, -9, hx, 1.3, 31, 0.6);
    for (let i = 0, n = Math.max(1, Math.round(hx / 11)); i <= n; i++) m.box(cx - hx + 1.4 + i / n * (hx * 2 - 2.8), y - 7.4, 17.4, 1.1, 4.8, 2.6, 0.4); return 14.4;
  },
  belt(m, cx, hx, y, th, seed, dir) {                    // it is going that way whether you are or not
    m.set({ color: '#2b2e3c', rough: 0.7, kind: dir > 0 ? 15 : 16 }).box(cx, y - 1.4, -9, hx, 1.4, 31, 0.9); m.set({ color: '#8390b4', rough: 0.35, metal: 0.45 }).box(cx, y - 7, 20, hx - 0.4, 3.6, 1.8, 0.8).box(cx, y - 7, -38, hx - 0.4, 3.6, 1.8, 0.8); m.set({ color: '#4a5068', rough: 0.4, metal: 0.5 });
    for (let x = cx - hx + 7; x < cx + hx - 4; x += 16) m.lathe(0, 0, 0, [[0, -28], [4, -28], [4, -28], [4, 27], [4, 27], [0, 27]], 14, M4.chain(M4.move(x, y - 7, -9), M4.rotX(Q))); m.set({ color: th.accent, glow: 2 }).box(cx, y - 7, 21.9, hx - 5, 0.6, 0.4, 0.2); return 11.6;
  },
  plywood(m, cx, hx, y) {                                // looks marvellous from the front
    m.set({ color: '#d9b98a', rough: 0.75 }).box(cx, y - 1.3, -9, hx, 1.3, 31, 0.4); m.set({ color: '#5f7fd0', rough: 0.5 }).box(cx, y - 6.4, 20, hx, 4.4, 1, 0.3); m.set({ color: '#ffd45e', rough: 0.5 }).box(cx, y - 4.6, 21.2, hx - 1, 0.8, 0.4, 0.2);
    m.set({ color: '#c39a62', rough: 0.85 }); for (let i = 0, n = Math.max(1, Math.round(hx / 14)); i <= n; i++) { const x = cx - hx + 2 + i / n * (hx * 2 - 4); m.box(x, y - 7, -9, 1.3, 4.6, 27, 0.3); } m.box(cx, y - 11.4, 4, hx - 1, 1, 1.8, 0.3).box(cx, y - 11.4, -30, hx - 1, 1, 1.8, 0.3); return 12.6;
  },
  rock(m, cx, hx, y, th, seed) {                         // papier mache, painted by someone who had seen a rock
    m.set({ color: '#c9b28c', rough: 0.95 }).box(cx, y - 2, -9, hx, 2, 31, 1.4); const n = Math.max(2, Math.round(hx / 11));
    for (let i = 0; i < n; i++) { const r = hash(seed, i, 90), q = hash(seed, i, 91), x = cx - hx + (i + 0.5) / n * hx * 2, w = hx / n; m.set({ color: q > 0.5 ? '#a48a62' : '#8f7550', rough: 0.95 }).box(x, y - 6.4 - r, -9 + q * 3, w + 1, 3.6 + r * 1.6, 27, 2.4); if (i && i < n - 1) m.set({ color: '#7d6544', rough: 0.95 }).box(x, y - 12.4 - r * 2, -11, w * 0.9, 3 + q * 2, 20, 2.4); }
    return 15;
  },
  saucer(m, cx, hx, y) {                                 // two dinner plates and a string
    const r = hx, at = [cx, y, -9]; m.set({ color: '#c9d2e4', rough: 0.2, metal: 0.6 }).lathe(...at, [[0, -13], [r * 0.34, -12.4], [r * 0.52, -9], [r, -3.4], [r, -2.2], [r * 0.94, 0], [r * 0.94, 0], [0, 0]], 40); m.set({ color: '#ffe9a0', glow: 3 });
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 2 * Math.PI; m.box(cx + Math.cos(a) * r * 0.76, y - 7, -9 + Math.sin(a) * r * 0.76, 1.5, 1.2, 1.5, 0.6); } return 13;
  },
  pipes(m, cx, hx, y, th) {                              // a duct with a mesh floor on it
    m.set({ color: '#a3aecb', rough: 0.4, metal: 0.5, kind: 11 }).box(cx, y - 1.1, -9, hx, 1.1, 31, 0.5);
    for (const [z, r, c] of [[17, 4.4, th.pipe], [8, 3.4, th.trim], [-8, 4.4, th.pipe], [-26, 4.4, th.trim]]) { const a = cx - hx + 0.6, b = cx + hx - 0.6, p = [[0, a], [r, a], [r, a]]; for (let x = a + 5; x < b - 5; x += 34) p.push([r, x], [r, x], [r * 1.16, x + 0.8], [r * 1.16, x + 4], [r, x + 4.8], [r, x + 4.8]); p.push([r, b], [r, b], [0, b]); m.set({ color: c, rough: 0.32, metal: 0.45 }).lathe(0, 0, 0, p, 20, along(y - 2.2 - r, z)); }
    return 11.2;
  },
};
// Two styles to a deck, so each place has its own look.
const MIX = [['crates', 'hazard'], ['miner', 'pipes'], ['grate', 'neon'], ['diner', 'neon'], ['neon', 'grate'], ['miner', 'grate'], ['plywood', 'plywood'], ['neon', 'pipes'], ['rock', 'plywood']];
function platform(m, th, theme, x0, x1, y, floating, only, dir) {
  const n = 1, parts = [];
  for (let i = 0; i < n; i++) {
    const a = Math.round((x0 + (x1 - x0) * i / n) / T) * T, b = Math.round((x0 + (x1 - x0) * (i + 1) / n) / T) * T, seed = Math.round(a * 7 + y), pool = MIX[theme], s = only || pool[Math.floor(hash(a / T, Math.round(y / T), 77) * pool.length)];
    const cx = (a + b) / 2, hx = (b - a) / 2, depth = LEDGES[s](m, cx, hx, y, th, seed, dir); parts.push({ a, b, depth });
    if (floating) for (let j = 0, k = Math.max(1, Math.round(hx / 70)); j < k; j++) {   // loose ones hang on glowing lifters
      const x = a + (j + 0.5) / k * hx * 2, r = Math.min(13, hx * 0.6), v = y - depth + 0.6;
      m.set({ color: '#5b678e', rough: 0.35, metal: 0.5 }).lathe(x, v, -9, [[r, 0], [r, -2], [r * 0.7, -7], [r * 0.7, -7], [0, -7]], 24); m.set({ color: th.accent, glow: 2.4 }).lathe(x, v, -9, [[r * 0.62, -6.6], [r * 0.5, -8.2], [0, -8.6]], 20);
    }
  }
  return x => (parts.find(p => x < p.b) || parts[n - 1]).depth;
}

// ---- Signs -------------------------------------------------------------------------------------
// Real boards in the scene, lit and shadowed like everything else. The lettering comes from one shared picture.
const FONT = '"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif';
const COLOURS = { hint: ['#0a1430', '#eafcff'], warn: ['#ffc53a', '#23253a'], plain: ['#e9eef8', '#23253a'], red: ['#c8242f', '#ffffff'], green: ['#137a52', '#eafff4'], guide: ['#15204a', '#ffe08a'], pink: ['#f7a8c4', '#4a1230'] };
class Signs {
  // solid(x, y) tells whether a tile is plain wall.
  constructor(def, th, solid) {
    this.def = def; this.th = th; this.solid = solid; this.list = []; this.x = 0; this.y = 0; this.row = 0;
    this.cv = Object.assign(document.createElement('canvas'), { width: ATLAS, height: ATLAS }); this.g = this.cv.getContext('2d'); this.g.textBaseline = 'middle'; this.g.textAlign = 'center';
    this.ledges = []; for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) if (Art.isPlatform(def.cells[y * def.w + x])) { const a = x; while (x < def.w && Art.isPlatform(def.cells[y * def.w + x])) x++; this.ledges.push({ x0: a ? a * T : -999, x1: x >= def.w ? 9999 : x * T, y: -y * T }); }
    const spot = ([c, r], w, h, d = 4) => [c * T + 8 - w, c * T + 8 + w, -r * T - d, -r * T + h];   // things a sign must not hide or be hidden by
    this.busy = [spot(def.goal, 36, 76), ...def.checkpoints.map(p => spot(p, 24, 62)), ...def.toasters.map(p => spot(p, 22, 30)), ...def.stars.map(p => spot(p, 22, 22, 18)), ...def.springs.map(p => spot(p, 14, 14)), ...def.guests.map(([, c, r]) => spot([c, r], 24, 48)), ...def.crushers.map(o => spot([o.col, o.row], 30, 150)), ...def.tubes.flatMap(([a, b, c, d]) => World.tubePath({ x: a * T + 8, y: b * T }, { x: c * T + 8, y: d * T }).map(q => [q.x - 26, q.x + 26, -q.y - 30, -q.y + 30])),
      ...def.lifts.map(l => [Math.min(l.col, l.to[0]) * T - 6, (Math.max(l.col, l.to[0]) + l.len) * T + 6, -Math.max(l.row, l.to[1]) * T - 30, -Math.min(l.row, l.to[1]) * T + 12])];
    this.cover();
  }
  cover() {                                              // the Guide's jacket, always in the same corner of the picture
    const g = this.g; g.save(); g.translate(860, 820); g.fillStyle = '#1b2f86'; g.fillRect(0, 0, 160, 200); g.fillStyle = '#ffd84a'; g.font = `800 47px ${FONT}`; g.fillText("DON'T", 80, 62); g.fillText('PANIC', 80, 108); g.font = `700 17px ${FONT}`; g.fillStyle = '#cfe0ff'; g.fillText('The Hitch-Hogger\u2019s', 80, 154); g.fillText('Guide', 80, 176); g.restore();
  }
  draw(text, style, px) {                                // letter it and return its place in the picture
    const g = this.g, lines = text.split('\n'), [back, ink] = COLOURS[style], hint = style === 'hint'; g.font = `${hint ? 700 : 800} ${px}px ${FONT}`;
    const w = Math.min(1016, Math.ceil((Math.max(...lines.map(s => g.measureText(s).width)) + (hint ? 60 : 46)) / 4) * 4), h = Math.ceil((lines.length * px * 1.16 + 24) / 4) * 4;
    if (this.x + w > ATLAS) { this.x = 0; this.y += this.row + 4; this.row = 0; } if (this.y + h > 816) return null;
    const x = this.x, y = this.y, edge = hint ? this.th.accent : ink; this.x += w + 4; this.row = Math.max(this.row, h);
    g.fillStyle = back; g.fillRect(x, y, w, h); g.lineWidth = 3; g.strokeStyle = edge; g.beginPath(); g.roundRect(x + 6, y + 6, w - 12, h - 12, 8); g.stroke(); g.fillStyle = ink; lines.forEach((s, i) => g.fillText(s, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * px * 1.16 + 2));
    return { x, y, w, h };
  }
  // Is a board centred here clear of ledges, props and other boards? The margins allow for the camera moving about.
  free(x, y, hw, hh, lift = 10) {   // lift: how far above a floor to stay
    for (const l of this.ledges) if (x + hw > l.x0 - 26 && x - hw < l.x1 + 26 && y - hh < l.y + lift && y + hh > l.y - 30) return false;
    for (const b of this.busy) if (x + hw > b[0] && x - hw < b[1] && y + hh > b[2] && y - hh < b[3]) return false;
    return !this.list.some(o => Math.abs(o.x - x) < o.hw + hw + 12 && Math.abs(o.y - y) < o.hh + hh + 10);
  }
  flush(x, y, hw, hh) { for (let v = Math.floor(-(y + hh + 5) / T); v <= Math.floor(-(y - hh - 5) / T); v++) for (let u = Math.floor((x - hw - 5) / T); u <= Math.floor((x + hw + 5) / T); u++) if (!this.solid(u, v)) return false; return true; }
  mount(x, y, hw, hh) {                                  // how to hold it up: bolted on, standing, or hanging
    if (this.flush(x, y, hw, hh)) return { how: 'wall', cost: 0 };
    const under = this.ledges.filter(l => l.y < y - hh && x - hw * 0.7 > l.x0 + 3 && x + hw * 0.7 < l.x1 - 3).sort((a, b) => b.y - a.y)[0], over = this.ledges.filter(l => l.y > y + hh && x - hw * 0.7 > l.x0 + 3 && x + hw * 0.7 < l.x1 - 3).sort((a, b) => a.y - b.y)[0];
    if (under && y - hh - under.y < 70) return { how: 'stand', to: under.y, cost: 25 }; if (over && over.y - y - hh < 70) return { how: 'hang', to: over.y - 11, cost: 35 }; return null;
  }
  hint(c, r, text, style = 'hint') {
    const a = this.draw(text, style, 38); if (!a) return; const k = 0.25, hw = a.w * k / 2, hh = a.h * k / 2, X = c * T, Y = -r * T + 60; let best = null;
    for (let dy = -56; dy <= 72; dy += 4) for (let dx = -200; dx <= 200; dx += 8) { const x = X + dx, y = Y + dy, cost = Math.abs(dx) + Math.abs(dy) * 1.6; if (best && cost >= best.cost || x - hw < 6 || x + hw > this.def.w * T - 6 || !this.free(x, y, hw, hh)) continue; const m = this.mount(x, y, hw, hh); if (m && (!best || cost + m.cost < best.cost)) best = { x, y, hw, hh, a, ...m, cost: cost + m.cost, lit: style === 'hint' }; }
    if (best) this.list.push(best); else console.warn('No room for the sign:', text);
  }
  jokes(all, max) {                                      // scattered over whatever bare wall is left
    const { w, h } = this.def, spots = []; for (let y = 0; y < h; y++) for (let x = 1; x < w - 1; x++) if (this.solid(x, y)) spots.push([hash(x, y, 40), x * T + 8, -y * T - 8]); spots.sort((a, b) => a[0] - b[0]); let n = 0;
    for (const [text, style] of all) {
      if (n >= max) break; const a = this.draw(text, style, 34); if (!a) break; const k = 0.27, hw = a.w * k / 2, hh = a.h * k / 2, find = lift => spots.find(([, x, y]) => this.free(x, y, hw, hh, lift) && this.flush(x, y, hw, hh) && !this.list.some(o => Math.hypot(o.x - x, (o.y - y) * 1.6) < 130)), s = find(38) || find(10); if (s) { this.list.push({ x: s[1], y: s[2], hw, hh, a, how: 'wall', lit: false }); n++; }
    }
  }
  covers(x0, x1, y0, y1) { return this.ledges.some(l => x1 > l.x0 - 4 && x0 < l.x1 + 4 && y0 < l.y + 2 && y1 > l.y - 24) || this.list.some(o => x1 > o.x - o.hw - 4 && x0 < o.x + o.hw + 4 && y1 > o.y - o.hh - 4 && y0 < o.y + o.hh + 4); }
  build(b) {
    const metal = { color: '#5a6690', rough: 0.35, metal: 0.5 };
    for (const { x, y, hw, hh, a, how, to, lit } of this.list) {
      const z = how === 'wall' ? WALL + 1.4 : -33; b.set(lit ? { ...metal, color: '#38446e' } : metal).box(x, y, z, hw + 1.1, hh + 1.1, 1.4, 0.7); face(b, x, y, z + 1.7, hw, hh, a, lit ? 0.85 : 0);
      if (how === 'wall') continue; for (const s of [-0.7, 0.7]) { const [p, q] = how === 'stand' ? [to, y - hh] : [y + hh, to]; b.set(metal).lathe(x + hw * s, 0, z, [[1.1, p], [1.1, q]], 10); if (how === 'stand') b.lathe(x + hw * s, to, z, [[3, 0], [3, 0], [3, 1], [1.1, 1.8]], 14); }
    }
  }
}
// A rectangle showing part of the sign picture (material 10). Colour carries where in the picture to look, in steps of 4 pixels.
function face(b, x, y, z, hw, hh, a, glow = 0) {
  b.set({ rough: 0.42, metal: 0.05, kind: 10 }); const i = b.pos.length / 3, u = a.x / 4, v = 255 - a.y / 4, U = u + a.w / 4, V = v - a.h / 4;
  for (const [sx, sy, p, q] of [[-1, -1, u, V], [1, -1, U, V], [1, 1, U, v], [-1, 1, u, v]]) b.vert([x + sx * hw, y + sy * hh, z], [0, 0, 1], undefined, [p, q, glow * 255, 0]); b.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return b;
}
return { platform, Signs, face, COVER: { x: 860, y: 820, w: 160, h: 200 } };
})();
