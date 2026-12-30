// Who's who: the crew of the S.S. Hogwash, the Cluckon Empire, and assorted things adrift in space.
const Cast = (() => {
'use strict';
const { hypot, abs, max, min, sqrt, sin, cos, PI } = Math, { smin, smax, ball, rod, ring, join } = Models.sdf, { HIP, KNEE, ANKLE, SHOULDER, ELBOW } = Models.joints, B = Models.BONE, pal = Models.pal;
const at = (p, s) => [p[0], p[1], p[2] * s];
const orb = (b, x, y, z, r, ry = r) => b.lathe(x, y, z, Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * PI; return [max(0, cos(a) * r), sin(a) * ry]; }), 18);
const stiff = i => ({ bones: () => [i, i, 0, 0] });

// ---- The crew ----------------------------------------------------------------------------------
function eyes(b, { lid, brow, sad = 0, look = 0 }) {
  b.hold(B.head);
  for (const s of [1, -1]) {
    b.set({ color: '#ffffff', rough: 0.12 }); orb(b, 4.7, 27.1, 2.45 * s, 2, 2.1); b.set({ color: '#15131f', rough: 0.08 }); orb(b, 6, 27.1 + look, 2.35 * s, 0.98, 1.05); b.set({ color: '#ffffff', glow: 0.6 }); orb(b, 6.8, 27.6 + look, 2.05 * s, 0.24);
    if (lid) b.set({ color: lid, rough: 0.4 }).shape((x, y, z) => smax(ball(4.7, 27.1, 2.45 * s, 2.22, 2.32, 2.22)(x, y, z), 27.7 - y + (x - 4.7) * 0.12, 0.2), [2, 26, 2.45 * s - 2.6], [7.4, 30, 2.45 * s + 2.6], 0.3, stiff(B.head));
    if (brow) b.set({ color: brow, rough: 0.8 }).tube(t => [5.9 - abs(t - 0.5) * 0.8, 29.6 + sin(t * PI) * 0.5 - sad * t * 1.5 + sad * 0.7, (0.9 + t * 3.2) * s], t => 0.5 * (1.15 - abs(t - 0.4)), 14, 8, undefined, [0, 1, 0]);
  }
}
function badge(b, color = '#ffc53a') {                      // Hogwash insignia: a gold snout
  b.hold(B.chest).set({ color, glow: 0.12, rough: 0.2, metal: 0.4 }); const m = M4.chain(M4.move(5.6, 15.3, 2.9), M4.rotY(-0.42), M4.rotZ(-PI / 2 + 0.28), M4.scale(1.15, 1, 1.45));
  b.lathe(0, 0, 0, [[0, -0.5], [1.15, -0.4], [1.2, 0.2], [0.9, 0.5], [0, 0.5]], 20, m); b.set({ color: '#6a3a08', rough: 0.5 });
  for (const s of [-1, 1]) b.lathe(0, 0, 0, [[0.24, 0.45], [0.2, 0.58], [0, 0.6]], 10, M4.mul(m, M4.move(0, 0, s * 0.42)));
}
const stripes = (b, n) => { b.set({ color: '#ffc53a', rough: 0.25, metal: 0.4 }); for (const [s, i] of [[1, B.foreL], [-1, B.foreR]]) for (let k = 0; k < n; k++) b.hold(i).tube(t => [0.1 + cos(t * 2 * PI) * 1.72, 10.1 + k * 0.85, 7.02 * s + sin(t * 2 * PI) * 1.72], 0.24, 24, 6, undefined, [0, 1, 0]); };
const CREW = [
  { id: 'captain', name: 'Captain Rasher', about: 'Bold. Blond. Unburdened by thought.', hearts: 3,
    pal: pal('#f59a97', '#1683ea', '#3c4666', '#e8902c', '#e6ecf7', '#25c8f5', '#e6ecf7', '#e9eef8'),
    dress(b) {
      const hair = join(1.6, ball(0.6, 30.2, 0, 5.4, 1.9, 4), ball(4.6, 31.2, 0.6, 2.7, 1.9, 3.3), ball(6.2, 30, 1.5, 1.5, 1.4, 2), ball(-4.4, 28, 0, 2.7, 3.6, 3.6));
      b.set({ color: '#ffcf4a', rough: 0.35 }).shape((x, y, z) => hair(x, y, z) - 0.16 * sin(z * 3.4 + x * 1.1), [-8, 23, -5.4], [8.4, 34.2, 5.8], 0.36, stiff(B.head)); badge(b); stripes(b, 3);
    } },
  { id: 'mate', name: 'First Mate Loinette', about: 'Glamour, grace and a black belt.', hearts: 3, visor: false, gloves: true,
    pal: pal('#f7a6a2', '#e0409a', '#8a3fb8', '#ffffff', '#b48cff', '#ffffff', '#ffffff', '#ffd6ec'),
    dress(b) {
      eyes(b, { lid: '#b48cff', brow: '#d9a02a' });
      const curls = [ball(-3, 25.6, 0, 5.4, 6.2, 6.7), ball(1.6, 31, 1.4, 5, 1.9, 4.3)]; for (const s of [1, -1]) curls.push(ball(-1.6, 22, 6.3 * s, 3, 2.9, 2.3), ball(-2.4, 17.9, 6.7 * s, 2.8, 2.8, 2.2), ball(-3.2, 14.2, 6.3 * s, 2.3, 2.3, 1.9)); curls.push(ball(-5.4, 18, 0, 2.8, 3.4, 4.6));
      const hair = join(1.1, ...curls); b.set({ color: '#ffd45c', rough: 0.32 }).shape((x, y, z) => hair(x, y, z) - 0.2 * sin(y * 2.4 + x) * sin(z * 1.2 + 0.7), [-9.6, 11, -9.8], [7.6, 34, 9.8], 0.46, stiff(B.head));
      b.hold(B.chest).set({ color: '#fffaf0', glow: 0.1, rough: 0.12 }); for (let i = 0; i < 15; i++) { const a = (i / 14 - 0.5) * 3.6; orb(b, 0.4 + cos(a) * 6.2, 17.2 - cos(a) * 1.1, sin(a) * 6.1, 0.78); } badge(b, '#b48cff');
    } },
  { id: 'doctor', name: 'Dr. Schnitzel', about: 'A real doctor. Of something.', hearts: 3, visor: false,
    pal: pal('#eea096', '#eef2f8', '#5a6472', '#3a3442', '#38b27a', '#ffffff', '#ffffff', '#c9b27a'),
    dress(b) {
      eyes(b, { brow: '#f4f6fa', look: 0.3 }); const tufts = []; for (const s of [1, -1]) tufts.push(ball(-1.8, 25.4, 6.2 * s, 2.7, 3, 1.9), ball(-3.6, 28, 5.4 * s, 2.6, 2.6, 2.2), ball(-5, 24, 4 * s, 2.4, 3.2, 2.6));
      const hair = join(0.8, ...tufts); b.set({ color: '#f7f9fc', rough: 0.9, kind: 8 }).shape((x, y, z) => hair(x, y, z) - 0.42 * sin(x * 2.7) * sin(y * 2.5 + 1) * sin(z * 2.6), [-9, 19.6, -9.6], [2.4, 32, 9.6], 0.4, stiff(B.head));
      for (const s of [1, -1]) { b.hold(B.head).set({ color: '#2a2d3c', rough: 0.25, metal: 0.4 }).tube(t => [6.6 - abs(sin(t * 2 * PI)) * 0.1, 27.1 + sin(t * 2 * PI) * 2.6, 2.7 * s + cos(t * 2 * PI) * 2.45], 0.34, 30, 8, undefined, [1, 0, 0]).tube(t => [6.4 - t * 7, 27.4, (5 + sin(t * 3) * 1.2) * s], 0.3, 10, 6, undefined, [0, 1, 0]); b.set({ color: '#f7f9fc', rough: 0.9, kind: 8 }).shape(join(0.6, ball(8.9, 19.7, 1.5 * s, 1.1, 0.95, 1.7), ball(8.2, 19.2, 3.3 * s, 0.9, 0.8, 1.2)), [6.6, 17.6, s > 0 ? -0.5 : -5.2], [10.6, 21.4, s > 0 ? 5.2 : 0.5], 0.3, stiff(B.head)); }
      b.set({ pal: 2, kind: 8, rough: 0.85 }).shape((x, y, z) => smax(abs(hypot(x / 1.05, z) - 5.6 + (y - 8) * 0.06) - 0.5, abs(y - 8.4) - 3, 0.5), [-7.6, 4.6, -7.4], [7.6, 12.2, 7.4], 0.45, stiff(B.root)); badge(b, '#38b27a');
    } },
  { id: 'ensign', name: 'Ensign Expendable', about: 'Red shirt. One heart. No sequel.', hearts: 1, visor: false,
    pal: pal('#f3a59c', '#d81f2a', '#1f2230', '#1a1c28', '#1f2230', '#ffffff', '#ffffff', '#9aa4b8'),
    dress(b) {
      eyes(b, { brow: '#6b3d1e', sad: 1 }); const cap = ball(-0.4, 24.9, 0, 6.9, 6.5, 6.5), fringe = ball(3.6, 30.4, 0, 3, 1.3, 4.2);
      b.set({ color: '#7a4522', rough: 0.6 }).shape((x, y, z) => smin(smax(cap(x, y, z), 28.6 - y + max(0, x + 1) * 0.42 - max(0, -x) * 0.7, 0.5), fringe(x, y, z), 0.8) - 0.1 * sin(z * 4), [-8.4, 21.5, -7.4], [7.4, 33, 7.4], 0.4, stiff(B.head)); badge(b); stripes(b, 1);
    } },
];

