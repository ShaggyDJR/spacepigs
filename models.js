// Shapes. Smooth bodies are described as distance formulas and turned into meshes at start-up;
// hard-edged things are built from bevelled boxes, turned profiles and tubes.
class MeshBuilder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.mat = []; this.bone = []; this.idx = []; this.on = [0, 0, 0, 0]; this.set({}); }
  hold(i) { this.on = [i, i, 0, 0]; return this; }           // boxes, turned shapes and tubes follow this bone
  copy() { const b = new MeshBuilder(); for (const k of ['pos', 'nor', 'col', 'mat', 'bone', 'idx']) b[k] = this[k].slice(); return b; }
  // Surface for whatever is added next. kind selects a pattern in the shader; pal a colour slot.
  set({ color = '#ffffff', glow = 0, rough = 0.5, metal = 0, kind = 0, pal = 0 }) {
    this.c = [...rgbOf(color).map(v => v * 255), Math.min(255, glow / 8 * 255)]; this.m = [rough * 255, metal * 255, kind, pal]; return this;
  }
  vert(p, n, bone = this.on, c = this.c) { this.pos.push(...p); this.nor.push(...n); this.col.push(...c); this.mat.push(...this.m); this.bone.push(...bone); return this.pos.length / 3 - 1; }
  // A bilinear patch cut finely enough for baked light. Corners go round; each has a normal.
  patch(p, n, seg = 20) {
    const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), nu = Math.min(200, Math.max(1, Math.ceil(len(p[0], p[1]) / seg))), nv = Math.min(200, Math.max(1, Math.ceil(len(p[1], p[2]) / seg))), at = (q, u, v) => [0, 1, 2].map(k => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v);
    const base = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.vert(at(p, i / nu, j / nv), at(n, i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; this.idx.push(a, a + 1, b + 1, a, b + 1, b); }
    return this;
  }
  // Box with rounded-looking edges: centre, half sizes, bevel.
  box(x, y, z, hx, hy, hz, b = 1, seg = 20) {
    b = Math.min(b, hx, hy, hz);
    const h = [hx, hy, hz], c = [x, y, z], P = (s, axis) => [0, 1, 2].map(k => c[k] + s[k] * (k === axis ? h[k] : h[k] - b)), N = axis => s => [0, 1, 2].map(k => k === axis ? s[k] : 0);
    for (let a = 0; a < 3; a++) {
      const u = (a + 1) % 3, v = (a + 2) % 3;
      for (const s of [-1, 1]) {
        const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const t = []; t[a] = s; t[u] = i; t[v] = j; return t; });
        this.patch(q.map(t => P(t, a)), q.map(N(a)), seg);
        for (const s2 of [-1, 1]) {                      // edge between faces a and u
          const e0 = [], e1 = []; e0[a] = e1[a] = s; e0[u] = e1[u] = s2; e0[v] = -1; e1[v] = 1;
          this.patch([P(e0, a), P(e1, a), P(e1, u), P(e0, u)], [N(a)(e0), N(a)(e1), N(u)(e1), N(u)(e0)], seg);
        }
      }
    }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const s = [i, j, k], n = [0, 1, 2].map(a => this.vert(P(s, a), N(a)(s))); this.idx.push(...n); }
    return this;
  }
  // Turned on a lathe around y: [radius, height] pairs. A repeated point makes a hard edge.
  lathe(x, y, z, prof, sides = 24, m = null, bone) {
    const put = (p, n) => m ? this.vert(M4.apply(m, ...p), M4.apply([...m.slice(0, 12), 0, 0, 0, 1], ...n), bone) : this.vert([x + p[0], y + p[1], z + p[2]], n, bone);
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], d = Math.hypot(r1 - r0, y1 - y0);
      if (d < 1e-4) continue;
      const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }, own = dir(prof[i], prof[i + 1]);
      const join = j => { const o = prof[j - 1] && prof[j + 1] ? [dir(prof[j - 1], prof[j]), dir(prof[j], prof[j + 1])] : [own, own], s = [o[0][0] + o[1][0], o[0][1] + o[1][1]], l = Math.hypot(...s); return l < 1.75 ? own : [s[0] / l, s[1] / l]; };
      const n0 = join(i), n1 = join(i + 1), steps = Math.max(1, Math.ceil(d / 30)), base = this.pos.length / 3;
      for (let j = 0; j <= steps; j++) for (let k = 0; k <= sides; k++) {
        const t = j / steps, a = k / sides * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), r = r0 + (r1 - r0) * t, nr = n0[0] + (n1[0] - n0[0]) * t, ny = n0[1] + (n1[1] - n0[1]) * t;
        put([r * c, y0 + (y1 - y0) * t, r * s], [nr * c, ny, nr * s]);
      }
      for (let j = 0; j < steps; j++) for (let k = 0; k < sides; k++) { const a = base + j * (sides + 1) + k, b = a + sides + 1; this.idx.push(a, b, b + 1, a, b + 1, a + 1); }
    }
    return this;
  }
  tube(path, r, n, sides = 10, bone, up = [0, 0, 1]) {
    const base = this.pos.length / 3, sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = path(t), d = unit(sub(path(t + 0.002), path(t - 0.002))), u = unit(cross(d, up)), v = cross(d, u), R = typeof r === 'function' ? r(t) : r;
      for (let k = 0; k <= sides; k++) { const a = k / sides * 2 * Math.PI, q = u.map((w, j) => w * Math.cos(a) + v[j] * Math.sin(a)); this.vert(p.map((w, j) => w + q[j] * R), q, bone); }
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) { const a = base + i * (sides + 1) + k, b = a + sides + 1; this.idx.push(a, b, b + 1, a, b + 1, a + 1); }
    return this;
  }
  // Surface nets: a smooth mesh of the surface where f is zero.
  shape(f, lo, hi, step, { bones = () => this.on, color } = {}) {
    const n = lo.map((v, i) => Math.ceil((hi[i] - v) / step) + 1), [nx, ny, nz] = n, val = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1);
    for (let k = 0, o = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) val[o] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
    const off = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], e = step * 0.35;
    const grad = (x, y, z) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1; return [g.map(v => v / l), l / (2 * e)]; };
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = i + nx * (j + ny * k); let neg = 0;
      for (const d of off) if (val[o + d] < 0) neg++;
      if (neg === 0 || neg === 8) continue;
      let p = [0, 0, 0], c = 0;
      for (const [a, b] of edges) { const va = val[o + off[a]], vb = val[o + off[b]]; if (va < 0 === vb < 0) continue; const t = va / (va - vb); for (let q = 0; q < 3; q++) p[q] += (a >> q & 1) * (1 - t) + (b >> q & 1) * t; c++; }
      p = [lo[0] + (i + p[0] / c) * step, lo[1] + (j + p[1] / c) * step, lo[2] + (k + p[2] / c) * step];
      let g = grad(...p); const d = Math.max(-step / 2, Math.min(step / 2, f(...p) / Math.max(0.3, g[1]))); p = p.map((v, q) => v - g[0][q] * d); g = grad(...p);
      id[o] = this.vert(p, g[0], bones(...p), color ? [...rgbOf(color(...p)).map(v => v * 255), this.c[3]] : this.c);
    }
    const quad = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) this.idx.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const o = i + nx * (j + ny * k), s = val[o] < 0, y = nx, z = nx * ny;
      if (s !== val[o + 1] < 0) quad(id[o], id[o - y], id[o - y - z], id[o - z]);
      if (s !== val[o + y] < 0) quad(id[o], id[o - 1], id[o - 1 - z], id[o - z]);
      if (s !== val[o + z] < 0) quad(id[o], id[o - 1], id[o - 1 - y], id[o - y]);
    }
    return this;
  }
}

