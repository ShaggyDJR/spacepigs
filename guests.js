// Passengers, crew nobody invited, and the lost property of the galaxy. They talk and drift about but never hurt anyone.
const Guests = (() => {
'use strict';
const { hypot, abs, max, min, sin, cos, PI } = Math, { smin, smax, ball, rod, ring, join } = Models.sdf;
const orb = (b, x, y, z, r, ry = r) => b.lathe(x, y, z, Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * PI; return [max(0, cos(a) * r), sin(a) * ry]; }), 18);
const eyes = (b, x, y, z, r, iris, pupil = 0.5) => { for (const s of [-1, 1]) { b.set({ color: iris, rough: 0.1 }); orb(b, x * s, y, z, r); b.set({ color: '#15131f', rough: 0.08 }); orb(b, x * s + 0.2, y, z + r * 0.72, r * pupil); } };
const second = { bones: () => [1, 1, 0, 0] };

// All guests face the camera. Bone 0 is the body, bone 1 the head (or arm).
const models = {
  melvin(b) {                                            // a brain the size of a planet, and he is on door duty
    const shell = { color: '#d5dbe8', rough: 0.22, metal: 0.25 }, joint = { color: '#5a6078', rough: 0.4, metal: 0.4 };
    b.set(shell).shape(join(1.4, ball(0, 9.6, 0, 5, 5.2, 4.4)), [-6, 3.6, -5.4], [6, 15.6, 5.4], 0.5);
    for (const s of [-1, 1]) { b.set(joint).shape(rod([2.4 * s, 6, 0], [2.6 * s, 2, 0.4], 1.1, 0.9), [2.5 * s - 2, 0, -2], [2.5 * s + 2, 8, 3], 0.4).shape(rod([4.6 * s, 11.6, 0.4], [6.2 * s, 5.2, 2], 1, 0.8), [min(3 * s, 8 * s), 3.6, -1.6], [max(3 * s, 8 * s), 13.4, 4], 0.4); b.set(shell).shape(ball(2.7 * s, 1.1, 1.2, 2.3, 1.5, 3.4), [2.7 * s - 3, -0.4, -3], [2.7 * s + 3, 3.4, 5.4], 0.4); orb(b, 6.4 * s, 4.4, 2.2, 1.5); }
    b.hold(1).set(shell).shape(join(1, ball(0, 21, 1, 9, 7.6, 8), ball(0, 18.4, 8.6, 3.3, 2.5, 1.8)), [-10.4, 12.4, -8.4], [10.4, 30, 11.6], 0.6, second);
    for (const s of [-1, 1]) { b.set(shell).shape(rod([6 * s, 27, 0], [11 * s, 19.6, 1], 1.7, 0.8), [min(4 * s, 12.4 * s), 18, -2.4], [max(4 * s, 12.4 * s), 29.2, 3], 0.45, second); b.set({ color: '#23263a', rough: 0.3 }); orb(b, 1.2 * s, 18.4, 10.1, 0.55); b.set({ color: '#42e07a', glow: 2.6 }).shape((x, y, z) => smax(ball(3.7 * s, 21.4, 8, 2, 1.9, 1.2)(x, y, z), y - 21.5 + (x * s - 3.7) * 0.4, 0.2), [3.7 * s - 2.6, 19, 6], [3.7 * s + 2.6, 23.6, 10], 0.3, second); b.set({ color: '#8b93aa', rough: 0.3, metal: 0.3 }).tube(t => [s * (1.7 + t * 4.2), 23 - t * 1.7, 9 - t * 1.2], 0.55, 6, 8); }
    b.set({ color: '#5a6078', rough: 0.3 }).tube(t => [(t - 0.5) * 5, 14.9 + sin(t * PI) * 1.1, 7.6], 0.35, 12, 8);
  },
  crouton(b) {                                           // a service mechanoid with a mop and no sense of self-worth
    const black = { color: '#242736', rough: 0.45, metal: 0.2 }, plate = { color: '#aab3c8', rough: 0.2, metal: 0.6 }, skin = { color: '#e3a996', rough: 0.35 };
    b.set(black).shape(join(1.2, (x, y, z) => smax(smax(abs(x) - 5 - (y - 14) * 0.12, abs(y - 14) - 5, 0.8), abs(z) - 3.2, 0.8), rod([2.3, 9, 0], [2.6, 2, 0], 1.9, 1.6), rod([-2.3, 9, 0], [-2.6, 2, 0], 1.9, 1.6), rod([5.4, 17.4, 0], [7.4, 11, 2.4], 1.5, 1.2), rod([-5.4, 17.4, 0], [-6.4, 11.4, 3], 1.5, 1.2)), [-9, 0, -4.4], [9.4, 20.6, 5.4], 0.5);
    b.set(plate).box(0, 16, 3, 3.4, 2.2, 0.9, 0.6).box(0, 11.6, 3, 2.6, 1.2, 0.8, 0.4).box(6, 18, 0, 1.9, 1.3, 2.4, 0.6).box(-6, 18, 0, 1.9, 1.3, 2.4, 0.6); for (const s of [-1, 1]) b.set({ ...black, color: '#14151f' }).box(2.8 * s, 0.9, 1, 1.9, 0.9, 3, 0.5);
    b.set(skin); orb(b, 7.7, 10.2, 2.9, 1.3); orb(b, -6.6, 10.6, 3.5, 1.3);
    b.hold(1).set(skin).shape((x, y, z) => { y -= 26; const k = 0.7071; x = abs(x); z += 0; const a = abs(z), v = abs(y); return smax(smax(smax(x - 4.7, v - 5.6, 0.1), a - 4.5, 0.1), smax(smax((x + v) * k - 5.8, (x + a) * k - 5, 0.1), (v + a) * k - 5.7, 0.1), 0.1); }, [-6, 19, -6], [6, 33, 6], 0.36, second);
    eyes(b, 1.9, 27, 4, 1.15, '#ffffff'); b.set({ color: '#b97f70', rough: 0.4 }).box(0, 25.2, 4.6, 0.7, 1.1, 0.8, 0.3).box(0, 29.4, 4, 3.4, 0.45, 0.7, 0.3); b.set({ color: '#5b2a2a', rough: 0.5 }).box(0, 22.7, 4.3, 1.7, 0.35, 0.4, 0.15); for (const s of [-1, 1]) b.set(plate).box(4.8 * s, 26, 0, 0.6, 1.8, 1.8, 0.4);
    b.hold(0).set({ color: '#c99a5a', rough: 0.6 }).lathe(-7.4, 0, 4.4, [[0.55, 2.4], [0.55, 24], [0, 24.4]], 10); b.set({ color: '#eef1f6', rough: 0.9 }); for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI; b.tube(t => [-7.4 + cos(a) * t * 3.4, 3.4 - t * t * 3, 4.4 + sin(a) * t * 3], 0.75, 6, 7, undefined, [0.3, 0.2, 1]); }
  },
  cat(b) {                                               // three million years of evolution, all of it spent on tailoring
    const fur = { color: '#3a3f5c', rough: 0.7 }, suit = { color: '#ff4f9a', rough: 0.25 };
    b.set(suit).shape(join(1.3, ball(0, 15, 0, 4.4, 4.8, 3), rod([1.7, 11, 0], [2.3, 2.4, 0], 2, 1.3), rod([-1.7, 11, 0], [-2.6, 2.4, 0], 2, 1.3), rod([4, 18, 0], [7.6, 13, 0.6], 1.5, 1.1), rod([7.6, 13, 0.6], [4.4, 10.6, 2.6], 1.1, 1), rod([-4, 18, 0], [-7.4, 20.4, 2.4], 1.5, 1.1), rod([-7.4, 20.4, 2.4], [-5.6, 25.4, 4], 1.1, 0.9)), [-9.6, 0.6, -4], [9.8, 27.4, 5.8], 0.45);
    b.set({ color: '#ffffff', rough: 0.6 }); for (let i = 0; i < 4; i++) orb(b, 0, 18.6 - i * 1.5, 2.6 + (i < 2 ? 0.2 : 0.5), 1.4 - i * 0.14); b.set({ color: '#ffd84a', rough: 0.2, metal: 0.6 }); orb(b, 0, 13.4, 3.1, 0.6); for (const s of [-1, 1]) b.set({ color: '#14151f', rough: 0.1 }).box(2.6 * s, 0.9, 1.2, 1.5, 0.9, 3.1, 0.7);
    b.set(fur); orb(b, 4.1, 10.4, 3.1, 1.25); orb(b, -5.4, 26.2, 4.3, 1.25); b.tube(t => [2 + t * 9, 9 + sin(t * 5) * 4 + t * 7, -3.4], 0.9, 26, 10);
    b.hold(1).set(fur).shape(join(0.8, ball(0, 25.6, 0, 5.4, 4.9, 4.7), rod([3.4, 28.4, 0], [4.7, 32.6, 0], 1.9, 0.5), rod([-3.4, 28.4, 0], [-4.7, 32.6, 0], 1.9, 0.5), ball(1.1, 23.7, 4, 1.7, 1.4, 1.3), ball(-1.1, 23.7, 4, 1.7, 1.4, 1.3)), [-7, 19.6, -5.6], [7, 34, 6.6], 0.42, second);
    eyes(b, 2.1, 26.6, 3.6, 1.35, '#c8f04a', 0.55); b.set({ color: '#ff9ab8', rough: 0.3 }); orb(b, 0, 24.6, 5.4, 0.65); b.set({ color: '#ffffff', rough: 0.2 }); for (const s of [-1, 1]) b.lathe(1 * s, 21, 5, [[0, -0.2], [0.42, 1.3]], 8);
    b.set({ color: '#10121c', rough: 0.15 }).shape(join(1, ball(0, 30.6, 1.4, 3.6, 1.7, 3), ball(0.8, 31.4, 4, 1.9, 1.3, 1.5)), [-5, 28, -2.6], [5, 33.6, 6.4], 0.4, second);
  },
  spanner(b) {                                           // built to bend girders, mostly bends the truth
    const tin = { color: '#8fa3b4', rough: 0.28, metal: 0.55 }, dark = { color: '#3a4654', rough: 0.4, metal: 0.5 }; b.set(tin).lathe(0, 0, 0, [[0, 6.6], [4.6, 6.6], [4.6, 6.6], [6, 17], [5.2, 18.6], [2.6, 19.6], [0, 19.6]], 30); b.set(dark).box(0.6, 12.6, 5.1, 2.9, 3.4, 0.5, 0.4); b.set({ color: '#ffd45e', rough: 0.3, metal: 0.5 }); orb(b, 2.4, 12.4, 5.8, 0.5);
    for (const s of [-1, 1]) { b.set(tin).tube(t => [(2.3 + sin(t * 3) * 0.3) * s, 6.8 - t * 5.4, 0], 1, 8, 10, undefined, [0, 0, 1]); b.set(dark); for (let i = 0; i < 3; i++) b.lathe(2.45 * s, 2.6 + i * 1.4, 0, [[1, -0.2], [1.25, 0], [1, 0.2]], 12); b.set(tin).lathe(2.5 * s, 0, 0.6, [[2.5, 0], [2.5, 0], [2, 1.4], [0, 2]], 18); }
    b.set(tin).tube(t => [6 + sin(t * PI) * 4.6, 16.4 - t * 6.6, t * 2.6], 0.95, 14, 10).tube(t => [-6 - sin(t * PI) * 3.4, 16.4 + t * 5, t * 3], 0.95, 14, 10); b.set({ color: '#6fd06a', rough: 0.15 }).lathe(-6.2, 20.4, 3.2, [[0, 0], [1.4, 0], [1.4, 3.4], [0.6, 4.6], [0.6, 6], [0, 6]], 14); b.set(dark); orb(b, 6.2, 9.6, 2.8, 1.5);
    b.hold(1).set(tin).lathe(0, 0, 0, [[0, 19.4], [3.5, 19.6], [3.7, 20.2], [3.7, 27], [3.2, 29], [1.6, 30.2], [0, 30.6]], 28).lathe(0, 30, 0, [[0.4, 0], [0.24, 4]], 10); orb(b, 0, 34.4, 0, 0.75); b.set(dark).box(0, 26, 3.1, 3.5, 1.7, 1.4, 1.1); for (const s of [-1, 1]) { b.set({ color: '#fff7d0', glow: 0.8 }); orb(b, 1.6 * s, 26, 4.1, 1.35); b.set({ color: '#15131f', rough: 0.1 }).box(1.5 * s, 25.9, 5.4, 0.45, 0.45, 0.2, 0.1); }
    b.set({ color: '#f4f0dc', rough: 0.4 }).box(0, 22.2, 3.3, 2.3, 1, 0.7, 0.4); b.set(dark).box(0, 22.2, 4.05, 2.2, 0.12, 0.1, 0.05); for (const x of [-1.2, 0, 1.2]) b.box(x, 22.2, 4.05, 0.1, 0.95, 0.1, 0.05);
  },
  jar(b) {                                               // royalty, preserved
    b.set({ color: '#3a4654', rough: 0.35, metal: 0.5 }).lathe(0, 0, 0, [[9.6, 0], [9.6, 0], [9.6, 3], [8.4, 4.4], [8.4, 4.4], [0, 4.4]], 32).lathe(0, 0, 0, [[8.3, 25], [8.9, 25.4], [8.9, 27], [6, 28.4], [0, 28.6]], 32); b.set({ color: '#ffd45e', rough: 0.3, metal: 0.5 }).box(0, 1.8, 9.2, 4.4, 1, 0.8, 0.3);
    b.set({ color: '#a8e8ff', rough: 0.05, metal: 0.2 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; if (sin(a) < 0.55) b.tube(t => [cos(a) * 8.5, 4.4 + t * 20.8, sin(a) * 8.5], 0.18, 2, 6, undefined, [1, 0, 0]); }
    b.hold(1).set({ color: '#f3a59c', rough: 0.4 }).shape(join(0.8, ball(0, 13, 0, 5.6, 5.4, 5.2), ball(0, 11.6, 4.8, 2.4, 1.9, 1.6)), [-7, 6, -6], [7, 19.4, 7.4], 0.45, second); b.set({ color: '#7a2f36', rough: 0.4 }); for (const s of [-1, 1]) orb(b, 0.9 * s, 11.7, 6.3, 0.42, 0.6); eyes(b, 2.1, 14.6, 4, 1.3, '#ffffff'); b.set({ color: '#c8642c', rough: 0.9 }).shape(join(0.8, ball(0, 8, 3, 4.4, 2, 2.4), ball(3.4, 9.4, 2, 1.6, 2.4, 2), ball(-3.4, 9.4, 2, 1.6, 2.4, 2)), [-6, 5.4, -1], [6, 12, 6], 0.42, second);
    b.set({ color: '#ffd23a', rough: 0.2, metal: 0.6 }).lathe(0, 17.4, 0, [[4, 0], [4.4, 2], [4.4, 2], [3.6, 2], [3.2, 0]], 28); for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; b.lathe(cos(a) * 4, 19.2, sin(a) * 4, [[0.9, 0], [0, 2.6]], 8); b.set({ color: '#ff3a4a', glow: 0.5 }); orb(b, cos(a) * 4.1, 21.8, sin(a) * 4.1, 0.5); b.set({ color: '#ffd23a', rough: 0.2, metal: 0.6 }); }
  },
  skitter(b) {                                           // a little service robot: wheels, one claw, strong opinions
    b.set({ color: '#d9dfec', rough: 0.3, metal: 0.3 }).box(0, 4.4, 0, 6.4, 2.6, 4.6, 1.4); b.set({ color: '#c8402f', rough: 0.4 }).box(0, 5, 4.5, 5, 0.7, 0.4, 0.2); b.set({ color: '#23263a', rough: 0.6 }); for (const x of [-4, 4]) for (const s of [-1, 1]) b.lathe(0, 0, 0, [[0, -0.8], [2.2, -0.8], [2.2, -0.8], [2.2, 0.8], [2.2, 0.8], [0, 0.8]], 18, M4.chain(M4.move(x, 2.2, 4.4 * s), M4.rotX(PI / 2)));
    b.hold(1).set({ color: '#8f99b4', rough: 0.3, metal: 0.5 }).tube(t => [-3 + sin(t * 2.6) * 1.8, 7 + t * 11, 0], 1, 14, 10).set({ color: '#d9dfec', rough: 0.3, metal: 0.3 }).box(-0.6, 18.6, 0, 3, 1.9, 2.4, 1); b.set({ color: '#ff4a3a', glow: 3 }); orb(b, -0.6, 18.8, 2.4, 0.8);
    b.set({ color: '#5a6078', rough: 0.3, metal: 0.5 }); for (const z of [-1.4, 1.4]) b.tube(t => [2 + t * 5, 18.6 + sin(t * PI) * 1.8 * Math.sign(z), z * (1 - t * 0.6)], 0.6, 10, 8); b.tube(t => [2 + t * 5, 18.4 - sin(t * PI) * 1.8, 0], 0.6, 10, 8);
  },
};