// ---- The Cluckon Empire ---------------------------------------------------------------------------
// Chickens share the pigs' joints, so every pose works for them too (wings for arms).
function chicken(lord) {
  const L = lord ? 2.6 : 0, b = new MeshBuilder(), suit = lord ? '#14151d' : '#eef1f6', under = '#1b1d29', gloss = { rough: lord ? 0.18 : 0.24, metal: lord ? 0.25 : 0.05 }, H = 0.45;
  const rise = (x, y) => [0, B.chest, max(0, min(1, (y - 9.5) / 4)) * 255, 0];
  b.set({ color: suit, ...gloss }).shape(join(2.4, ball(0, 12.8, 0, 6, 4.9, 5.4), ball(2.4, 14.9, 0, 4.4, 4.2, 4.7), ball(-4.6, 15, 0, 3.4, 3, 3)), [-9.6, 6.6, -7], [8, 20, 7], H, { bones: rise });
  for (const [z, y, r] of [[0, 20.4, 1], [1.7, 19.6, 0.9], [-1.7, 19.6, 0.9]]) b.set({ color: lord ? '#2a2c3a' : '#dfe4ee', ...gloss }).shape(rod([-6, 15.6, z * 0.6], [-10.4, y, z * 1.4], 1.5 * r, 0.9 * r), [-12, 13, -4.4], [-4, 22, 4.4], 0.42, { bones: () => [B.chest, B.chest, 0, 0] });
  b.set({ color: under, rough: 0.6 }).shape(join(1, ring(0, 9.4, 0, 5, 0.85), rod([1, 16.5, 0], [1.6, 21, 0], 3.1, 2.8)), [-6.8, 8, -6.8], [6.8, 22, 6.8], H, { bones: (x, y) => y > 19 ? [B.head, B.head, 0, 0] : rise(x, y) });
  // Head: helmet, beak, wattle and a comb that no helmet can contain.
  b.set({ color: suit, ...gloss }).shape(lord ? (x, y, z) => { const r = hypot(x + 1, z), brim = 7.4 + max(0, 26 - y) * 0.75; return smin(ball(-1.6, 28, 0, 8, 8.4, 8.4)(x, y, z), smax(smax(abs(r - brim) - 0.5, abs(y - 22.2) - 4.4, 0.4), x - 2.6, 0.4), 0.7); } : join(0.9, ball(1.8, 24.7, 0, 4.9, 5.2, 4.9), ring(1.5, 20.8, 0, 4, 0.85)), lord ? [-15, 17, -14.4] : [-8.4, 18, -9], lord ? [8, 37.4, 14.4] : [8, 31.6, 9], H, stiff(B.head));
  b.set({ color: '#0c0d14', rough: 0.08 }).shape(join(0.5, ball(5.3, 25.8, 2.1, 1.5, 1.25, 1.75), ball(5.3, 25.8, -2.1, 1.5, 1.25, 1.75)), [3, 23.6, -4.6], [7.4, 28, 4.6], 0.32, stiff(B.head));
  b.hold(B.head).set({ color: '#ff3020', glow: lord ? 3 : 1.4 }); for (const s of [1, -1]) orb(b, 6.7, 25.8, 2.1 * s, 0.42);
  b.set({ color: '#ffa21f', rough: 0.35 }).shape(join(0.3, rod([5.6, 23.2, 0], [10.6, 22.2, 0], 1.75, 0.35), rod([5.6, 21.8, 0], [9, 21, 0], 1.15, 0.3)), [3.4, 19.4, -2.4], [11.6, 25.4, 2.4], 0.3, stiff(B.head));
  b.set({ color: '#e0202c', rough: 0.4 }).shape(join(0.5, ball(6.2, 19.5, 0, 0.9, 1.7, 0.75)), [4.8, 17.2, -1.4], [7.6, 21.8, 1.4], 0.3, stiff(B.head)).shape(join(0.7, ball(4 - L, 30.4 + 2 * L, 0, 1.6, 1.8, 0.85), ball(1.2 - L, 31.4 + 2 * L, 0, 1.8, 2.5, 0.9), ball(-1.8 - L, 30.4 + 2 * L, 0, 1.7, 2.1, 0.85)), [-7.4, 27.4, -1.5], [6.4, 41, 1.5], 0.34, stiff(B.head));
  for (const s of [1, -1]) {
    const k = s > 0 ? 0 : 1, bend = (i, j, y0, w) => (x, y) => { const t = max(0, min(1, (y0 + w - y) / (2 * w))); return [i, j, t * 255, 0]; }, z0 = s > 0 ? 3 : -9.6, z1 = s > 0 ? 9.6 : -3;
    b.set({ color: suit, ...gloss }).shape(join(0.9, ball(0, 14.6, 6 * s, 3, 3.6, 1.7), ball(-0.4, 10.4, 6.9 * s, 2.3, 3.4, 1.2), rod([-1.4, 9, 7 * s], [-1.8, 5.6, 7.1 * s], 0.8, 0.5), rod([0.4, 9, 7.1 * s], [0.4, 5, 7.2 * s], 0.85, 0.5)), [-4, 4, z0], [4, 19, z1], 0.42, { bones: bend(B.armL + k, B.foreL + k, ELBOW[1], 1.6) });
    b.set({ color: suit, ...gloss }).shape(rod(at(HIP, s), at(KNEE, s), 2.5, 1.5), [-3.4, 3.6, s > 0 ? -0.2 : -6], [3.4, 12.6, s > 0 ? 6 : 0.2], H, { bones: bend(B.legL + k, B.shinL + k, KNEE[1], 1) });
    b.set({ color: lord ? '#4a3a2a' : '#ff9a1f', rough: 0.4 }).shape(rod(at(KNEE, s), [0, 1, 3 * s], 0.95, 0.8), [-1.6, 0, 3 * s - 1.6], [1.8, 7, 3 * s + 1.6], 0.34, stiff(B.shinL + k)).shape(join(0.4, rod([0, 0.8, 3 * s], [4.4, 0.6, 3 * s], 0.8, 0.5), rod([0, 0.8, 3 * s], [3.6, 0.6, 3 * s + 2.4], 0.75, 0.45), rod([0, 0.8, 3 * s], [3.6, 0.6, 3 * s - 2.4], 0.75, 0.45), rod([0, 0.8, 3 * s], [-2, 0.6, 3 * s], 0.7, 0.45)), [-3, -0.4, 3 * s - 3.4], [5.4, 2, 3 * s + 3.4], 0.32, stiff(B.footL + k));
  }
  b.hold(B.foreL);
  if (lord) {
    b.set({ color: '#c3cbe0', rough: 0.2, metal: 0.7 }).lathe(0.8, 0, 7.6, [[0, 7.6], [0.95, 7.4], [0.95, 3.4], [1.2, 3.2], [1.2, 2.6], [0, 2.5]], 16); b.set({ color: '#ff2a2a', glow: 6 }).lathe(0.8, 0, 7.6, [[0.75, 2.6], [0.75, -17], [0.5, -18], [0, -18.3]], 14);
    b.hold(B.chest).set({ color: '#3a3d4e', rough: 0.4, metal: 0.4 }).box(6.6, 14.4, 0, 0.9, 1.9, 2.6, 0.5); ['#ff4a4a', '#5fe88a', '#5fc8ff'].forEach((c, i) => b.set({ color: c, glow: 2 }).box(7.5, 14.4, (i - 1) * 1.5, 0.3, 0.45, 0.45, 0.15));
    b.set({ color: '#101118', rough: 0.75 }).shape((x, y, z) => { const d = (19 - y) * 0.16, r = hypot(x * 1.05 - 0.2, z); return smax(smax(abs(r - 6.9 - d - 0.4 * sin(Math.atan2(z, x) * 9)) - 0.4, abs(y - 10.4) - 8.8, 0.4), x + 1.2 + d * 0.4, 0.5); }, [-13, 0.8, -11.6], [1, 20.4, 11.6], 0.5, { bones: (x, y) => [0, B.chest, max(0, min(1, (y - 6) / 9)) * 255, 0] });
  } else {                                               // a blaster worth lifting
    b.set({ color: '#4a5068', rough: 0.3, metal: 0.5 }).lathe(0.8, 0, 7.6, [[0, 9.5], [1.7, 9.2], [1.7, 9.2], [1.7, 1.6], [1.7, 1.6], [1.05, 1.2], [1.05, -4.6], [0, -4.6]], 16).box(3.2, 6.4, 7.6, 1.2, 1, 0.8, 0.3); b.set({ color: '#22242f', rough: 0.4 }).box(2.9, 3.6, 7.6, 0.6, 2.4, 0.6, 0.3).box(-1.4, 7, 7.6, 1.3, 0.9, 0.7, 0.3); b.set({ color: '#ff7a2a', glow: 1.2 }).lathe(0.8, 0, 7.6, [[1.05, -4.2], [1.6, -4.4], [1.6, -6], [1.6, -6], [0.7, -6], [0.7, -4.5]], 16);
  }
  return b;
}
// The Eggsterminator: half egg, half pepper pot. Bone 0 is the base, bone 1 the top.
function egg() {
  const b = new MeshBuilder(), brass = { color: '#b8812e', rough: 0.25, metal: 0.55 }, dark = { color: '#2b2736', rough: 0.4, metal: 0.4 };
  b.set(dark).lathe(0, 0, 0, [[0, 0], [9.4, 0], [9.4, 0], [9.4, 1.6], [8.6, 2.2]], 32); b.set(brass).lathe(0, 0, 0, [[8.6, 2], [6.6, 12.6], [6.6, 12.6], [7.2, 13], [7.2, 14], [6.4, 14.4]], 32);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 2 * PI, y = 4 + j * 3.2, r = 8.6 - (y - 2) * 0.19; b.set({ color: '#ffe9c0', rough: 0.2, metal: 0.2 }); orb(b, cos(a) * r, y, sin(a) * r, 0.95); }
  b.hold(1).set({ color: '#fbf3e4', rough: 0.35 }).lathe(0, 0, 0, [[6.3, 14], [7.3, 17], [7.4, 19.4], [6.8, 23], [5.4, 26.6], [3.4, 29.2], [1.6, 30.3], [0, 30.6]], 36); b.set(dark).lathe(0, 0, 0, [[7.36, 20], [7.62, 20.2], [7.4, 21.4], [7.1, 21.5]], 36);
  b.set(dark).tube(t => [5 + t * 7, 24.4 + t * 1, 0], 0.55, 6, 10, undefined, [0, 1, 0]); for (const x of [7.4, 8.6, 9.8]) b.set({ color: '#8fd6ff', rough: 0.1 }).lathe(0, 0, 0, [[0.6, -0.2], [1.5, 0], [0.6, 0.2]], 18, M4.chain(M4.move(x, 24.4 + (x - 5) / 7, 0), M4.rotZ(-PI / 2 + 0.14)));
  b.set(dark); orb(b, 12.2, 25.4, 0, 1.7); b.set({ color: '#4fd0ff', glow: 4 }); orb(b, 13.3, 25.5, 0, 1); for (const s of [1, -1]) { b.set({ color: '#ffdf70', glow: 2.6 }).lathe(-1, 28.6, 3.4 * s, [[1, 0], [1.1, 2], [0.6, 2.8], [0, 2.9]], 14); }
  b.set({ color: '#9aa2b8', rough: 0.25, metal: 0.6 }).tube(t => [5.6 + t * 9, 16.6, 2.7], 0.5, 5, 8, undefined, [0, 1, 0]); b.set({ color: '#a8342a', rough: 0.5 }).lathe(0, 0, 0, [[0.6, 0], [1, 0.6], [2.6, 1.7], [3, 3.2], [2.6, 3.2], [1.8, 2], [0, 1.4]], 22, M4.chain(M4.move(14.2, 16.6, 2.7), M4.rotZ(-PI / 2)));
  b.set({ color: '#9aa2b8', rough: 0.25, metal: 0.6 }).tube(t => [5.6 + t * 5, 16.6, -2.7], 0.5, 5, 8, undefined, [0, 1, 0]); for (let i = 0; i < 6; i++) { const a = i / 6 * PI; b.tube(t => { const u = t * 2 * PI, r = sin(u) * 1.9; return [12.8 - cos(u) * 2.9, 16.6 + r * cos(a), -2.7 + r * sin(a)]; }, 0.17, 26, 5, undefined, [0.3, 0.8, 0.5]); }
  return b;
}
// A Dribble: a ball of fluff, two eyes, and an unreasonable number of relatives.
function fluff() {
  const b = new MeshBuilder(), n = 1500, c = [0, 9.2, 0], R = 7.2; b.set({ color: '#5a2f1c', rough: 0.9 }); orb(b, ...c, R);
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 2, r = sqrt(1 - y * y), a = i * 2.39996, d = [cos(a) * r, y, sin(a) * r], h = Art.hash(i, 3, 5), g = Art.hash(i, 4, 6);
    if (d[0] > 0.72 && abs(d[2]) < 0.55 && y > -0.35 && y < 0.62) continue;
    const u = [-sin(a), 0, cos(a)], v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], L = 1.5 + h * 1.5, w = 0.95, sway = [(h - 0.5) * 2.2, -0.9 - g * 0.6, (g - 0.5) * 2.2], base = b.pos.length / 3, P = k => c[k] + d[k] * R * 0.96, root = rgbOf('#c06a34'), tip = rgbOf(g > 0.5 ? '#ffb668' : '#f09a52');
    for (const [p, q] of [[1, 0], [-0.5, 0.87], [-0.5, -0.87]]) b.vert([0, 1, 2].map(k => P(k) + (u[k] * p + v[k] * q) * w), [0, 1, 2].map(k => d[k] * 0.8 + (u[k] * p + v[k] * q) * 0.5), undefined, [...root.map(z => z * 255), 0]);
    b.vert([0, 1, 2].map(k => P(k) + d[k] * L + sway[k]), d, undefined, [...tip.map(z => z * 255), 0]); b.idx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3, base + 2, base, base + 3);
  }
  for (const s of [1, -1]) { b.set({ color: '#ffffff', rough: 0.1 }); orb(b, 6.4, 11.4, 2.5 * s, 2.3); b.set({ color: '#15131f', rough: 0.08 }); orb(b, 8.1, 11.6, 2.25 * s, 1.15); b.set({ color: '#ffffff', glow: 0.8 }); orb(b, 9.05, 12.2, 1.9 * s, 0.3); b.set({ color: '#ff8a3a', rough: 0.5 }); orb(b, 1.6, 1.1, 3 * s, 2.7, 1.2); b.set({ color: '#ffffff', rough: 0.2 }).lathe(8.1, 7.4, 1 * s, [[0, -1.7], [0.55, 0]], 8); }
  b.set({ color: '#5c1626', rough: 0.5 }).tube(t => [8.2 - abs(t - 0.5) * 1.4, 7.6 - sin(t * PI) * 0.5, (t - 0.5) * 5], 0.38, 14, 8, undefined, [0, 1, 0]);
  return b;
}

