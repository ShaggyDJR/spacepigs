// Levels.
// They run IV, V, I, II, III, VII, VIII, IX, VI, which is the correct order and will not be discussed.
// Positions are in tiles. `row` is always the row of the platform something stands on.
// belts carry you along: [column, row, direction]. guides are pages of the Hitch-Hogger's Guide, towels soak up one hit, buttons are improbable, guests just talk.
const LEVELS = (() => {
'use strict';

// Reads a map drawn in letters: a dot is empty, then A is tile 1, B is tile 2 and so on, through a-z and 0-9.
const LETTERS = '.ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
function drawn(text) {
  const rows = text.trim().split(/\s+/);
  return { w: rows[0].length, h: rows.length, cells: Uint8Array.from(rows.join(''), c => LETTERS.indexOf(c)) };
}
// Frames made of 3x3 tile sets: corners and edges around a repeating middle.
const PANEL = [12, 16, 13, 17, 6, 19, 14, 18, 15], WINDOW = [31, 32, 33, 34, 35, 36, 37, 38, 39], SCREEN = [40, 41, 43, 44, 45, 46, 47, 48, 49];
function box(l, set, x0, y0, w, h) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    l.cells[(y0 + y) * l.w + x0 + x] = set[(y === 0 ? 0 : y === h - 1 ? 6 : 3) + (x === 0 ? 0 : x === w - 1 ? 2 : 1)];
}
function pipe(l, x0, w) {
  for (let y = 0; y < l.h; y++) for (let x = 0; x < w; x++) l.cells[y * l.w + x0 + x] = x === 0 ? 56 : x === w - 1 ? 58 : 57;
}
function platform(l, row, col, len) {
  for (let i = 0; i < len; i++) l.cells[row * l.w + col + i] = i === 0 ? 1 : i === len - 1 ? 3 : 2;
}

const bay = drawn(`
  ....................................................................334455..35.35..........................
  ....................................................................334455..35.35..........................
  ....................................................................334455..35.35..........................
  ....................................................................334455..35.35..........................
  ...............................3445..345............................334455..35.35..........................
  ...............................3445..345............................334455..35.35..........................
  ...............................3445..345............................334455..35.35..........................
  ...............................3445..345.......................LPPPPPPPPPPPPPPPPPPPPPM.....................
  ...............................3445..345.......................QFFFFFFFFFFFFFFFFFFFFFS.....................
  PPPPPPPPPPPPPPPPPPPPPPPPPPPM...3445..345.......................QFFFFFFFFFFFFFFFFFFFFFS.....................
  FeffffffffffffffffffffffffgS...3445..345.......................QnopqnopqFFFFFFFFFFFFFS.....................
  FhiiiiiiiiiiiiiiiiiiiiiiiijS...3445..345.......................QrsstrsstFFFFFFFFFFFFFS.....................
  FhiiiiiiiiiiiiiiiiiiiiiiiijS...3445..345.......................QuvvwuvvwFFFFFFFFnopqFS.....................
  FhiiiiiiiiiiiiiiiiiiiiiiiijS.ABBBBBBBBBBBC.....................QnopqnopqFFFFFFFFrsstFS.....................
  FhiiiiiiiiiiiiiiiiiiiiiiiijS...xyyz..xyz.......................QrsstrsstFFFFFFFFuvvwFS.....................
  FhiiiiiiiiiiiiiiiiiiiiiiiijS...0112..012.......................QuvvwuvvwFFFFFFFFFFFFFS.....................
  FhiiiiiiiiiiiiiiiiiiiiiiiijS...3445..345.......................QFFFFFFFFFFFFFFFFFFFFFS.....................
  FkllllllllllllllllllllllllmS...3445..345.......................QFFFFFFFFFFFFFFFFFFFFFS.....................
  FFFFFFFFFFFFFFFFFFFFFFFFFFFS...3445.ABBBBBBBBBBBC..............NRRRRRRRRRRRRRRRRRRRRRO.....................
  FnopqFFFFFFFFFFFFFFFFFFFFFFS...3445..xyz............................xxyyzz..xz.xz..........................
  FrsstFFFFFFFFFFFFnopqFFFFFDBBBBBBBBBBE12...................ABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBC...
  FuvvwFFFFFFFFFFFFrsstFFFFFIJ...xyyz..x45............................xxyyzz..xz.xz..........................
  FFFFFFFDBBBBBBEFFuvvwFFFFFFS...0112..045............................x0112z..02.02..........................
  FFFDBBBEJJJJJJKFFFFFFFFFFFFS...3445..345.....LPPPPPPPPPPPPPPPPPPM...x3445z..35.35..........................
  FFFIJJJKFFFFFFFFFFFFFFDBBBBBBBBBBBBBC345.....QWXYWXYWXYWXYWXYWXYS...034452..35.35..........................
  FFFFFDBBBBBBBBBEFFFFFFIJJJJJ...xyyz..345.....QZiaZiaZiaZiaZiaZiaS...334455..35.35..........................
  FFFFFIJJJJJJJJDBBBBBBEFFFFFS...0112..345.....QZiaZiaZiaZiaZiaZiaS...334455..35.35..........................
  FFFFFFFFFFFFFFIJJJJJJKFFFFFS...3445..345.....QbcdbcdbcdbcdbcdbcdS...334455..35.35..........................
  BBBBBBBBBBBBBBBBBBBBBBBBEFFS...3445..345.....QFFFFFFFFFFFFFFFFFFS...334455..35.35..........................
  JJJJJJJJJJJJJJJJJJJJJJJJKFFS.ABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBEFFS...334455..35.35..........................
  FFFFFFFFFFFFFFFFFFFFFFFFFFFS...xyyz..xyz.....JJJJJJJJJJJJJJJJKFFS...334455..35.35..........................
  FFFFFFFFFFFFFFFFFFFFFFFFFFFS...0112..012.....QFFFFFFFFFFFFFFFFFFS...334455..35.35..........................

`);

const shaft = { w: 40, h: 78, cells: new Uint8Array(40 * 78) };
pipe(shaft, 1, 3); pipe(shaft, 36, 3);
box(shaft, PANEL, 8, 2, 24, 26); box(shaft, WINDOW, 11, 5, 18, 9); box(shaft, SCREEN, 12, 17, 5, 5); box(shaft, SCREEN, 23, 17, 5, 5);
box(shaft, PANEL, 8, 31, 24, 23); box(shaft, WINDOW, 10, 34, 9, 16); box(shaft, WINDOW, 21, 34, 9, 16);
box(shaft, PANEL, 5, 57, 30, 20); box(shaft, WINDOW, 9, 60, 22, 8); box(shaft, SCREEN, 14, 70, 12, 3);
[[73, 0, 40], [70, 26, 8], [67, 16, 8], [64, 5, 8], [61, 14, 7], [51, 27, 10], [48, 18, 7], [45, 7, 9], [36, 3, 6],
 [36, 12, 8], [33, 23, 9], [27, 2, 6], [24, 10, 7], [21, 20, 8], [18, 29, 9], [14, 21, 6], [11, 11, 8], [8, 21, 16]].forEach(p => platform(shaft, ...p));

const tower = drawn(`
  ................3445................................................334455..35.35..
  ................3445................................................334455..35.35..
  ................3445................................................334455..35.35..
  ................3445................................................334455..35.35..
  ..........LPPPPPPPPPPPPPPPPPPM......................................334455..35.35..
  PPPPPPPPM.QFFFFFFFFFFFFFFFFFFS......................................334455..35.35..
  FFFFFFFFS.QFFFFFFFFFFFFFFFFFFS......................................334455..35.35..
  FFFFFFFFS.QFABBBBBBBBBBBBBCFFS......................................334455..35.35..
  fffffgFFS.QFIJJJJJJJJJJJJJKFFS......................................334455..35.35..
  iiiiijFFS.QFFFFFDBBBBBEFFFFFFS......................................334455..35.35..
  iiiiijFFS.QFFFFFIJJJJJKFFFFFFS......................................334455..35.35..
  iiiiijFFS.NRRRRRRRRRRRRRRRRRRO......................................334455..35.35..
  iiiiijFFS.......xyyz.....ABBBBC.....................................334455..35.35..
  iiiiijFDBBBBBBBBBBBBBBBBBBC.........................................334455..35.35..
  iiiiijFIJ.......xyyz................................................334455..35.35..
  lllllmFFS.......0112...ABC..........................................334455..35.35..
  FFFFFFFFS.......3445........ABC.....................................334455..35.35..
  FFFFFFFFS.......3445................................................334455..35.35..
  RRRRRRRRO.......3445................................................334455..35.35..
  ................3445..........ABC...................................334455..35.35..
  ................3445................................................334455..35.35..
  ................3445................................................334455..35.35..
  ................3445........ABC.....................................334455..35.35..
  ................3445................................................334455..35.35..
  ................3445..........ABBBBBBBBBBBBBBBC.....................334455..35.35..
  ................3445................................................334455..35.35..
  ................3445................................................334455..35.35..
  ................3445.............................ABBBBBBBBBBBBBBBBBC334455AC35.35..
  ................3445................................................334455..35.35..
  ................3445................................................334455..35.35..
  ................3445...............................ABBBC.....ABBBBBC334455AC35.35..
  ................3445............................LPPPPPPPPPPPPPPPPPPPPPPPPPPPM5.35..
  ................3445............................QFFFFFFFFFFFFFFFFFFFFFFFFFFFS5.35..
  ................3445............................QFFDEFegFefffgFefffgFegFDBEFS5.35..
  ................3445............................QFFIKFhjFklllmFklllmFhjFIJKFS5.35..
  ................3445............................QFDEFFhjFFFFFFFFFFFFFhjFFFFFS5.35..
  ................................................QFIKFFhjFefffffffffgFhjFDBEFS5.35..
  ................................................QFFDEFhjFhiiiiiiiiijFhjFIJKFS5.35..
  ................................................QFFIKFhjFhiiiiiiiiijFhjFFFFFS5.35..
  ................................................QFDEFFhjFhiiiiiiiiijFhjFDBEFS5.35..
  ................................................QFIKFFhjFhiiiiiiiiijFhjFIJKFS5.35..
  ................................................QFFDEFhjFhiiiiiiiiijFhjFFFFFS5.35..
  ................................................QFFIKFhjFhiiiiiiiiijFhjFDBEFS5.35..
  ................................................QFDEFFhjFhiiiiiiiiijFhjFIJKFS5.35..
  ................................................QFIKFFhjFhiiiiiiiiijFhjFFFFFS5.35..
  ................................................QFFDEFhjFhiiiiiiiiijFhjFDBEFS5.35..
  ................................................QFFIKFhjFhiiiiiiiiijFhjFIJKFS5.35..
  ................................................QFDEFFhjFhiiiiiiiiijFhjFFFFFS5.35..
  ................................................QFIKFFhjFhiiiiiiiiijFhjFDBEFS5.35..
  ................................................QFFDEFhjFhiiiiiiiiijFhjFIJKFS5.35..
  ................................................QFFIKFhjFhiiiiiiiiijFhjFFFFFS5.35..
  ................................................QFDEFFhjFhiiiiiiiiijFhjFDBEFS5.35..
  ................................................QFIKFFhjFhiiiiiiiiijFhjFIJKFS5.35..
  ................................................QFFDEFhjFhiiiiiiiiijFhjFFFFFS5.35..
  ................................................QFFIKFhjFhiiiiiiiiijFhjFDBEFS5.35..
  ................................................QFDEFFhjFhiiiiiiiiijFhjFIJKFS5.35..
  ................................................QFIKFFhjFhiiiiiiiiijFhjFFFFFS5.35..
  ................................................QFFDEFhjFhiiiiiiiiijFhjFDBEFS5.35..
  ................................................QFFIKFhjFhiiiiiiiiijFhjFIJKFS5.35..
  ................................................QFDEFFhjFhiiiiiiiiijFhjFFFFFS5.35..
  ................................................QFIKFFhjFhiiiiiiiiijFhjFDBEFS5.35..
  ................................................QFFDEFhjFhiiiiiiiiijFhjFIJKFS5.35..
  ................................................QFFIKFhjFhiiiiiiiiijFhjFFFFFS5.35..
  ................................................QFDEFFkmFklllllllllmFkmFDBEFS5.35..
  ................................................QFIKFFFFFFFFFFFFFFFFFFFFIJKFS5.35..
  ................................................NRRRRRRRRRRRRRRRRRRRRRRRRRRRO5.35..
  ....................................................................xxyyzz..x5.35..
  ....................................................................x0112z..05.35..
  ....................................................................x3445z..35.35..
  ....................................................................034452..35.35..

`);
platform(tower, 65, 48, 29);
platform(tower, 7, 12, 15);


// The Restaurant at the End of the Corridor: a long dining room with holes in it.
const diner = { w: 112, h: 36, cells: new Uint8Array(112 * 36) };
box(diner, PANEL, 0, 6, 30, 30); box(diner, WINDOW, 4, 9, 22, 8); box(diner, PANEL, 48, 2, 34, 34); box(diner, WINDOW, 52, 5, 26, 7); box(diner, PANEL, 90, 4, 22, 28); box(diner, WINDOW, 93, 7, 16, 7);
[[28, 0, 18], [24, 6, 9], [20, 17, 8], [28, 32, 14], [21, 34, 8], [26, 50, 8], [22, 72, 16], [17, 60, 9], [12, 73, 8], [29, 60, 10], [29, 76, 12], [18, 90, 22]].forEach(p => platform(diner, ...p));
// A clean white station with half the usual gravity.
const station = { w: 124, h: 40, cells: new Uint8Array(124 * 40) };
box(station, PANEL, 0, 20, 16, 20); box(station, PANEL, 33, 8, 17, 28); box(station, WINDOW, 37, 11, 9, 7); box(station, PANEL, 62, 4, 20, 30); box(station, SCREEN, 66, 17, 12, 4); box(station, PANEL, 102, 4, 22, 28); box(station, WINDOW, 106, 7, 14, 7);
[[32, 0, 14], [27, 20, 8], [22, 33, 7], [30, 36, 10], [25, 52, 6], [18, 46, 6], [14, 60, 9], [28, 66, 12], [21, 80, 8], [14, 90, 7], [26, 92, 9], [20, 106, 18], [9, 74, 8]].forEach(p => platform(station, ...p));
// Three floors of an old red mining ship, joined at alternate ends.
const mine = { w: 96, h: 48, cells: new Uint8Array(96 * 48) };
box(mine, PANEL, 0, 32, 40, 16); box(mine, PANEL, 46, 32, 46, 16); box(mine, SCREEN, 64, 35, 10, 4); box(mine, PANEL, 8, 20, 36, 11); box(mine, PANEL, 48, 20, 40, 11); box(mine, PANEL, 14, 6, 34, 13); box(mine, WINDOW, 18, 8, 16, 5); box(mine, PANEL, 54, 6, 42, 13); box(mine, WINDOW, 72, 8, 18, 5); pipe(mine, 41, 3);
[[42, 0, 20], [42, 24, 16], [42, 44, 14], [42, 62, 26], [38, 84, 8], [34, 88, 8], [30, 66, 20], [30, 46, 16], [30, 26, 16], [30, 6, 16], [26, 0, 7], [22, 5, 8], [18, 14, 18], [18, 36, 16], [18, 56, 10], [18, 70, 26], [37, 30, 6], [25, 52, 5], [13, 40, 6]].forEach(p => platform(mine, ...p));

// A television studio: a spaceship seen from the good side, with a corridor nobody can explain.
const studio = { w: 120, h: 42, cells: new Uint8Array(120 * 42) };
box(studio, PANEL, 0, 14, 20, 28); box(studio, WINDOW, 4, 18, 12, 7); box(studio, PANEL, 31, 12, 36, 24); box(studio, SCREEN, 36, 15, 8, 4); box(studio, SCREEN, 53, 15, 8, 4); box(studio, PANEL, 76, 8, 20, 30); box(studio, WINDOW, 79, 11, 14, 6); box(studio, PANEL, 100, 6, 20, 26); box(studio, WINDOW, 104, 9, 12, 6);
[[36, 0, 18], [32, 19, 8], [28, 10, 8], [32, 31, 34], [26, 27, 8], [22, 38, 10], [22, 52, 10], [28, 67, 7], [33, 76, 14], [27, 86, 9], [21, 76, 9], [16, 64, 9], [16, 87, 9], [22, 100, 20], [37, 58, 12]].forEach(p => platform(studio, ...p));
// A city of the future, where nobody has used the stairs for years.
const future = { w: 102, h: 58, cells: new Uint8Array(102 * 58) };
box(future, PANEL, 0, 38, 24, 20); box(future, WINDOW, 4, 41, 15, 6); box(future, PANEL, 47, 26, 34, 22); box(future, SCREEN, 52, 29, 9, 3); box(future, WINDOW, 66, 40, 12, 5); box(future, PANEL, 26, 12, 24, 20); box(future, WINDOW, 30, 15, 15, 5); box(future, PANEL, 78, 4, 24, 28); box(future, WINDOW, 82, 7, 16, 5);
[[52, 0, 20], [48, 22, 8], [52, 32, 16], [46, 58, 9], [38, 48, 14], [34, 64, 11], [38, 78, 12], [24, 76, 20], [20, 62, 10], [24, 44, 13], [28, 30, 10], [24, 14, 12], [10, 18, 16], [15, 38, 10], [11, 52, 13], [16, 68, 9], [15, 82, 20]].forEach(p => platform(future, ...p));
// The desert, some time in 1953. Shot in one afternoon.
const desert = { w: 118, h: 40, cells: new Uint8Array(118 * 40) };
box(desert, PANEL, 30, 18, 18, 18); box(desert, SCREEN, 34, 21, 10, 4); box(desert, PANEL, 66, 10, 22, 26); box(desert, WINDOW, 70, 13, 14, 5); box(desert, PANEL, 100, 6, 18, 28); box(desert, SCREEN, 105, 9, 8, 4);
[[34, 0, 20], [30, 22, 8], [34, 32, 15], [28, 38, 8], [30, 66, 15], [25, 58, 8], [21, 70, 11], [25, 84, 8], [32, 83, 11], [19, 100, 18], [15, 85, 10], [16, 54, 11], [12, 40, 9]].forEach(p => platform(desert, ...p));

// What passes the windows: [thing, speed, starting point, height, size].
// crushers slam down on a beat; tubes swallow you at one ledge and spit you out at another: [column, row, column, row].
const ALL = { toasters: [], guides: [], towels: [], buttons: [], fish: [], guests: [], lifts: [], springs: [], zaps: [], belts: [], crushers: [], tubes: [], drift: [], gravity: 1 };
return [
  { name: 'A New Hog', episode: 'Episode IV', song: 'lounge', theme: 0, wall: 'hall', ...bay, start: [3, 28], goal: [100, 20],
    enemies: [['trooper', 11, 25], ['trooper', 40, 29], ['trooper', 30, 24], ['trooper', 43, 18], ['dribble', 70, 20], ['dribble', 84, 20], ['trooper', 93, 20]],
    lifts: [{ col: 49, row: 19, to: [56, 19], len: 3, period: 5 }],
    springs: [[33, 29]],
    zaps: [{ col: 47, row: 29, on: 1.2, off: 1.6 }, { col: 77, row: 20, on: 1.2, off: 1.5, phase: 0.8 }, { col: 89, row: 20, on: 1.2, off: 1.5 }],
    checkpoints: [[38, 18], [62, 20]],
    stars: [[4, 21], [60, 27], [35, 11]],
    toasters: [[13, 28]], guides: [[18, 26], [74, 20]], towels: [[46, 18]], guests: [['skitter', 8, 28]], drift: [['towel', 30, 300, 84, 1.9], ['camper', 34, 1050, 52, 1.5]],
    hints: [[7, 35, 'Arrows or A D to run'], [21, 35, 'Space to jump. Again in the air for jets'], [42, 29, 'Stormcluckers never hit anything'], [66, 20, 'Do not lick the laser swords']] },
  { name: 'The Empire Strikes Bacon', episode: 'Episode V', song: 'spy', theme: 1, wall: 'hall', ...shaft, start: [4, 73], goal: [34, 8],
    enemies: [['trooper', 20, 73], ['egg', 31, 73], ['egg', 19, 67], ['trooper', 31, 51], ['trooper', 14, 45], ['egg', 27, 33], ['trooper', 13, 24], ['egg', 24, 21], ['egg', 15, 11], ['trooper', 27, 8]],
    lifts: [{ col: 23, row: 61, to: [23, 51], len: 3, period: 7 }, { col: 9, row: 30, to: [20, 30], len: 3, period: 6 }],
    springs: [[8, 45]],
    zaps: [{ col: 21, row: 48, on: 1.1, off: 1.6 }, { col: 27, row: 33, on: 1.1, off: 1.6, phase: 1 }, { col: 30, row: 8, on: 1.3, off: 1.5 }],
    checkpoints: [[6, 64], [12, 45], [31, 18]],
    stars: [[37, 66], [4, 32], [37, 13]],
    guides: [[17, 61], [24, 14]], guests: [['melvin', 25, 73]], crimson: true,
    hints: [[8, 73, 'The way out is up'], [10, 45, 'Springs: boing'], [30, 18, 'In space, no one can hear you oink']] },
  { name: 'The Phantom Menu', episode: 'Episode I', song: 'swing', theme: 3, wall: 'hall', ...diner, start: [3, 28], goal: [107, 18],
    enemies: [['egg', 40, 28], ['dribble', 38, 21], ['dribble', 54, 26], ['egg', 80, 22], ['dribble', 81, 29], ['egg', 99, 18]],
    lifts: [{ col: 18, row: 28, to: [29, 28], len: 3, period: 6 }, { col: 59, row: 26, to: [68, 22], len: 3, period: 6 }],
    springs: [[86, 29]],
    zaps: [{ col: 43, row: 28, on: 1.2, off: 1.6 }, { col: 103, row: 18, on: 1.2, off: 1.5 }],
    checkpoints: [[34, 28], [74, 22]],
    stars: [[21, 17], [77, 9], [62, 27]],
    guides: [[10, 24], [83, 29]], towels: [[36, 21]], fish: [[64, 17]], guests: [['cat', 13, 28]], drift: [['whale', 34, 200, 60, 1.5], ['petunias', 34, 420, 90, 1.7]],
    hints: [[7, 28, 'Please wait to be seated'], [52, 26, 'Mind the supernova']] },
  { name: 'Attack of the Scones', episode: 'Episode II', song: 'waltz', theme: 4, wall: 'space', ...station, start: [3, 32], goal: [120, 20], gravity: 0.5,
    enemies: [['dribble', 42, 30], ['dribble', 64, 14], ['egg', 74, 28], ['dribble', 96, 26], ['egg', 114, 20]],
    zaps: [{ col: 69, row: 28, on: 1.2, off: 1.6 }, { col: 110, row: 20, on: 1.2, off: 1.5 }],
    checkpoints: [[38, 30], [94, 26]],
    stars: [[36, 18], [77, 5], [83, 17]],
    guides: [[23, 27], [93, 14]], towels: [[55, 25]], buttons: [[76, 28]], wheel: true, drift: [['monolith', 19, 700, 50, 1.6]],
    hints: [[7, 32, 'Gravity: half price today'], [42, 30, 'Pod bay doors: knock first'], [74, 28, 'Improbability drive.\nPlease do not press', 'red']] },
  { name: 'Revenge of the Swill', episode: 'Episode III', song: 'dub', theme: 5, wall: 'hall', ...mine, start: [3, 42], goal: [92, 18],
    enemies: [['trooper', 14, 42], ['trooper', 72, 42], ['egg', 74, 30], ['trooper', 34, 30], ['trooper', 18, 30], ['egg', 24, 18], ['trooper', 60, 18], ['trooper', 84, 18]],
    belts: [[24, 42, -1], [62, 42, 1], [46, 30, 1], [36, 18, -1]],
    zaps: [{ col: 53, row: 42, on: 1.2, off: 1.6 }, { col: 12, row: 30, on: 1.1, off: 1.6 }, { col: 78, row: 18, on: 1.2, off: 1.5 }],
    checkpoints: [[46, 42], [83, 30], [7, 22]],
    stars: [[33, 34], [54, 22], [43, 10]],
    guides: [[92, 34], [63, 18]], guests: [['crouton', 8, 42], ['skitter', 24, 18]], drift: [['greenfly', 48, 500, 66, 1.5]],
    hints: [[30, 42, 'Conveyor belts: exercise for the lazy'], [78, 42, 'All stairs out of order since the last ice age']] },
  { name: 'The Farce Awakens', episode: 'Episode VII', song: 'quest', theme: 6, wall: 'studio', ...studio, start: [3, 36], goal: [115, 22],
    enemies: [['trooper', 23, 32], ['trooper', 60, 32], ['egg', 57, 22], ['trooper', 83, 33], ['dribble', 80, 21], ['trooper', 108, 22]],
    crushers: [{ col: 39, row: 32 }, { col: 45, row: 32, phase: 0.8 }, { col: 51, row: 32, phase: 1.6 }],
    springs: [[89, 27]], checkpoints: [[35, 32], [78, 33]],
    zaps: [{ col: 104, row: 22, on: 1.2, off: 1.6 }],
    stars: [[13, 24], [64, 36], [91, 11]],
    guides: [[27, 26], [68, 16]], guests: [['sirloin', 9, 36]], drift: [['cardplanet', 12, 300, 70, 1.6]],
    hints: [[6, 36, 'Quiet please.\nSaving the galaxy'], [48, 32, "Chompers. We do not\nknow either", "warn"]] },
  { name: 'The Last Delivery', episode: 'Episode VIII', song: 'parcel', theme: 7, wall: 'city', ...future, start: [3, 52], goal: [97, 15],
    enemies: [['trooper', 26, 48], ['egg', 40, 52], ['trooper', 57, 38], ['dribble', 70, 34], ['egg', 84, 24], ['trooper', 51, 24], ['dribble', 19, 24], ['trooper', 59, 11], ['trooper', 89, 15]],
    tubes: [[46, 52, 50, 38], [88, 38, 93, 24], [15, 24, 21, 10]],
    checkpoints: [[53, 38], [79, 24], [30, 10]],
    zaps: [{ col: 65, row: 20, on: 1.2, off: 1.6 }, { col: 44, row: 15, on: 1.1, off: 1.6 }],
    stars: [[64, 42], [92, 34], [72, 12]],
    guides: [[71, 34], [32, 28]], towels: [[35, 28]], guests: [['spanner', 9, 52], ['jar', 48, 24]], drift: [['parcelship', 40, 500, 80, 1.5]],
    hints: [[14, 52, 'We deliver. Eventually'], [41, 52, 'Pneumatic tube.\nKeep trotters inside'], [86, 15, 'Sign here']] },
  { name: 'The Rise of Skyporker', episode: 'Episode IX', song: 'saucer', theme: 8, wall: 'desert', mono: true, saucers: true, giant: true, ...desert, start: [3, 34], goal: [113, 19],
    enemies: [['trooper', 14, 34], ['egg', 43, 34], ['trooper', 75, 30], ['trooper', 73, 21], ['egg', 90, 32], ['dribble', 60, 16], ['trooper', 107, 19]],
    lifts: [{ col: 49, row: 31, to: [60, 31], len: 4, period: 7 }, { col: 95, row: 30, to: [95, 19], len: 4, period: 7 }],
    checkpoints: [[34, 34], [86, 32]],
    zaps: [{ col: 78, row: 30, on: 1.2, off: 1.6 }, { col: 104, row: 19, on: 1.2, off: 1.5 }],
    stars: [[26, 24], [43, 8], [90, 10]],
    guides: [[42, 28], [57, 16]], towels: [[62, 25]], guests: [['faye', 9, 34]], drift: [['saucer', 34, 200, 78, 1.3], ['saucer', 26, 900, 50, 1]],
    hints: [[6, 34, 'It came from the coop!'], [46, 34, 'Saucers. Mind the strings'], [71, 30, 'Science done here']] },
  { name: 'Return of the Jowl', episode: 'Episode VI', song: 'boss', theme: 2, wall: 'city', ...tower, start: [61, 65], goal: [14, 7],
    enemies: [['trooper', 55, 65], ['trooper', 69, 65], ['dribble', 60, 27], ['egg', 53, 27], ['trooper', 63, 30], ['trooper', 42, 24], ['dribble', 35, 24], ['trooper', 20, 13], ['egg', 12, 13], ['dribble', 19, 9], ['lord', 23, 7]],
    lifts: [{ col: 58, row: 62, to: [58, 44], len: 4, period: 9 }, { col: 64, row: 34, to: [64, 50], len: 4, period: 9 }],
    springs: [[74, 65]],
    zaps: [{ col: 57, row: 27, on: 1.1, off: 1.5 }, { col: 39, row: 24, on: 1.2, off: 1.4 }, { col: 16, row: 13, on: 1.2, off: 1.4 }],
    checkpoints: [[52, 30], [45, 24], [25, 13]],
    stars: [[63, 40], [75, 24], [3, 10]],
    guides: [[31, 19], [9, 13]], towels: [[29, 16]], fleet: true, drift: [['toast', 41, 300, 10, 3]],
    hints: [[63, 65, 'Take the lifts or the ledges'], [55, 27, 'Mind the gap. The gap minds you']] },
].map(l => ({ ...ALL, ...l }));
})();