const Models = (() => {
'use strict';
const { hypot, abs, max, min, sqrt, sin, cos, PI } = Math;
// ---- Distance formulas -------------------------------------------------------------------
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ball = (cx, cy, cz, rx, ry = rx, rz = rx) => (x, y, z) => { x -= cx; y -= cy; z -= cz; const a = hypot(x / rx, y / ry, z / rz), b = hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return b < 1e-6 ? -min(rx, ry, rz) : a * (a - 1) / b; };
const rod = (a, b, r0, r1 = r0) => { const d = b.map((v, i) => v - a[i]), dd = d.reduce((s, v) => s + v * v, 0); return (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const t = max(0, min(1, (x * d[0] + y * d[1] + z * d[2]) / dd)); return hypot(x - d[0] * t, y - d[1] * t, z - d[2] * t) - r0 - (r1 - r0) * t; }; };
const ring = (cx, cy, cz, R, r, sz = 1) => (x, y, z) => hypot(hypot(x - cx, (z - cz) / sz) - R, y - cy) - r;
const join = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };

// ---- The pig -------------------------------------------------------------------------------
// Faces +x, feet at 0, about 33 tall. Colour slots: 1 skin, 2 sweater, 3 trousers, 4 boots,
// 5 collar and cuffs, 6 visor lens, 7 visor frame, 8 jet pack.
const BONE = { root: 0, chest: 1, head: 2, armL: 3, armR: 4, foreL: 5, foreR: 6, legL: 7, legR: 8, shinL: 9, shinR: 10, footL: 11, footR: 12, earL: 13, earR: 14, tail: 15 };
const HIP = [0, 9.4, 2.9], KNEE = [0.35, 5.9, 3], ANKLE = [0, 2.8, 3], SHOULDER = [0, 17, 5.3], ELBOW = [-0.2, 12.7, 6.9], WRIST = [0.2, 8.7, 7.1];
function buildPig({ pack, visor = true, gloves = false } = {}) {
  const b = new MeshBuilder(), H = 0.42, solid = i => () => [i, i, 0, 0];
  const bend = (i, j, at, w) => (x, y) => { const t = max(0, min(1, (at + w - y) / (2 * w))); return [i, j, t * t * (3 - 2 * t) * 255, 0]; };
  // Head: skull, cheeks and snout in one piece, with nostrils pressed in. The smile lies on its surface.
  const skull = ball(0.4, 23.9, 0, 6.5, 5.9, 6.2), jaw = ball(2.3, 21.6, 0, 5.6, 3.6, 5.4), snoutC = (x, y, z) => { const q = hypot((y - 22.3) / 0.92, z) - 2.5, p = abs(x - 6.6) - 3; return min(max(q, p), 0) + hypot(max(q, 0), max(p, 0)) - 0.75; };
  const head = (x, y, z) => {
    let d = smin(smin(skull(x, y, z), jaw(x, y, z), 2.4), snoutC(x, y, z), 1.6);
    if (x > 8) d = smax(d, -(hypot((y - 22.5) / 1.35, (abs(z) - 1.15) / 0.8, (x - 10.6) / 1.4) - 0.72), 0.35);
    return d;
  };
  b.set({ pal: 1, kind: 6, rough: 0.42 }).shape(head, [-7, 16.5, -7], [11.4, 31, 7], H, { bones: solid(BONE.head) });
  const smile = t => {
    const u = t * 2 - 1, a = u * 1.25, y = 19.35 + 1.5 * u * u; let lo = 0, hi = 12;
    for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (head(2 + m * cos(a), y, m * sin(a)) < 0) lo = m; else hi = m; }
    return [2 + lo * cos(a), y, lo * sin(a)];
  };
  b.set({ color: '#9c3f55', rough: 0.5 }).tube(smile, t => 0.3 * Math.min(1, 6 * t + 0.2, 6 * (1 - t) + 0.2), 36, 8, [BONE.head, BONE.head, 0, 0], [0, 1, 0]);
  b.set({ pal: 1, kind: 6, rough: 0.42 });
  for (const [s, i] of [[1, BONE.earL], [-1, BONE.earR]]) {
    const ear = (x, y, z) => {                           // a leaf, cupped forwards, tip flopping over
      const v = y - 27.4; x += 0.6 - v * v * 0.075; z = z * s - 3.5 - v * 0.24;
      const w = 2.5 * sqrt(max(0.02, 1 - ((v - 1.4) / 4) ** 2));
      return smax(hypot(x / 1.0, z / w, (v - 1.6) / 4.1) < 0.01 ? -0.5 : (hypot(x / 0.95, z / w, (v - 1.6) / 4.1) - 1) * 0.75, -(hypot((x - 1.25) / 1.0, z / (w * 0.72), (v - 1.9) / 3.1) - 1) * 0.75, 0.3);
    };
    b.shape(ear, [-3.6, 24.5, s > 0 ? 0 : -8.4], [5, 34.5, s > 0 ? 8.4 : 0], 0.36, { bones: (x, y) => [BONE.head, i, max(0, min(1, (y - 26.4) / 2.4)) * 255, 0] });
  }
  // Visor: a band right round the head, a frame and a wrap-around lens.
  const face = ball(0.7, 24.6, 0, 6.5, 6.2, 6.2);
  if (visor) b.set({ pal: 7, rough: 0.35, metal: 0.3 }).shape((x, y, z) => smin(smax(abs(face(x, y, z) - 0.25) - 0.42, abs(y - 25.4) - 0.85, 0.4), smax(smax(abs(face(x, y, z) - 0.7) - 0.65, abs(y - 25.3 + abs(z) * 0.06) - 2.25, 0.7), 1.6 - x, 0.6), 0.4), [-7.6, 21.8, -8], [9.4, 29, 8], 0.38, { bones: solid(BONE.head) });
  if (visor) b.set({ pal: 6, kind: 5, rough: 0.08 }).shape((x, y, z) => smax(smax(abs(face(x, y, z) - 1.1) - 0.6, abs(y - 25.3 + abs(z) * 0.06) - 1.6, 0.6), 2.5 - x, 0.6), [1.5, 22.6, -8], [9.8, 28, 8], 0.34, { bones: solid(BONE.head) });
  // Body.
  const torso = join(2.6, ball(0.2, 13.9, 0, 6.5, 5.2, 6.1), ball(0.1, 17, 0, 4.9, 3.8, 5.3)), hem = ring(0, 10.6, 0, 5.3, 0.95);
  b.set({ pal: 2, kind: 8, rough: 0.85 }).shape((x, y, z) => smin(smax(torso(x, y, z), 10.2 - y, 0.8), hem(x, y, z), 0.6), [-8, 8.6, -8], [8, 21.5, 8], H, { bones: (x, y) => [0, BONE.chest, max(0, min(1, (y - 9.5) / 4)) * 255, 0] });
  b.set({ pal: 5, kind: 8, rough: 0.85 }).shape((x, y, z) => { const a = Math.atan2(z, x); return hypot(hypot(x - 0.2, z) - 4.7, (y - 18.3 + 0.12 * x) * 0.95) - 1.5 - 0.12 * sin(a * 9 + y * 1.4); }, [-7, 15.4, -7], [7.4, 21, 7], 0.4, { bones: solid(BONE.chest) });
  b.set({ pal: 3, rough: 0.8, kind: 8 }).shape(join(1.5, ball(0, 9.9, 0, 5.5, 3.1, 5.2)), [-6.4, 6, -6.4], [6.4, 13.4, 6.4], H, { bones: solid(BONE.root) });
  for (const s of [1, -1]) {
    const k = s > 0 ? 0 : 1, m = p => [p[0], p[1], p[2] * s], z0 = s > 0 ? 0 : -11, z1 = s > 0 ? 11 : 0;
    const arm = bend(BONE.armL + k, BONE.foreL + k, ELBOW[1], 1.6), leg = bend(BONE.legL + k, BONE.shinL + k, KNEE[1], 1.3);
    b.set({ pal: 2, kind: 8, rough: 0.85 }).shape(join(1, rod(m(SHOULDER), m(ELBOW), 2.35, 1.9), rod(m(ELBOW), m([0.1, 9.6, 7.05]), 1.9, 1.65)), [-3.4, 7, z0], [3.4, 20.4, z1], H, { bones: arm });
    b.set({ pal: 5, kind: 8, rough: 0.85 }).shape(ring(0.15, 9.1, 7.1 * s, 1.35, 0.62), [-2.4, 8, 7.1 * s - 2.4], [2.6, 10.2, 7.1 * s + 2.4], 0.34, { bones: solid(BONE.foreL + k) });
    b.set({ pal: gloves ? 5 : 1, kind: 6, rough: 0.45 }).shape(join(0.7, ball(0.3, 7.2, 7.2 * s, 1.65, 1.8, 1.25), rod([1, 7.6, 6.7 * s], [2.3, 6.5, 6.4 * s], 0.68), rod([-0.5, 6.4, 7.2 * s], [-0.3, 5, 7.1 * s], 0.72), rod([0.55, 6.3, 7.2 * s], [0.75, 4.8, 7 * s], 0.76), rod([1.4, 6.6, 7.1 * s], [1.6, 5.3, 6.9 * s], 0.68)), [-2, 3.6, 7.1 * s - 2.4], [3.6, 9.6, 7.1 * s + 2.4], 0.27, { bones: solid(BONE.foreL + k) });
    b.set({ pal: 3, rough: 0.8, kind: 8 }).shape(join(1, rod(m(HIP), m(KNEE), 2.75, 2.2), rod(m(KNEE), m(ANKLE), 2.2, 1.95)), [-3.6, 0, s > 0 ? -0.6 : -7], [3.8, 13, s > 0 ? 7 : 0.6], H, { bones: leg });
    const boot = join(1.1, ball(1.5, 1.5, 3 * s, 3.5, 1.95, 2.2), rod(m([0, 2, 3]), m([0, 3.7, 3]), 2.15)), cuff = ring(0, 3.9, 3 * s, 1.85, 0.62);
    b.set({ pal: 4, rough: 0.4 }).shape((x, y, z) => smin(smax(boot(x, y, z), 0.75 - y, 0.3), cuff(x, y, z), 0.3), [-3, 0.2, 3 * s - 3], [5.8, 5.2, 3 * s + 3], 0.36, { bones: solid(BONE.footL + k) });
    b.set({ color: '#2a2838', rough: 0.7 }).shape((x, y, z) => smax(boot(x, y + 0.2, z) - 0.28, abs(y - 0.5) - 0.42, 0.25), [-3.2, -0.3, 3 * s - 3.2], [6, 1.4, 3 * s + 3.2], 0.32, { bones: solid(BONE.footL + k) });
  }
  b.set({ pal: 1, kind: 6, rough: 0.45 }).tube(t => [-5.6 - 2.6 * t, 11 + 1.3 * sin(t * 11) * min(1, t * 3) + t, 1.3 * cos(t * 11) * min(1, t * 3)], t => 0.62 * (1.1 - t * 0.7), 40, 8, [BONE.root, BONE.root, 0, 0], [1, 0, 0]);
  if (pack) {
    const tanks = join(0.5, rod([-7, 13, 2.2], [-6.6, 17.4, 2.2], 1.95), rod([-7, 13, -2.2], [-6.6, 17.4, -2.2], 1.95)), on = [BONE.chest, BONE.chest, 0, 0];
    b.set({ pal: 8, rough: 0.25, metal: 0.35 }).shape(tanks, [-9.4, 10.4, -4.6], [-4, 20, 4.6], 0.4, { bones: () => on });
    for (const z of [2.2, -2.2]) { b.set({ color: '#4a5068', rough: 0.3, metal: 0.8 }).lathe(-7.1, 0, z, [[0.7, 11.6], [1, 11.2], [1.7, 9.6], [1.4, 9.6], [0.6, 11]], 16, null, on); b.set({ color: '#ffb52e', glow: 0.25, rough: 0.4 }).lathe(-6.8, 0, z, [[1.99, 14.6], [2.06, 14.7], [2.06, 15.5], [1.99, 15.6]], 18, null, on); }
  }
  return b;
}
const pal = (skin, sweater, trousers, boots, collar, lens, frame, pack) => [skin, sweater, trousers, boots, collar, lens, frame, pack].flatMap(c => [...linear(c), 0]);