// Bit players: pigs who are only here for the money.
function extras() {
  const sirloin = Models.buildPig({ pack: false, visor: false }), rubber = { color: '#8a6ab8', rough: 0.55 }; eyes(sirloin, { brow: '#4a3a6a', lid: '#b89ad0', sad: 1.4, look: -0.3 });
  const dome = [ball(-1.4, 28.6, 0, 6, 4.4, 5.8), ball(-5.4, 26, 0, 2.6, 5, 4.4)]; for (const s of [1, -1]) dome.push(rod([4.4, 30.4, 1.2 * s], [-4.6, 33.4, 2 * s], 1.1, 1.5)); sirloin.set(rubber).shape(join(0.7, ...dome), [-9.4, 19, -7.4], [6.6, 36, 7.4], 0.4, stiff(B.head)); badge(sirloin, '#c3cbe0'); stripes(sirloin, 3);
  const faye = Models.buildPig({ pack: false, visor: false, gloves: true }); eyes(faye, { lid: '#8a8a94', brow: '#2a2a30', sad: 1, look: 0.4 }); const waves = [ball(-2.4, 26.6, 0, 6, 6, 6.8), ball(2, 31.2, 0, 4.6, 1.9, 4.6)]; for (const s of [1, -1]) waves.push(ball(-1.4, 21, 6.4 * s, 2.7, 3.4, 2.3), ball(-1, 16.8, 6.9 * s, 2.5, 2.1, 2)); const hair = join(1, ...waves);
  faye.set({ color: '#3a3438', rough: 0.35 }).shape((x, y, z) => hair(x, y, z) - 0.24 * sin(y * 2 + x * 0.8), [-9.6, 13, -10], [7.6, 34.4, 10], 0.46, stiff(B.head)); faye.hold(B.chest).set({ color: '#ffffff', rough: 0.12 }); for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 3.4; orb(faye, 0.4 + cos(a) * 6.2, 17.2 - cos(a) * 1.1, sin(a) * 6.1, 0.85); }
  return { sirloin, faye };
}
const EXTRAS = { sirloin: pal('#f3a59c', '#4a5a9a', '#2a2f48', '#1c1f30', '#c3cbe0', '#ffffff', '#ffffff', '#9aa4b8'), faye: pal('#f0b0aa', '#e8e4ec', '#d0ccd8', '#4a4650', '#ffffff', '#ffffff', '#ffffff', '#ffffff') };