// ---- Things to pick up, press or watch go by ------------------------------------------------------
const things = {
  guide(b) { b.set({ color: '#101a4e', rough: 0.35 }).box(0, 0, 0, 6.6, 8.2, 1.6, 0.6); b.set({ color: '#eae4d2', rough: 0.8 }).box(0.5, 0, 0, 6.3, 7.7, 1.2, 0.1); Fixtures.face(b, 0, 0, 1.75, 6.2, 7.75, Fixtures.COVER, 0.55); },
  towel(b) { b.set({ color: '#35c4b4', rough: 0.95, kind: 8 }).box(0, 2.6, 0, 8, 2.5, 5.4, 1.8).box(0, 7, 0, 7.6, 2.1, 5, 1.7); b.set({ color: '#fff3dc', rough: 0.95 }).box(-4.6, 4.7, 0, 1.1, 4.6, 5.6, 0.8).box(4.6, 4.7, 0, 1.1, 4.6, 5.6, 0.8); },
  scarf(b) {                                             // the towel, worn
    b.set({ color: '#35c4b4', rough: 0.95, kind: 8 }).shape(join(0.7, (x, y, z) => ring(0, 18.4, 0, 5.3, 1.2)(x, y * 1 + (x > 0 ? 0.24 * x : 0), z)), [-7.4, 15.4, -7.4], [7.4, 20.8, 7.4], 0.45); for (const s of [-1, 1]) { b.set({ color: '#35c4b4', rough: 0.95, kind: 8 }).box(6.4, 12.4, 2.7 * s, 0.8, 4.4 + s * 0.8, 1.7, 0.6); b.set({ color: '#fff3dc', rough: 0.95 }).box(6.5, 9.8, 2.7 * s, 0.85, 0.6, 1.75, 0.3); }
  },
  bowl(b) {                                              // the Babble Fish
    b.set({ color: '#bfe8ff', rough: 0.05, metal: 0.2 }).lathe(0, 0, 0, [[0, 0], [4, 0], [5.6, 1.4], [6.9, 4], [7.2, 5.4]], 28).lathe(0, 0, 0, [[4.9, 12.2], [5.6, 12.6], [5.2, 13]], 28); b.set({ color: '#3fa6e8', rough: 0.08, glow: 0.25 }).lathe(0, 0, 0, [[7, 5.4], [6.9, 5.7], [0, 5.7]], 28);
    b.hold(1).set({ color: '#ffd21f', rough: 0.3 }).shape(join(0.6, ball(0, 9, 0, 4, 2.7, 1.9), rod([-3.4, 9, 0], [-6.6, 11, 0], 1.1, 0.5), rod([-3.4, 9, 0], [-6.6, 7, 0], 1.1, 0.5), rod([-0.4, 11, 0], [-1.4, 12.8, 0], 0.9, 0.4)), [-8, 5.6, -2.6], [5, 13.8, 2.6], 0.32, second); for (const s of [-1, 1]) { b.set({ color: '#ffffff', rough: 0.1 }); orb(b, 2.1, 9.8, 1.5 * s, 0.9); b.set({ color: '#15131f' }); orb(b, 2.4, 9.8, 2.1 * s, 0.45); }
  },
  button(b) { b.set({ color: '#ffc53a', rough: 0.35, metal: 0.2 }).lathe(0, 0, 0, [[9.6, 0], [9.6, 0], [9, 2.4], [9, 2.4], [0, 2.4]], 32); b.set({ color: '#23263a', rough: 0.4 }).lathe(0, 0, 0, [[7.2, 2.4], [7.2, 3], [7.2, 3], [0, 3]], 32); b.hold(1).set({ color: '#ff2a2a', rough: 0.15, glow: 0.9 }).lathe(0, 0, 0, [[6, 2.6], [6, 4], [5.2, 5.6], [3, 6.6], [0, 7]], 32); },
  sofa(b) { const v = { color: '#b3263c', rough: 0.45 }; b.set(v).box(0, 6, 0, 13, 3.4, 7, 2).box(0, 13, -5.4, 13, 7, 2.6, 2.2).box(-13, 9, 0, 2.8, 5.4, 7.4, 2.4).box(13, 9, 0, 2.8, 5.4, 7.4, 2.4); b.set({ ...v, color: '#d43a50' }).box(-5.2, 10, 1.6, 5, 1.7, 5.4, 1.5).box(5.2, 10, 1.6, 5, 1.7, 5.4, 1.5); b.set({ color: '#ffd98a', rough: 0.2, metal: 0.6 }); for (const x of [-9, -3, 3, 9]) orb(b, x, 15.6, -2.7, 0.6); b.set({ color: '#4a2c1a', rough: 0.5 }); for (const x of [-11, 11]) for (const z of [-4, 4]) b.lathe(x, 0, z, [[0.9, 0], [1.4, 3]], 10); },
  duck(b) { b.set({ color: '#ffd21f', rough: 0.2 }).shape(join(1.6, ball(0, 6.6, 0, 9, 6.4, 7), ball(4.4, 16.6, 0, 5.4, 5.2, 5), rod([-7, 8, 0], [-11, 12.4, 0], 2.6, 0.9)), [-13, -0.4, -8], [11, 23, 8], 0.55); b.set({ color: '#ff8a1f', rough: 0.3 }).shape(ball(10.2, 15.6, 0, 2.6, 1.2, 2.5), [7, 13.6, -3.4], [13.6, 17.6, 3.4], 0.35); for (const s of [-1, 1]) { b.set({ color: '#15131f', rough: 0.05 }); orb(b, 8, 18.4, 2.9 * s, 1); } },
  boargon(b) {                                           // a ship designed by somebody with a brick and a deadline
    const y = { color: '#c9a21c', rough: 0.7, metal: 0.2, kind: 14 }; b.set(y).box(0, 0, 0, 74, 20, 40, 1.5, 60).box(-14, 25, -4, 40, 6, 26, 1, 60).box(30, -25, 0, 26, 6, 30, 1, 60); b.set({ ...y, color: '#8a6d12' }).box(74, 2, 0, 5, 12, 30, 1).box(-76, 0, 0, 4, 15, 34, 1); for (let i = 0; i < 9; i++) b.box(-56 + i * 14, 0, 40.5, 4.6, 14 - i % 3 * 3, 2, 0.5);
    b.set({ color: '#8aff6a', glow: 2 }); for (let i = 0; i < 12; i++) if (i % 5 !== 3) b.box(-62 + i * 11, 15, 42.6, 2.6, 1, 0.6, 0.2); b.set({ color: '#ff6a2a', glow: 4 }); for (const s of [-18, 0, 18]) b.box(-80.6, 0, s, 1, 6, 6, 1);
  },
  crimson(b) {                                           // three miles of mining ship, in a sensible red
    const r = { color: '#a82c20', rough: 0.55, metal: 0.25, kind: 14 }, g = { color: '#5a6078', rough: 0.4, metal: 0.4 }; b.set(r).box(-10, 0, 0, 96, 11, 15, 2.5, 60).box(-40, 15, 0, 40, 5, 11, 1.5, 60).box(24, 13.5, 0, 17, 3.5, 9, 1).box(-20, -14, 0, 60, 4, 10, 1.5, 60); b.set(g); for (let i = 0; i < 8; i++) b.box(-92 + i * 22, 0, 0, 1.8, 13, 17, 0.8); b.box(-46, 26, 0, 3, 7, 3, 0.8).box(-30, 23, 0, 5, 4, 5, 1).box(-64, 23, 0, 7, 4, 7, 1);
    b.set({ ...r, color: '#c03a2a' }).lathe(0, 0, 0, [[12, 0], [15, 4], [26, 20], [28, 24], [28, 24], [26, 24], [13, 5], [0, 4]], 28, M4.chain(M4.move(86, 0, 0), M4.rotZ(-PI / 2))); b.set({ color: '#ffd98a', glow: 1.8 }); for (let i = 0; i < 30; i++) b.box(-98 + i * 6, i % 2 ? 4 : -3, 15.4, 1, 0.7, 0.4, 0.2); b.set({ color: '#6fc8ff', glow: 4 }); for (const z of [-8, 8]) b.lathe(0, 0, 0, [[0, 0], [5, 0], [5.4, 2]], 18, M4.chain(M4.move(-107, 0, z), M4.rotZ(PI / 2)));
  },
  greenfly(b) {                                          // a shuttle in three bulbs
    b.set({ color: '#4f9a3a', rough: 0.35, metal: 0.15 }).shape(join(3, ball(-19, 0, 0, 12, 11, 11), ball(1, 1, 0, 10, 9, 9.4), ball(17, -0.4, 0, 9, 8, 8.4)), [-33, -13, -13], [28, 13, 13], 1); b.set({ color: '#2c4a26', rough: 0.5, metal: 0.3 }); for (const x of [-20, -2, 14]) for (const s of [-1, 1]) { b.tube(t => [x + t * 2, -6 - t * 9, s * (6 + t * 6)], 0.9, 6, 8, undefined, [1, 0, 0]).lathe(x + 2, -15.6, 12 * s, [[2.6, 0], [2, 1.2], [0, 1.4]], 14); }
    b.set({ color: '#ffe9a0', glow: 2 }); for (const s of [-1, 1]) { orb(b, 24, 1.6, 3.4 * s, 1.9); orb(b, 1, 5, 8.2 * s, 1.7); orb(b, -19, 4, 9.6 * s, 1.9); } b.set({ color: '#ff8a3a', glow: 4 }).lathe(0, 0, 0, [[0, 0], [4, 0], [5, 2]], 18, M4.chain(M4.move(-31.6, 0, 0), M4.rotZ(PI / 2)));
  },
};
const make = set => Object.fromEntries(Object.entries(set).map(([k, f]) => { const b = new MeshBuilder(); f(b); return [k, b]; }));
return { models: () => make(models), things: () => make(things) };
})();