// ---- Poses -----------------------------------------------------------------------------------
// Angles in radians; positive swings a limb forwards. Legs and arms: L is one side, R the other.
const REST = { y: 0, pitch: 0, lean: 0, twist: 0, nod: 0, look: 0, shL: 0.1, shR: 0.1, outL: 0.05, outR: 0.05, elL: 0.35, elR: 0.35, thL: 0, thR: 0, knL: 0, knR: 0, ftL: 0, ftR: 0, ear: 0 };
function stride(phase, { swing, kick, arm, elbow, lean, bob }) {
  const s = sin(phase), c = cos(phase), knee = k => -(0.18 + kick * max(0, k) ** 1.2);
  return { ...REST, y: bob * abs(c) , lean: -lean, twist: s * 0.16 * swing, nod: lean * 0.75, look: -s * 0.1 * swing,
    thL: 0.12 + swing * s, thR: 0.12 - swing * s, knL: knee(c), knR: knee(-c), ftL: 0.25 * s, ftR: -0.25 * s,
    shL: 0.12 - arm * s, shR: 0.12 + arm * s, elL: elbow - 0.3 * s, elR: elbow + 0.3 * s, outL: 0.1, outR: 0.1, ear: -0.25 * lean / 0.2 + 0.12 * abs(c) };
}
const POSES = {
  idle: t => ({ ...REST, y: 0, lean: 0.02 + sin(t * 2.4) * 0.015, nod: sin(t * 2.4 + 0.6) * 0.03, look: sin(t * 0.7) * 0.25, shL: 0.12 + sin(t * 2.4) * 0.03, shR: 0.12 + sin(t * 2.4) * 0.03, outL: 0.1 + sin(t * 2.4) * 0.02, outR: 0.1 + sin(t * 2.4) * 0.02, elL: 0.55, elR: 0.55 }),
  walk: d => stride(d / 40 * 2 * PI, { swing: 0.55, kick: 0.6, arm: 0.42, elbow: 0.6, lean: 0.04, bob: 0.7 }),
  run: d => stride(d / 74 * 2 * PI, { swing: 0.98, kick: 1.35, arm: 0.95, elbow: 1.45, lean: 0.26, bob: 2.4 }),
  // In the air the arms fly back.
  rise: t => ({ ...REST, lean: -0.22, nod: 0.3, shL: -1.35, shR: -1.5, outL: 0.45, outR: 0.4, elL: 0.25, elR: 0.2, thL: 1.05, thR: -0.35, knL: -1.25, knR: -0.75, ftL: -0.2, ftR: -0.5, ear: -0.5 }),
  fall: t => ({ ...REST, lean: -0.1, nod: 0.02, shL: -2.05 + sin(t * 17) * 0.13, shR: -1.95 - sin(t * 17) * 0.13, outL: 0.55, outR: 0.5, elL: 0.15, elR: 0.2, thL: 0.55, thR: -0.15, knL: -0.75, knR: -0.55, ftL: 0.15, ftR: -0.25, ear: 0.7 }),
  skid: () => ({ ...REST, y: -0.9, lean: 0.36, nod: -0.2, shL: 1.15, shR: 0.7, outL: 0.35, outR: 0.4, elL: 0.6, elR: 0.7, thL: 0.75, thR: 0.35, knL: -0.3, knR: -0.75, ftL: 0.2, ftR: 0.2, ear: 0.5 }),
  hurt: t => ({ ...REST, pitch: 0.5, lean: 0.25, nod: 0.3, shL: 1.5, shR: -1.6, outL: 0.6, outR: 0.6, elL: 0.3, elR: 0.3, thL: 1, thR: 0.5, knL: -0.6, knR: -1.1, ftL: 0, ftR: 0, ear: 0.6 }),
  ride: t => ({ ...REST, lean: 0.05, nod: sin(t * 3) * 0.06, shL: 3 + sin(t * 9) * 0.3, outL: 0.55, elL: 0.2, shR: 0.7, elR: 0.7, look: 0.2, ear: -0.3 }),
};
function blend(from, to, k) { if (!from) return { ...to }; for (const i in to) from[i] += (to[i] - from[i]) * k; return from; }
function bones(place, p) {
  const about = (c, ...m) => M4.chain(M4.move(...c), ...m, M4.move(-c[0], -c[1], -c[2])), { rotX, rotY, rotZ } = M4, at = (v, s) => [v[0], v[1], v[2] * s], o = [];
  const root = M4.chain(place, M4.move(0, p.y, 0), about([0, 9.5, 0], rotZ(p.pitch))), chest = M4.mul(root, about([0, 10.5, 0], rotY(p.twist), rotZ(p.lean)));
  const head = M4.mul(chest, about([0.3, 19.2, 0], rotY(p.look - p.twist), rotZ(p.nod)));
  o[0] = o[15] = root; o[1] = chest; o[2] = head;
  for (const [k, s, S] of [[0, 1, 'L'], [1, -1, 'R']]) {
    o[3 + k] = M4.mul(chest, about(at(SHOULDER, s), rotX(-s * p['out' + S]), rotZ(p['sh' + S]))); o[5 + k] = M4.mul(o[3 + k], about(at(ELBOW, s), rotZ(p['el' + S])));
    o[7 + k] = M4.mul(root, about(at(HIP, s), rotZ(p['th' + S]))); o[9 + k] = M4.mul(o[7 + k], about(at(KNEE, s), rotZ(p['kn' + S]))); o[11 + k] = M4.mul(o[9 + k], about(at(ANKLE, s), rotZ(p['ft' + S])));
    o[13 + k] = M4.mul(head, about([-0.4, 27.4, 3.6 * s], rotZ(p.ear)));
  }
  return o;
}
// The spin about y that faces a pig right (1) or left (-1), turned a little towards us.
const facing = (dir, open = 0.5) => dir > 0 ? -open : -(PI - open);