// ---- Things ----------------------------------------------------------------------------------------
function things() {
  const o = {}, add = (n, f) => { const b = new MeshBuilder(); f(b); o[n] = b; };
  add('monolith', b => b.set({ color: '#050507', rough: 0.07 }).box(0, 24, 0, 10.6, 24, 2.7, 0.25));
  add('toaster', b => {
    b.set({ color: '#e4e9f4', rough: 0.12, metal: 0.7 }).box(0, 8.6, 0, 9.5, 6.6, 5.6, 3); b.set({ color: '#c33a3a', rough: 0.3 }).box(0, 2, 0, 9.9, 1.3, 6, 0.8); b.set({ color: '#ff7a2a', glow: 1.8 }).box(0, 15.1, 1.8, 6.6, 0.3, 0.9, 0.2).box(0, 15.1, -1.8, 6.6, 0.3, 0.9, 0.2);
    for (const s of [-1, 1]) { b.set({ color: '#ffffff', rough: 0.1 }); orb(b, 3 * s, 10.4, 5.2, 1.9); b.set({ color: '#15131f', rough: 0.08 }); orb(b, 3 * s + 0.3, 10.4, 6.7, 0.95); }
    b.set({ color: '#23253a', rough: 0.4 }).tube(t => [(t - 0.5) * 7, 6.3 - sin(t * PI) * 1.4, 5.7], 0.45, 16, 8).box(10.4, 10, 0, 1.3, 0.8, 1.5, 0.4);
  });
  add('toast', b => { b.set({ color: '#b36a2c', rough: 0.9 }).shape((x, y, z) => smax(min(max(abs(x) - 4.6, abs(y - 0.2) - 4.2), hypot(max(0, abs(x) - 3), (y - 4) * 1.1) - 2.6), abs(z) - 0.75, 0.5), [-6.4, -5.4, -1.6], [6.4, 7.6, 1.6], 0.42, { color: (x, y, z) => abs(z) > 0.45 && abs(x) < 4.4 && y > -3.4 && y < 5.4 ? '#efc27a' : '#a35d24' }); });
  // Adrift outside the windows.
  add('camper', b => {                                    // a holiday home with ambitions
    b.set({ color: '#f3ead2', rough: 0.35 }).box(0, 1, 0, 20, 8.5, 8.5, 3).box(20, -2.5, 0, 6, 5, 7.6, 2.4).set({ color: '#c8642c', rough: 0.4 }).box(0, -0.6, 0, 20.3, 1.3, 8.8, 0.6).box(0, -3.6, 0, 20.3, 0.6, 8.8, 0.3).set({ color: '#e8dcc0', rough: 0.5 }).box(-3, 10.4, 0, 8, 1.2, 5, 0.8);
    b.set({ color: '#7fd8ff', glow: 0.7, rough: 0.1 }).box(20.6, 4.6, 0, 3, 2.6, 6.6, 1); for (const s of [1, -1]) for (const x of [-12, -2, 9]) b.box(x, 4.4, 8.5 * s, 3.4, 2, 0.5, 0.4);
    b.set({ color: '#ff5ab0', rough: 0.6 }); for (const s of [1, -1]) for (const x of [-12, -2, 9]) b.box(x - 2.4, 4.4, 8.9 * s, 0.8, 2, 0.3, 0.2);
    for (const s of [1, -1]) { b.set({ color: '#f7f2e6', rough: 0.35 }).box(-5, 0, 19 * s, 6.5, 0.9, 11, 0.8).box(-8, 3.4, 29.5 * s, 4, 4, 0.8, 0.6).set({ color: '#c3cbe0', rough: 0.25, metal: 0.6 }).lathe(-20, -1, 4.6 * s, [[0, -3], [2.6, -3], [3.6, 6], [2.8, 6], [2, 2], [0, 2]], 18, M4.rotZ(PI / 2)); b.set({ color: '#ff9a3a', glow: 5 }); orb(b, -23.6, -1, 4.6 * s, 2); }
    b.set({ color: '#1b1d29', rough: 0.8 }); for (const s of [1, -1]) for (const x of [-11, 13]) b.lathe(x, -8.8, 7.6 * s, [[0, -1.3], [3.2, -1.3], [3.6, 0], [3.2, 1.3], [0, 1.3]], 18, M4.rotX(PI / 2));
  });
  add('teapot', b => { b.set({ color: '#f5f7ff', rough: 0.15 }).shape(join(1.4, ball(0, 0, 0, 13, 10.5, 13), rod([11, -2, 0], [21, 8, 0], 3.4, 1.8), ball(0, 11.6, 0, 2, 2, 2)), [-15, -12, -15], [25, 15, 15], 0.9, { color: (x, y) => abs(y - 1) < 1.8 ? '#3a78e0' : '#f5f7ff' }); b.set({ color: '#3a78e0', rough: 0.15 }).tube(t => [-11 - sin(t * PI) * 9, 6 - t * 12, 0], 1.5, 24, 10).lathe(0, 0, 0, [[7.4, 8.6], [7.8, 9.2], [6, 10.4]], 28); });
  add('whale', b => {
    const body = join(5, ball(4, 0, 0, 24, 14, 14), rod([-14, 1, 0], [-36, 9, 0], 8, 2.6), rod([-36, 9, 0], [-44, 15, 11], 2.8, 1.2), rod([-36, 9, 0], [-44, 15, -11], 2.8, 1.2), rod([6, -9, 11], [-3, -15, 22], 3, 1.2), rod([6, -9, -11], [-3, -15, -22], 3, 1.2));
    b.set({ color: '#5a78b8', rough: 0.4 }).shape(body, [-48, -19, -26], [30, 19, 26], 1.5, { color: (x, y) => y < -4.5 + abs(x) * 0.06 ? '#dfe8f6' : '#5a78b8' });
    for (const s of [1, -1]) { b.set({ color: '#ffffff', rough: 0.1 }); orb(b, 20, 2.6, 10 * s, 3); b.set({ color: '#15131f', rough: 0.1 }); orb(b, 21.6, 2.2, 11.9 * s, 1.5); } b.set({ color: '#3a4f80', rough: 0.5 }).tube(t => { const a = (t - 0.5) * 2; return [27.4 * cos(a) - 0.6, -3.6 + 2.6 * abs(a), 14.6 * sin(a)]; }, 0.6, 24, 8, undefined, [0, 1, 0]);
  });
  add('cardplanet', b => { b.set({ color: '#e8a05a', rough: 0.85 }).lathe(0, 0, 0, [[0, -0.8], [15, -0.8], [15, -0.8], [15, 0.8], [15, 0.8], [0, 0.8]], 40, M4.rotX(PI / 2)); b.set({ color: '#c8506a', rough: 0.85 }).box(0, 3.4, 1, 13.6, 1.4, 0.4, 0.2).box(0, -3, 1, 14, 1.8, 0.4, 0.2); b.set({ color: '#ffe9b0', rough: 0.85 }).tube(t => [cos(t * 2 * PI) * 25, sin(t * 2 * PI) * 6, 0], 1.3, 50, 6, undefined, [0, 0, 1]); });
  add('saucer', b => { b.set({ color: '#c9d2e4', rough: 0.2, metal: 0.6 }).lathe(0, 0, 0, [[0, -6], [8, -5.6], [12, -3.6], [24, 0], [24, 0.8], [13, 4], [9, 5]], 44); b.set({ color: '#a8f0ff', rough: 0.05, glow: 0.5 }).lathe(0, 0, 0, [[9, 5], [8.4, 9], [5.4, 12.4], [0, 13.6]], 30); b.set({ color: '#ffe9a0', glow: 3 }); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; orb(b, cos(a) * 18, 2.6, sin(a) * 18, 1.3); } });
  add('parcelship', b => {                               // the fastest delivery ship that has not been serviced
    const g = { color: '#4fae6a', rough: 0.3, metal: 0.15 }, r = { color: '#e0402f', rough: 0.3 }; b.set(g).shape(join(3, ball(0, 0, 0, 26, 9.6, 9.6), ball(-12, 0, 0, 16, 10.4, 10.4)), [-32, -14, -14], [30, 14, 14], 1); b.set({ color: '#bff0ff', glow: 0.6, rough: 0.05 }).shape(ball(12, 5.4, 0, 8, 5, 6), [2, -1, -8], [22, 12, 8], 0.8);
    b.set(r).lathe(0, 0, 0, [[4.4, 0], [3, 5], [0, 9]], 20, M4.chain(M4.move(23, 0, 0), M4.rotZ(-PI / 2))).box(-20, 14, 0, 6, 7, 1.2, 0.8).box(-20, -4, 13, 7, 1.2, 7, 0.8).box(-20, -4, -13, 7, 1.2, 7, 0.8); b.set({ color: '#c3cbe0', rough: 0.25, metal: 0.6 }).lathe(0, 0, 0, [[0, 0], [6, 0], [8, 6], [7, 6], [5, 2], [0, 2]], 22, M4.chain(M4.move(-26, 0, 0), M4.rotZ(PI / 2))); b.set({ color: '#ff9a3a', glow: 5 }); orb(b, -30, 0, 0, 4);
    b.set({ color: '#c99a5a', rough: 0.9 }).box(-6, 12.6, 0, 6, 4, 5, 0.4); b.set({ color: '#e8dcb8', rough: 0.8 }).box(-6, 12.8, 0, 0.8, 4.1, 5.1, 0.2);
  });
  add('crusher', b => {                                  // the business end, y 0 at the teeth
    b.set({ color: '#8390b4', rough: 0.3, metal: 0.5 }).box(0, 10, -8, 17, 4.6, 22, 1.4); b.set({ color: '#ffffff', rough: 0.45, metal: 0.2, kind: 2 }).box(0, 18, -8, 17.6, 4, 22.6, 0.8); b.set({ color: '#c3cbe0', rough: 0.2, metal: 0.7 }); for (let i = 0; i < 5; i++) for (const z of [8, -8, -22]) b.lathe(-13.6 + i * 6.8, 0, z, [[0, 0], [3.2, 6.4]], 4); b.set({ color: '#6a7494', rough: 0.25, metal: 0.6 }).lathe(0, 0, -8, [[6, 20], [6, 112]], 22).lathe(0, 0, -8, [[8, 22], [8, 30], [6, 31]], 22);
  });
  add('crusherTop', b => { b.set({ color: '#e0a83a', rough: 0.4, metal: 0.2 }).box(0, 106, -10, 21, 9, 26, 2); b.set({ color: '#3a4060', rough: 0.4, metal: 0.4 }).box(0, 95, -10, 13, 3, 18, 1); b.set({ color: '#ff3a3a', glow: 3 }); orb(b, 13, 106, 16.4, 2); orb(b, -13, 106, 16.4, 2); });
  add('petunias', b => { b.set({ color: '#c8643a', rough: 0.7 }).lathe(0, 0, 0, [[0, -9], [5.4, -9], [5.4, -9], [7.6, 1], [8.6, 1], [8.6, 4], [7.4, 4], [7, 2]], 24); for (let i = 0; i < 6; i++) { const a = i * 2.4, x = cos(a) * 4, z = sin(a) * 4, h = 11 + i % 3 * 3; b.set({ color: '#3fa84a', rough: 0.6 }).tube(t => [x * t * 1.4, 2 + t * h, z * t * 1.4], 0.5, 6, 6, undefined, [1, 0, 0]); b.set({ color: i % 2 ? '#d85ae0' : '#ff8ad0', rough: 0.4 }); for (let k = 0; k < 5; k++) { const q = k / 5 * 2 * PI; orb(b, x * 1.4 + cos(q) * 2.2, 2 + h, z * 1.4 + sin(q) * 2.2, 1.7, 1); } b.set({ color: '#ffe05e', rough: 0.4 }); orb(b, x * 1.4, 2.8 + h, z * 1.4, 1.2); } });
  add('wheel', b => {                                   // a two-ringed station, forever waltzing
    for (const z of [-16, 16]) { b.set({ color: '#eef2fa', rough: 0.35, metal: 0.2 }).tube(t => [cos(t * 2 * PI) * 78, sin(t * 2 * PI) * 78, z], 8, 90, 14, undefined, [0, 0, 1]); for (let i = 0; i < 4; i++) { const a = i * PI / 2; b.tube(t => [cos(a) * t * 74, sin(a) * t * 74, z], 3.4, 4, 10, undefined, [0, 0, 1]); } for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI; b.set({ color: '#ffdf9a', glow: 2 }).box(cos(a) * 78, sin(a) * 78, z + 7.6, 1.6, 1.6, 0.8, 0.3).set({ color: '#eef2fa', rough: 0.35, metal: 0.2 }); } }
    b.lathe(0, 0, 0, [[0, -30], [11, -30], [15, -24], [15, 24], [11, 30], [0, 30]], 28, M4.rotX(PI / 2));
  });
  return o;
}
return { CREW, EXTRAS, extras, chicken, egg, fluff, things };
})();
