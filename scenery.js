// Turns a level's tile map into 3D scenery with baked lamp light. Sim y points down; here up.
const Scenery = (() => {
'use strict';
const T = 16, WALL = -40, { hash } = Art;
const THEMES = [
  { sky: ['#07051a', '#1a1458', '#4a2288', '#a03a9c', '#f27a96'], planet: ['#ffe0b0', '#e8855f', '#6b2a5c'], at: [0.98, 0.6, 0.2], seed: 3, pig: 1,
    panel: '#56669f', trim: '#8c9ed6', wall: '#323e78', pipe: '#c4694a', accent: '#28d7f0', sun: [1.25, 1.12, 1.15], up: [0.17, 0.20, 0.42], down: [0.11, 0.05, 0.17], fog: '#1b1a4a', fogZ: [150, 900] },
  { sky: ['#0d0412', '#3a0f2c', '#7a2036', '#d0523a', '#ffb45e'], planet: ['#fff0c0', '#efab45', '#7a2c22'], at: [0.62, 0.62, 0.15], seed: 11,
    panel: '#7b5a86', trim: '#c094b2', wall: '#552e4c', pipe: '#d08048', accent: '#ff9a3c', sun: [1.45, 1.08, 0.88], up: [0.27, 0.16, 0.25], down: [0.17, 0.06, 0.06], fog: '#3a1428', fogZ: [150, 900] },
  { sky: ['#041024', '#0a3260', '#127088', '#36b8a8', '#c4f5cc'], planet: ['#e6faff', '#6cb4ea', '#22387c'], at: [0.72, 0.62, 0.22], seed: 23,
    panel: '#3f7396', trim: '#86bdd2', wall: '#1d4c70', pipe: '#8a94b8', accent: '#4affc4', sun: [1.2, 1.25, 1.3], up: [0.13, 0.25, 0.36], down: [0.04, 0.12, 0.15], fog: '#0f4a62', fogZ: [120, 1500] },
  { sky: ['#0a0418', '#2c0f4a', '#7a2458', '#e0703a', '#ffd98a'], planet: ['#fffbe0', '#ffc24a', '#e0602a'], at: [0.66, 0.6, 0.17], seed: 31,
    panel: '#2f6670', trim: '#d8ae62', wall: '#2a2f58', pipe: '#b88a4a', accent: '#ffc95a', sun: [1.4, 1.16, 0.95], up: [0.24, 0.19, 0.32], down: [0.16, 0.08, 0.08], fog: '#2a1840', fogZ: [150, 900] },
  { sky: ['#020308', '#070b18', '#10203c', '#2c4a78', '#8ab0e0'], planet: ['#ffffff', '#5a9ae0', '#1c4a8a'], at: [0.42, 0.42, 0.24], seed: 47,
    panel: '#aeb6c8', trim: '#dfe5f0', wall: '#7f889e', pipe: '#c4cad8', accent: '#ff5a4a', sun: [1.2, 1.2, 1.26], up: [0.24, 0.27, 0.34], down: [0.12, 0.13, 0.17], fog: '#0a1020', fogZ: [300, 2400] },
  { sky: ['#0a0604', '#2a120a', '#5a2412', '#a84a20', '#e8a060'], planet: ['#ffe6c0', '#c07a4a', '#5a2a20'], at: [0.6, 0.6, 0.2], seed: 59,
    panel: '#665658', trim: '#a8928c', wall: '#4a2a26', pipe: '#80848f', accent: '#7affc0', sun: [1.25, 1.05, 0.9], up: [0.2, 0.15, 0.16], down: [0.12, 0.06, 0.05], fog: '#20100c', fogZ: [150, 900] },
  { sky: ['#06050c', '#1a1430', '#3a2450', '#7a4a6a', '#e0a080'], planet: ['#ffe6c0', '#c07a4a', '#5a2a20'], at: [0.6, 0.6, 0.2], seed: 61,
    panel: '#b9a27c', trim: '#e8dcb8', wall: '#6a5a80', pipe: '#c4694a', accent: '#ffd45e', sun: [1.45, 1.28, 1.05], up: [0.24, 0.2, 0.26], down: [0.13, 0.09, 0.09], fog: '#0e0a16', fogZ: [250, 1300] },
  { sky: ['#1a0a30', '#5a2060', '#c8506a', '#ff9a5a', '#ffe0a0'], planet: ['#fff6e0', '#ffd0a0', '#c06a8a'], at: [0.76, 0.66, 0.12], seed: 71,
    panel: '#4f8f7e', trim: '#e6d6a4', wall: '#2f6a68', pipe: '#e0583a', accent: '#7affd0', sun: [1.45, 1.15, 0.95], up: [0.3, 0.2, 0.32], down: [0.16, 0.08, 0.12], fog: '#8a4560', fogZ: [180, 1900], city: [74, 48, 92] },
  { sky: ['#0a0a0c', '#26262a', '#5a5a60', '#9a9aa0', '#e8e8ee'], planet: ['#ffffff', '#d0d0d4', '#6a6a70'], at: [0.74, 0.72, 0.09], seed: 83,
    panel: '#8c8c92', trim: '#d8d8de', wall: '#5a5a60', pipe: '#a8a8ae', accent: '#f0f0ff', sun: [1.55, 1.5, 1.45], up: [0.2, 0.2, 0.22], down: [0.12, 0.12, 0.12], fog: '#55555c', fogZ: [300, 2200] },
];

function build(R, def) {
  const { w, h, cells } = def, th = THEMES[def.theme], b = new MeshBuilder(), far = new MeshBuilder(), glass = [], lamps = [], { isPlatform, isPanel, isWindow, isScreen, isPipe } = Art;
  const at = (x, y) => cells[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];   // edges carry on out of sight
  const near = (x, y, f) => f(at(x - 1, y)) || f(at(x + 1, y)) || f(at(x, y - 1)) || f(at(x, y + 1));
  const solid = (x, y) => { const t = at(x, y); return isPanel(t) || isPlatform(t) && near(x, y, isPanel); };
  const lamp = (x, y, z, r, color, k) => lamps.push({ x, y, z, r, c: linear(color).map(v => v * k) });
  const X0 = -5, X1 = w + 5, Y0 = -4, Y1 = h + 5;

  // Wall plates: one slab, bevelled wherever it ends.
  b.set({ color: th.panel, rough: 0.55, metal: 0.25, kind: 1 });
  const B = 2.4;
  for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
    if (!solid(x, y)) continue;
    const l = !solid(x - 1, y), r = !solid(x + 1, y), u = !solid(x, y - 1), d = !solid(x, y + 1), xa = x * T, xb = xa + T, ya = -y * T, yb = ya - T;
    const ia = xa + l * B, ib = xb - r * B, ja = ya - u * B, jb = yb + d * B, F = [0, 0, 1], z = WALL, deep = WALL - 16;
    b.patch([[ia, jb, z], [ib, jb, z], [ib, ja, z], [ia, ja, z]], [F, F, F, F]);
    const edge = (p, q, P, Q, n) => { b.patch([p, q, Q, P], [F, F, n, n]); b.patch([P, Q, [Q[0], Q[1], deep], [P[0], P[1], deep]], [n, n, n, n]); };
    if (l) edge([ia, jb, z], [ia, ja, z], [xa, yb, z - B], [xa, ya, z - B], [-1, 0, 0]);
    if (r) edge([ib, jb, z], [ib, ja, z], [xb, yb, z - B], [xb, ya, z - B], [1, 0, 0]);
    if (u) edge([ia, ja, z], [ib, ja, z], [xa, ya, z - B], [xb, ya, z - B], [0, 1, 0]);
    if (d) edge([ia, jb, z], [ib, jb, z], [xa, yb, z - B], [xb, yb, z - B], [0, -1, 0]);
  }
  // Frames round windows and screens, glazing bars, glass and glowing screens.
  const framed = (is, frame) => {
    b.set(frame);
    for (const across of [true, false]) for (const side of [0, 1]) {
      const [N, M] = across ? [h, w] : [w, h];
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
        const edge = k => { const [x, y] = across ? [k, i] : [i, k], [ox, oy] = across ? [x, y + (side ? 1 : -1)] : [x + (side ? 1 : -1), y]; return k < M && is(at(x, y)) && !is(at(ox, oy)); };
        if (!edge(j)) continue;
        const from = j; while (edge(j)) j++;
        const mid = (from + j) / 2 * T, half = (j - from) / 2 * T + 2.6, line = (i + side) * T;
        if (across) b.box(mid, -line, WALL + 1, half, 2.6, 5, 1.5); else b.box(line, -mid, WALL + 1, 2.6, half, 5, 1.5);
      }
    }
  };
  framed(isWindow, { color: th.trim, rough: 0.35, metal: 0.45 }); framed(isScreen, { color: '#4a5478', rough: 0.35, metal: 0.5 });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = at(x, y), xa = x * T, ya = -y * T;
    if (isScreen(t)) { b.set({ color: '#04080c', rough: 0.1, kind: 3 }).patch([[xa, ya - T, WALL - 3], [xa + T, ya - T, WALL - 3], [xa + T, ya, WALL - 3], [xa, ya, WALL - 3]], Array(4).fill([0, 0, 1])); if (x % 3 === 0 && y % 2 === 0) lamp(xa + 8, ya - 8, WALL + 18, 85, '#35d6e0', 0.55); }
    if (isWindow(t)) {
      quad(glass, [[xa, ya - T, WALL - 6], [xa + T, ya - T, WALL - 6], [xa + T, ya, WALL - 6], [xa, ya, WALL - 6]], [...th.up.map(v => v * 0.09), 0.04], 2);
      b.set({ color: th.trim, rough: 0.35, metal: 0.45 });
      if (x % 6 === 0 && isWindow(at(x - 1, y))) b.box(xa, ya - T / 2, WALL - 6, 1.3, T / 2, 2, 0.6);
      if (y % 8 === 0 && isWindow(at(x, y - 1))) b.box(xa + T / 2, ya, WALL - 6, T / 2, 1.3, 2, 0.6);
    }
  }
  // Pipes: neighbouring columns of pipe tiles become a cluster of round pipes with collars.
  const runs = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (at(x, y)) { const y0 = y; let n = 0; while (y < h && at(x, y)) { if (isPipe(at(x, y))) n++; y++; } if (n > 2) runs.push({ x, y0, y1: y, n }); }
  while (runs.length) {
    const g = [runs.shift()]; let k;
    while ((k = runs.findIndex(r => r.x === g[g.length - 1].x + 1 && Math.abs(r.y0 - g[0].y0) < 8)) >= 0) g.push(runs.splice(k, 1)[0]);
    const W = g.length * T, cx = g[0].x * T + W / 2, top = g[0].y0 <= 1 ? 300 : -g[0].y0 * T, bottom = Math.max(...g.map(r => r.y1)) >= h - 1 ? -h * T - 300 : -Math.max(...g.map(r => r.y1)) * T;
    const pipes = W < 40 ? [[0, W * 0.42]] : W < 64 ? [[-W * 0.27, W * 0.2], [W * 0.22, W * 0.26]] : [[-W * 0.36, W * 0.12], [0, W * 0.23], [W * 0.36, W * 0.12]];
    pipes.forEach(([dx, r], i) => {
      const prof = [[0, bottom], [r, bottom], [r, bottom]];
      for (let y = Math.ceil(bottom / 128) * 128 + i * 40; y < top - 12; y += 128) prof.push([r, y], [r, y], [r * 1.13, y + 1], [r * 1.16, y + 2.5], [r * 1.16, y + 8], [r * 1.13, y + 9.5], [r, y + 10.5], [r, y + 10.5]);
      prof.push([r, top], [r, top], [0, top]);
      b.set({ color: i % 2 ? th.pipe : th.trim, rough: 0.34, metal: 0.45 }).lathe(cx + dx, 0, -92 - (i % 2 ? 0 : 6), prof, 28);
    });
  }
  // Signs choose their places first, so that vents and lamps can keep out of the way.
  const signs = new Fixtures.Signs(def, th, solid); for (const s of def.hints) signs.hint(...s); signs.jokes(SIGNS[def.song], 4); signs.build(b);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!isPlatform(at(x, y))) continue;
    const from = x; while (x < w && isPlatform(at(x, y))) x++;
    let backed = false; for (let i = from; i < x; i++) backed ||= solid(i, y);
    const x0 = from === 0 ? X0 * T : from * T, x1 = x >= w ? X1 * T : x * T; const belt = def.belts.find(q => q[0] === from && q[1] === y); const depth = Fixtures.platform(b, th, def.theme, x0, x1, -y * T, !backed, belt && 'belt', belt && belt[2]);
    for (let i = from + 2; i < x || i === from + 2; i += 5) {
      const lx = Math.min(i, x - 1) * T + 8;
      if (backed) { b.set({ color: '#ffd9a0', glow: 3 }).box(lx, -y * T - depth(lx) - 0.4, 8, 9, 0.7, 2, 0.5); lamp(lx, -y * T - 24, 2, 74, '#ffb870', 0.55); } else lamp(lx, -y * T - 32, -4, 80, th.accent, 0.4);
    }
  }
  // Fittings on open wall: vents, lamps, cable runs and stencilled numbers.
  const clear = (x, y, cw, ch) => { for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) if (at(x + i, y + j) !== 6) return false; return true; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = hash(x, y, 40), X = x * T, Y = -y * T;
    if (r < 0.016 && clear(x, y, 2, 1) && !signs.covers(X, X + 32, Y - 16, Y)) {
      b.set({ color: '#39426a', rough: 0.4, metal: 0.4 }).box(X + 16, Y - 8, WALL, 13.5, 6, 2, 1);
      for (let i = 0; i < 4; i++) b.set({ color: th.trim, rough: 0.4, metal: 0.4 }).box(X + 16, Y - 4 - i * 2.7, WALL + 2.2, 11.5, 0.55, 0.8, 0.4);
      x += 2;
    } else if (r > 0.986 && clear(x, y - 1, 1, 3) && !signs.covers(X, X + T, Y - 20, Y + 4)) {
      if (r > 0.995) {                                   // HAM 9000 is watching
        b.set({ color: '#9aa6c4', rough: 0.25, metal: 0.6 }).box(X + 8, Y - 8, WALL, 6, 10.5, 1.6, 0.6); b.set({ color: '#08080c', rough: 0.15 }).box(X + 8, Y - 8, WALL + 0.5, 5.2, 9.7, 1.6, 0.4);
        const m = M4.chain(M4.move(X + 8, Y - 5, WALL + 2), M4.rotX(Math.PI / 2)); b.set({ color: '#c3cbe0', rough: 0.2, metal: 0.7 }).lathe(0, 0, 0, [[3.4, 0], [4.2, 0.4], [4.2, 1], [3.4, 1.2]], 24, m); b.set({ color: '#c80a10', glow: 1.3, rough: 0.05 }).lathe(0, 0, 0, [[3.4, 0.7], [2.4, 1.5], [1, 1.9], [0, 2]], 24, m); b.set({ color: '#ffd24a', glow: 6 }).lathe(0, 0, 0, [[0.9, 1.8], [0.6, 2.15], [0, 2.25]], 14, m);
        for (let i = 0; i < 4; i++) b.set({ color: '#4a5068', rough: 0.4 }).box(X + 8, Y - 12.6 - i * 1.2, WALL + 2.2, 3.4, 0.3, 0.3, 0.1);
        lamp(X + 8, Y - 5, WALL + 14, 60, '#ff3020', 0.7); continue;
      }
      const col = r > 0.991 ? '#ff4a5e' : th.accent;
      b.set({ color: '#39426a', rough: 0.4, metal: 0.5 }).box(X + 8, Y - 8, WALL, 5, 6, 2, 1.2); b.set({ color: col, glow: 3 }).box(X + 8, Y - 8, WALL + 2.4, 2.8, 3.8, 1.4, 1.2); lamp(X + 8, Y - 8, WALL + 12, 66, col, 0.8);
    }
  }

  if (def.wall === 'hall') {                                        // indoors: the far side of the hall, with big windows
    const mw = 260, mh = 190, Z = -230, x0 = Math.floor(-420 / mw), x1 = Math.ceil((w * T + 420) / mw), y0 = Math.floor((-h * T - 320) / mh), y1 = Math.ceil(320 / mh), steel = { color: th.wall, rough: 0.5, metal: 0.3 }, light = { color: th.panel, rough: 0.45, metal: 0.35 };
    for (let i = x0; i <= x1; i++) { far.set(steel).box(i * mw, (y0 + y1) / 2 * mh, Z, 17, (y1 - y0) / 2 * mh, 22, 5, 120); far.set(light).box(i * mw - 9, (y0 + y1) / 2 * mh, Z + 22, 2.5, (y1 - y0) / 2 * mh, 3, 1.5, 120).box(i * mw + 9, (y0 + y1) / 2 * mh, Z + 22, 2.5, (y1 - y0) / 2 * mh, 3, 1.5, 120); }
    for (let j = y0; j <= y1; j++) { far.set(steel).box((x0 + x1) / 2 * mw, j * mh, Z - 4, (x1 - x0) / 2 * mw, 11, 16, 4, 120); far.set({ color: th.pipe, rough: 0.35, metal: 0.5 }).lathe(0, 0, 0, [[3.4, x0 * mw], [3.4, x1 * mw]], 14, M4.chain(M4.move(0, j * mh - 20, Z + 14), M4.rotZ(-Math.PI / 2))); }
    for (let i = x0; i < x1; i++) for (let j = y0; j < y1; j++) {
      const cx = (i + 0.5) * mw, cy = (j + 0.5) * mh, r = hash(i, j, 60);
      if (r < 0.52) {                                    // window bay
        far.set(light); for (const s of [-1, 1]) { far.box(cx + s * 108, cy, Z - 8, 7, mh / 2 - 8, 8, 3, 120).box(cx, cy + s * (mh / 2 - 15), Z - 8, 106, 6, 8, 3, 120).box(cx + s * 36, cy, Z - 12, 2.4, mh / 2 - 14, 3, 1, 120); }
      } else {
        far.set({ color: th.wall, rough: 0.6, metal: 0.25, kind: 1 }).box(cx, cy, Z - 16, mw / 2, mh / 2, 8, 2, 120);
        for (let k = 0; k < 7; k++) { const a = hash(i * 9 + k, j, 61), c = hash(i, j * 9 + k, 62), e = hash(i + k, j - k, 63); far.set({ color: k % 2 ? th.panel : th.wall, rough: 0.5, metal: 0.35 }).box(cx - 90 + a * 180, cy - 65 + c * 130, Z - 7 + e * 6, 8 + e * 26, 6 + a * 18, 6, 2, 120); if (e > 0.45) far.set({ color: e > 0.75 ? '#ff6a4a' : th.accent, glow: 2.2 }).box(cx - 90 + a * 180, cy - 65 + c * 130, Z + 1 + e * 6, 2.4, 1.3, 1.2, 0.5); }
      }
    }
  } else if (def.wall === 'city') {                                               // outdoors: a city in the haze
    const ground = -h * T - 700;
    for (let layer = 0; layer < 4; layer++) for (let i = -9; i < 24; i++) {
      const r = hash(i, layer, 70), s = hash(i, layer, 71), q = hash(i, layer, 72), x = -500 + i * 120 + (r - 0.5) * 60 + layer * 31, z = -330 - layer * 330 - q * 150, top = -h * T - 130 + layer * 95 + s * s * 620 - Math.abs(x - 500) * 0.06, hw = 26 + r * 30, hd = 24 + q * 22, tint = th.city || [28, 70, 104], c = `#${Math.round(tint[0] + q * 24).toString(16)}${Math.round(tint[1] + s * 26).toString(16)}${Math.round(tint[2] + r * 34).toString(16)}`;
      const tower = (x, y1, hw, hd) => far.set({ color: c, rough: 0.5, metal: 0.2, kind: 4 }).box(x, (ground + y1) / 2, z, hw, (y1 - ground) / 2, hd, 3, 400);
      tower(x, top, hw, hd); if (s > 0.3) tower(x + (q - 0.5) * hw, top + 46 + r * 50, hw * 0.55, hd * 0.6);
      if (s > 0.55) { const y = top + 46 + r * 50; far.set({ color: '#b8c8e0', rough: 0.4, metal: 0.4 }).lathe(x + (q - 0.5) * hw, y, z, [[2, 0], [0.8, 70]], 8); far.set({ color: '#ff4a5e', glow: 5 }).box(x + (q - 0.5) * hw, y + 71, z, 2.4, 2.4, 2.4, 1); }
    }
  }
  if (def.wall === 'studio') {                           // behind the set: a dark barn, painted flats, and lights on rails
    const L = -300, Rr = w * T + 300, mid = (L + Rr) / 2, half = (Rr - L) / 2; far.set({ color: '#231d2c', rough: 0.9 }).box(mid, -h * T / 2, -560, half + 500, h * T / 2 + 700, 6, 1, 200).set({ color: '#3a2f38', rough: 0.8 }).box(mid, -h * T - 60, -300, half + 500, 8, 300, 1, 200);
    const flats = ['#5f7fd0', '#c8506a', '#3f9a8a', '#d08a3a', '#7a5ab0']; for (let i = 0; i * 230 + L < Rr; i++) {
      const r = hash(i, 1, 95), q = hash(i, 2, 95), x = L + i * 230 + r * 60, hh = 120 + q * 110, y = -h * T - 50 + hh, z = -330 - r * 90; far.set({ color: flats[i % 5], rough: 0.8 }).box(x, y, z, 84, hh, 2, 0.6, 120).set({ color: '#e8dcb8', rough: 0.8 }).box(x, y + hh - 16, z + 2.6, 80, 3, 1, 0.4, 120);
      if (i % 2) { far.set({ color: '#ffe9b0', rough: 0.7 }); for (let k = 0; k < 6; k++) { const a = hash(i, k, 96), c = hash(k, i, 97); star(far, x - 66 + a * 132, y - hh * 0.3 + c * hh * 1.1, z + 3.4, 5 + a * 7); } } else { far.set({ color: '#f2e6cc', rough: 0.8 }).lathe(0, 0, 0, [[0, 0], [34, 0], [34, 0], [34, 2.4], [34, 2.4], [0, 2.4]], 36, M4.chain(M4.move(x, y + 20, z + 2), M4.rotX(Math.PI / 2))); }
      far.set({ color: '#a8804a', rough: 0.85 }).box(x + 96, y - 30, z - 10, 3, hh, 3, 0.6, 120);
    }
    for (let j = 0; j < 3; j++) { const y = 60 - j * 190, z = -250; far.set({ color: '#6a6f80', rough: 0.4, metal: 0.5 }); for (const k of [0, 14]) far.box(mid, y + k, z, half, 1.4, 1.4, 0.5, 120); for (let x = L; x < Rr; x += 16) far.box(x, y + 7, z, 0.8, 7, 0.8, 0.3);
      for (let x = L + 60 + j * 70; x < Rr; x += 210) { const m = M4.chain(M4.move(x, y - 12, z + 4), M4.rotX(-0.7), M4.rotZ(hash(x, j, 98) - 0.5)); far.set({ color: '#23252e', rough: 0.4, metal: 0.4 }).lathe(0, 0, 0, [[0, 12], [7, 12], [9, 8], [11, -10], [11, -10], [9.6, -10]].reverse(), 20, m); far.set({ color: '#fff0c8', glow: 5 }).lathe(0, 0, 0, [[0, -9], [9.4, -9]], 20, m); } }
  } else if (def.wall === 'desert') {                    // painted hills, two cacti and a radio telescope, all the same distance away
    const ground = -h * T - 40, W0 = -900, W1 = w * T + 900; far.set({ color: '#8a8478', rough: 0.95 }).box((W0 + W1) / 2, ground - 60, -800, (W1 - W0) / 2 + 900, 60, 900, 1, 300);
    for (let layer = 0; layer < 3; layer++) { const z = -1300 + layer * 320, c = ['#6e6e74', '#59595f', '#434348'][layer]; far.set({ color: c, rough: 0.95 }); const y = x => ground + 210 - layer * 60 + Math.sin(x * 0.004 + layer * 2) * 90 + Math.sin(x * 0.011 + layer * 5) * 44 + (hash(Math.round(x / 60), layer, 99) - 0.5) * 34; for (let x = W0 - 900; x < W1 + 900; x += 60) far.patch([[x, ground - 20, z], [x + 60, ground - 20, z], [x + 60, y(x + 60), z], [x, y(x), z]], Array(4).fill([0, 0.2, 1]), 200); }
    for (let i = 0; i * 260 + W0 < W1; i++) { const x = W0 + i * 260 + hash(i, 3, 99) * 150, s = 1.3 + hash(i, 4, 99), z = -260 - hash(i, 5, 99) * 160; far.set({ color: '#3d4a3d', rough: 0.9 }).tube(t => [x, ground + t * 70 * s, z], t => 7 * s * Math.sqrt(1.02 - t ** 6), 14, 12, undefined, [1, 0, 0]); for (const k of [-1, 1]) far.tube(t => [x + k * s * (t < 0.4 ? t * 45 : 18), ground + s * (28 + k * 6 + (t < 0.4 ? 0 : (t - 0.4) * 40)), z], t => 4.4 * s * Math.sqrt(1.02 - t ** 6), 14, 10, undefined, [0.1, 0.2, 1]); }
    const dish = M4.chain(M4.move(900, ground + 190, -520), M4.rotZ(-0.5), M4.rotX(0.7), M4.scale(1.6)); far.set({ color: '#c8c8ce', rough: 0.4, metal: 0.3 }).lathe(900, ground, -530, [[34, 0], [10, 170]], 20).lathe(0, 0, 0, [[0, 0], [20, 3], [40, 13], [58, 30], [58, 30], [56, 31], [39, 15], [0, 3]], 36, dish).lathe(0, 0, 0, [[1.6, 2], [1.6, 44], [4, 45], [0, 50]], 12, dish);
  }
  // Pneumatic tubes: glass, hoops and a pad to stand on.
  for (const [a0, b0, c0, d0] of def.tubes) {
    const path = World.tubePath({ x: a0 * T + 8, y: b0 * T }, { x: c0 * T + 8, y: d0 * T }), end = path[path.length - 1].d, R0 = 17, on = d => { const i = Math.max(1, path.findIndex(q => q.d >= d)), p = path[i - 1], q = path[i], k = (d - p.d) / (q.d - p.d || 1); return [p.x + (q.x - p.x) * k, -(p.y + (q.y - p.y) * k), Math.atan2(-(q.y - p.y), q.x - p.x)]; };
    for (const [cc, rr] of [[a0, b0], [c0, d0]]) b.set({ color: th.trim, rough: 0.3, metal: 0.5 }).lathe(cc * T + 8, -rr * T, 0, [[19, 0], [19, 0], [18, 1.2], [15, 1.2]], 32).set({ color: th.accent, glow: 2.4 }).lathe(cc * T + 8, -rr * T, 0, [[15, 0.5], [11, 0.6]], 32);
    const from = 38, n = Math.ceil((end - from) / 9); let last = null; for (let i = 0; i <= n; i++) { const [x, y, q] = on(from + (end - from) * i / n), nx = -Math.sin(q) * R0, ny = Math.cos(q) * R0, e = [[x + nx, y + ny], [x - nx, y - ny]]; if (last) for (const [z, k] of [[-15, 0.1], [15, 0.17]]) quad(glass, [[...last[1], z], [...e[1], z], [...e[0], z], [...last[0], z]], [...linear(th.accent).map(v => v * k), k * 0.8], 2); last = e; }
    for (let d = from, i = 0; d <= end + 0.1; d += (end - from) / Math.round((end - from) / 46), i++) { const [x, y, q] = on(Math.min(d, end - 0.1)); b.set({ color: th.pipe, rough: 0.3, metal: 0.3 }).lathe(0, 0, 0, [[R0, -2], [R0 + 2.2, -2], [R0 + 2.2, 2], [R0, 2]], 28, M4.chain(M4.move(x, y, 0), M4.rotZ(q - Math.PI / 2))); }
    b.set({ color: th.trim, rough: 0.3, metal: 0.4 }); b.tube(t => { const [x, y] = on(from + (end - from) * t); return [x, y, -R0 - 0.6]; }, 1, Math.ceil(end / 12), 8, undefined, [0, 0, 1]); for (const s of [-1, 1]) b.tube(t => { const [x, y, q] = on(from + (end - from) * t); return [x - Math.sin(q) * R0 * s, y + Math.cos(q) * R0 * s, 0]; }, 0.7, Math.ceil(end / 12), 8, undefined, [0, 0, 1]);
  }
  bake(b, lamps);

  const lifts = def.lifts.map(l => { const m = new MeshBuilder(); Fixtures.platform(m, th, def.theme, 0, l.len * T, 0, !def.saucers, def.saucers ? 'saucer' : 'hazard'); return R.mesh(m); });
  return { theme: th, env: envOf(th), still: [R.mesh(b)], far: [R.mesh(far)], glass: [R.spriteBuffer(glass)], atlas: R.texture(signs.cv), sky: R.sky(th), lamps, lifts, triangles: (b.idx.length + far.idx.length) / 3 };
}
const envOf = th => ({ sun: th.sun, sky: th.up, ground: th.down, fog: linear(th.fog), fogZ: th.fogZ });

