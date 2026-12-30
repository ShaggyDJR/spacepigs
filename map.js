// The numbered tiles that levels are made of.
const Art = (() => {
'use strict';
// What each tile number is.
const isPlatform = t => t >= 1 && t <= 5;
const isPanel = t => t >= 6 && t <= 30;                  // 9-11 are the painted shadows under platforms
const isWindow = t => t >= 31 && t <= 39;
const isScreen = t => t >= 40 && t <= 49;
const isPipe = t => t >= 50;

// Repeatable random numbers, so a level is built the same way every time.
function hash(x, y, s = 0) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 1, 1274126177);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
return { isPlatform, isPanel, isWindow, isScreen, isPipe, hash };
})();