// ---- Props -------------------------------------------------------------------------------------
function props() {
  const o = {}, add = (name, f) => { const b = new MeshBuilder(); f(b); o[name] = b; };
  add('truffle', b => { const lump = (x, y, z) => (hypot(x, y, z) - 3.6 - 0.2 * sin(x * 2.1 + 1) * sin(y * 2.3) * sin(z * 2.2 + 2)); b.set({ color: '#ffb327', glow: 0.35, rough: 0.28, metal: 0.55 }).shape((x, y, z) => lump(x, y, z) , [-4.4, -4.4, -4.4], [4.4, 4.4, 4.4], 0.32, { color: (x, y, z) => sin(x * 3.1) * sin(y * 2.7 + 1) * sin(z * 3.3) > 0.5 ? '#c8741c' : '#ffb327' }); });
  const star = (R, r, d) => (x, y, z) => { const a = Math.atan2(x, y), q = PI / 5, l = hypot(x, y); let t = abs(((a % (2 * q)) + 3 * q) % (2 * q) - q); const px = l * cos(t), py = l * sin(t), tx = R, bx = r * cos(q), by = r * sin(q); const ex = bx - tx, ey = by, nx = ey, ny = -ex, n = hypot(nx, ny); return smax(((px - tx) * nx + py * ny) / n + 0.0, abs(z) - d * max(0.12, 1 - l / R * 0.85), 0.8) - 0.5; };
  add('star', b => {                                      // the vindaloo: a silver bowl of something dangerous
    b.set({ color: '#dfe6f5', rough: 0.15, metal: 0.65 }).lathe(0, 0, 0, [[0, -5.6], [3.6, -5.6], [3.6, -5.6], [3.4, -4.8], [6.4, -3.4], [8.4, -0.4], [8.9, 1.6], [8.9, 1.6], [8.2, 1.7], [7.6, 0]], 36);
    b.set({ color: '#ff4a10', glow: 1.1, rough: 0.15 }).shape((x, y, z) => smax(hypot(x / 7.9, (y - 0.4) / (1.8 + 0.5 * sin(x * 1.7) * sin(z * 1.9 + 1)), z / 7.9) - 1, 0.2 - y, 0.3) * 1.6, [-8.6, -0.4, -8.6], [8.6, 3.6, 8.6], 0.5, { color: (x, y, z) => sin(x * 2.3 + 1) * sin(z * 2.1) > 0.45 ? '#ffb040' : '#ff4a10' });
    b.set({ color: '#2fa83a', rough: 0.4 }).tube(t => [-1 + t * 6, 2.6 + sin(t * 3) * 1.1, 1 - t * 3], t => 0.95 * (1.05 - t), 18, 10);
  });
  // Transporter: a pad with six lenses, a matching emitter overhead and an arch to hold it up.
  add('goal', b => {
    b.set({ color: '#8b98b8', rough: 0.3, metal: 0.5 }).lathe(0, 0, 0, [[0, 0], [20, 0], [20, 0], [19, 1], [17.5, 1.2], [0, 1.2]], 40); b.set({ color: '#7be7ff', glow: 2 }).lathe(0, 0, 0, [[18.4, 1.15], [18, 1.5], [17.4, 1.3]], 40);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + 0.5; b.set({ color: '#dff6ff', glow: 1.3 }).lathe(cos(a) * 11.5, 1.1, sin(a) * 11.5, [[4.2, 0], [3.8, 0.4], [0, 0.5]], 20); }
    b.set({ color: '#8b98b8', rough: 0.3, metal: 0.5 }).lathe(0, 56, 0, [[0, 0], [15, 0], [17.5, 1.5], [17.5, 4], [13, 6], [0, 6.5]], 40); b.set({ color: '#ffd9a0', glow: 2.4 }).lathe(0, 55.8, 0, [[0, 0], [12, 0], [12.4, 0.4]], 32);
    for (const s of [-1, 1]) { b.set({ color: '#c9d4ea', rough: 0.3, metal: 0.4 }).box(s * 20, 31, -13, 2.6, 31, 3.4, 1.3); b.set({ color: '#ff5fa8', glow: 1.6 }).box(s * 20, 31, -9.4, 0.7, 26, 0.5, 0.3); }
    b.set({ color: '#c9d4ea', rough: 0.3, metal: 0.4 }).box(0, 61, -13, 22, 2.6, 3.4, 1.3);
  });
  add('springBase', b => b.set({ color: '#7d8bb0', rough: 0.35, metal: 0.5 }).lathe(0, 0, 0, [[0, 0], [9, 0], [9, 0], [9, 1.3], [8, 2.2], [0, 2.2]], 28));
  add('coil', b => b.set({ color: '#e7edf9', rough: 0.2, metal: 0.6 }).tube(t => [cos(t * 25) * 5, t, sin(t * 25) * 5], 0.7, 110, 8, undefined, [0, 1, 0]));   // height 1: stretched to fit
  add('springTop', b => { b.set({ color: '#12b8dc', rough: 0.25 }).lathe(0, 0, 0, [[0, -1.6], [7.4, -1.6], [8.6, -0.8], [8.6, 0.5], [7.6, 1.3], [0, 1.3]], 28); b.set({ color: '#7df6ff', glow: 1.6 }).lathe(0, 0, 0, [[8.55, -0.45], [8.95, -0.3], [8.95, 0], [8.55, 0.15]], 28); });
  // A giant laser sword, hilt planted in the floor.
  add('zap', b => { b.set({ color: '#c3cbe0', rough: 0.2, metal: 0.7 }).lathe(0, 0, 0, [[0, 0], [7, 0], [7, 0], [6, 1.4], [3, 2.2], [3, 2.2], [3, 9], [3.7, 9.6], [3.7, 11], [2.6, 12.4], [2.6, 12.4], [0, 12.2]], 28); b.set({ color: '#23253a', rough: 0.6 }); for (let i = 0; i < 4; i++) b.lathe(0, 3 + i * 1.4, 0, [[3, 0], [3.5, 0.2], [3.5, 0.7], [3, 0.9]], 24); b.set({ pal: 1, rough: 0.2 }).lathe(0, 0, 0, [[2.5, 12.3], [2, 12.9], [0, 13]], 20).box(3.2, 10.2, 0, 0.7, 0.5, 0.8, 0.2); });
  // Escape rocket, snout first, with a seat in the middle.
  add('ship', b => {
    const lay = M4.rotZ(-PI / 2);
    const hull = (x, y, z) => { const t = (x + 4) / 46, body = (hypot(x / 44, y / 13, z / 14) - 1) * 11.5; return smax(smin(body, rodX(x, y, z), 6), -(hypot((x + 2) / 15, (y - 15) / 11, z / 9.5) - 1) * 8, 2.4); }, rodX = (x, y, z) => { const q = hypot(y, z) - 5.2, p = abs(x - 42) - 5; return min(max(q, p), 0) + hypot(max(q, 0), max(p, 0)) - 1.6; };
    b.set({ color: '#e9eef8', rough: 0.22, metal: 0.15, kind: 9 }).shape((x, y, z) => { let d = hull(x, y, z); if (x > 44) d = smax(d, -(hypot((x - 48.6) / 2.4, y / 1.8, (abs(z) - 2.5) / 1.2) - 1) * 1.2, 0.4); return d; }, [-48, -16, -18], [50, 18, 18], 0.95);
    for (const s of [1, -1]) b.set({ color: '#e0357c', rough: 0.3 }).shape((x, y, z) => { const v = y * s - 6; return smax(smax(abs(z) - 1.1, -(x + 47 + v * 0.55), 0.8), smax(x + 22 + v * 1.05, max(v - 18, -v), 0.8), 0.8); }, [-62, s > 0 ? 4 : -26, -3], [-18, s > 0 ? 26 : -4, 3], 0.8);
    b.set({ color: '#e0357c', rough: 0.3 }).shape((x, y, z) => { const v = z - 8; return smax(smax(abs(y) - 1.1, -(x + 47 + v * 0.55), 0.8), smax(x + 22 + v * 1.05, max(v - 15, -v), 0.8), 0.8); }, [-62, -3, 6], [-18, 3, 25], 0.8);
    b.set({ color: '#4a5068', rough: 0.3, metal: 0.8 }).lathe(0, 0, 0, [[5, -40], [6, -43], [9.5, -51], [8.4, -51], [4, -42]], 28, lay);
    b.set({ color: '#9fb0d0', rough: 0.25, metal: 0.6 }).tube(t => [-2 + cos(t * 2 * PI) * 14.4, 7.8 + 1.6 * cos(t * 4 * PI) * 0.35, sin(t * 2 * PI) * 9.6], 1.2, 60, 10, undefined, [0, 1, 0]);
    for (const x of [-26, 18, 28]) for (const s of [1]) { b.set({ color: '#4a5068', rough: 0.3, metal: 0.7 }).lathe(0, 0, 0, [[2.3, 0], [3.2, 0.4], [3.2, 1.2], [2.3, 1.4]], 20, M4.chain(M4.move(x, 2.5, 13.7 * sqrt(max(0, 1 - (x / 44) ** 2)) - 0.6), M4.rotX(PI / 2))); b.set({ color: '#5fe8ff', glow: 0.8, rough: 0.1 }).lathe(0, 0, 0, [[2.4, 0.6], [1.4, 1.2], [0, 1.4]], 20, M4.chain(M4.move(x, 2.5, 13.7 * sqrt(max(0, 1 - (x / 44) ** 2)) - 0.6), M4.rotX(PI / 2))); }
  });
  return o;
}
// The title: lettering inflated into 3D. Each letter keeps its rounded shape from a distance map.
function lettering(s) {
  const W = 1200, H = 210, cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = cv.getContext('2d', { willReadFrequently: true });
  g.font = '900 170px "Arial Black", "Segoe UI Black", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 5;
  if ('letterSpacing' in g) g.letterSpacing = '7px';
  const fit = min(1, 1130 / g.measureText(s).width); g.translate(W / 2, 170); g.scale(fit, 1); g.fillText(s, 0, 0); g.strokeText(s, 0, 0);
  const im = g.getImageData(0, 0, W, H).data, BIG = 1e6;
  const edt = inside => {                                  // exact distance transform, one axis at a time
    const d = new Float32Array(W * H); for (let i = 0; i < d.length; i++) d[i] = im[i * 4 + 3] > 127 === inside ? BIG : 0;
    const line = (n, get, set) => { const f = [], v = [0], z = [-BIG, BIG]; for (let q = 0; q < n; q++) f[q] = get(q); for (let q = 1, k = 0; q < n; q++) { let t; while ((t = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])) <= z[k]) k--; k++; v[k] = q; z[k] = t; z[k + 1] = BIG; v.length = k + 1; } for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); } };
    for (let x = 0; x < W; x++) line(H, y => d[y * W + x], (y, v) => { d[y * W + x] = v; });
    for (let y = 0; y < H; y++) line(W, x => d[y * W + x], (x, v) => { d[y * W + x] = v; });
    return d;
  };
  const a = edt(true), c = edt(false), sd = new Float32Array(W * H), tmp = new Float32Array(W * H);
  for (let i = 0; i < sd.length; i++) sd[i] = sqrt(c[i]) - sqrt(a[i]);
  for (let n = 0; n < 2; n++) { for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; tmp[i] = (sd[i] * 4 + 2 * (sd[i - 1] + sd[i + 1] + sd[i - W] + sd[i + W]) + sd[i - W - 1] + sd[i - W + 1] + sd[i + W - 1] + sd[i + W + 1]) / 16; } for (let y = 1; y < H - 1; y++) sd.set(tmp.subarray(y * W + 1, y * W + W - 1), y * W + 1); }
  const S = 6, at = (x, y) => { x = max(0, min(W - 2, x * S + W / 2)); y = max(0, min(H - 2, 170 - y * S)); const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * W + i; return ((sd[o] * (1 - u) + sd[o + 1] * u) * (1 - v) + (sd[o + W] * (1 - u) + sd[o + W + 1] * u) * v) / S; };
  const b = new MeshBuilder(), face = ['#d0327e', '#f0648c', '#ff9a94', '#ffd6b0', '#fff3cf'], mix2 = (p, q, t) => '#' + rgbOf(p).map((v, i) => Math.round((v + (rgbOf(q)[i] - v) * t) * 255).toString(16).padStart(2, '0')).join('');
  const ramp = Array.from({ length: 41 }, (_, i) => { const t = i / 40 * 4, k = min(3, t | 0); return mix2(face[k], face[k + 1], t - k); });
  // A puffy front with a rounded rim, on a deep block.
  b.set({ rough: 0.22 }).shape((x, y, z) => { const d = at(x, y); return smax(d, z > 0 ? z - 3.2 - 1.5 * (1 - Math.exp(min(d, 0) * 0.9)) : -z - 7, 1.8); }, [-100, -4, -8], [100, 26, 6], 0.62, { color: (x, y, z) => z < 0.5 ? '#7c1d5e' : ramp[max(0, min(40, Math.round((y + 1) / 24 * 40)))] });
  return b;
}
return { sdf: { smin, smax, ball, rod, ring, join }, joints: { HIP, KNEE, ANKLE, SHOULDER, ELBOW, WRIST }, pal, buildPig, POSES, blend, bones, facing, props, lettering, BONE };
})();