// A five-pointed star cut from card.
function star(b, x, y, z, r) { const p = i => { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.42 : r; return b.vert([x + Math.cos(a) * k, y + Math.sin(a) * k, z], [0, 0, 1]); }, c = b.vert([x, y, z], [0, 0, 1]), v = Array.from({ length: 10 }, (_, i) => p(i)); v.forEach((q, i) => b.idx.push(c, q, v[(i + 1) % 10])); }
// Lamp light is worked out once for every corner of the fixed scenery.
function bake(b, lamps) {
  const n = b.pos.length / 3, out = b.baked = new Uint8Array(n * 4), G = 128, grid = new Map();
  for (const l of lamps) for (let x = Math.floor((l.x - l.r) / G); x <= Math.floor((l.x + l.r) / G); x++) for (let y = Math.floor((l.y - l.r) / G); y <= Math.floor((l.y + l.r) / G); y++) { const k = x + ',' + y; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(l); }
  for (let i = 0; i < n; i++) {
    const x = b.pos[i * 3], y = b.pos[i * 3 + 1], z = b.pos[i * 3 + 2], c = [0, 0, 0];
    for (const l of grid.get(Math.floor(x / G) + ',' + Math.floor(y / G)) || []) {
      const dx = l.x - x, dy = l.y - y, dz = l.z - z, d = Math.hypot(dx, dy, dz) || 1; if (d > l.r) continue;
      const nl = (dx * b.nor[i * 3] + dy * b.nor[i * 3 + 1] + dz * b.nor[i * 3 + 2]) / d, k = Math.max(0, nl * 0.85 + 0.15) * (1 - d / l.r) ** 2 * 1.6;
      for (let q = 0; q < 3; q++) c[q] += l.c[q] * k;
    }
    for (let q = 0; q < 3; q++) out[i * 4 + q] = Math.min(255, c[q] / 3 * 255);
  }
}
// Two triangles for the sprite buffers. Corners go round from bottom left.
function quad(out, p, c, kind, [u0, v0, u1, v1] = [0, 0, 1, 1]) {
  const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  for (const i of [0, 1, 2, 0, 2, 3]) out.push(p[i][0], p[i][1], p[i][2], uv[i][0], uv[i][1], c[0], c[1], c[2], c[3], kind);
}
return { build, quad, THEMES, envOf };
})();
