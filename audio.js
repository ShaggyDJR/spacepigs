// Sound: everything is synthesised, no samples.
const Sound = (() => {
'use strict';
let ac = null, master, music, player, noiseBuf, muted = false, song = null, wait = 0, born = 0, ticking = 0, early = null;

// Call this from every key press, tap and click. A finger only counts once it lifts, and audio made before then can stay silent on phones.
function start() {
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  if (ac) {
    if (ac.state === 'running') return;
    if (performance.now() - born < 1500) { ac.resume(); return; }
    ac.close().catch(() => {});                          // stuck: build it again
  }
  ac = new AudioContext({ latencyHint: matchMedia('(hover: none) and (pointer: coarse)').matches ? 0.08 : 'interactive' }); born   // phones crackle without a longer run-up = performance.now(); ac.resume();
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
  music = ac.createGain(); music.gain.value = MUSIC; music.connect(master); player = new Music.Player(ac, music);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  player.play(song, wait); ticking = ticking || setInterval(() => player.tick(), 60);
  if (early && born - early[1] < 1000) play(early[0]); early = null;
}
function envelope(node, out, t, dur, vol) {
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  node.connect(g); g.connect(out); node.start(t); node.stop(t + dur);
}
function tone(f0, f1, dur, vol, type = 'square', delay = 0, out = master) {
  const t = ac.currentTime + delay, o = ac.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  envelope(o, out, t, dur, vol);
}
function hiss(dur, freq, vol, delay = 0, out = master) {
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; s.connect(f);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.connect(g); g.connect(out); s.start(t); s.stop(t + dur);
}
const effects = {
  jump: () => tone(190, 520, 0.16, 0.16),
  boost: () => { hiss(0.32, 900, 0.5); tone(120, 340, 0.28, 0.14, 'sawtooth'); },
  land: () => hiss(0.07, 320, 0.4),
  skid: () => hiss(0.16, 1900, 0.16),
  truffle: () => { tone(880, 890, 0.07, 0.13); tone(1320, 1330, 0.16, 0.13, 'square', 0.06); },
  star: () => [660, 880, 1100, 1480].forEach((f, i) => tone(f, f * 1.01, 0.2, 0.14, 'triangle', i * 0.07)),
  stomp: () => { tone(420, 70, 0.2, 0.26); hiss(0.12, 700, 0.5); },
  snort: () => { tone(150, 95, 0.12, 0.13, 'sawtooth'); tone(170, 90, 0.14, 0.13, 'sawtooth', 0.14); },
  hurt: () => { tone(700, 180, 0.28, 0.22, 'sawtooth'); hiss(0.2, 1200, 0.3); },
  spring: () => tone(160, 1100, 0.3, 0.2, 'triangle'),
  checkpoint: () => [520, 780, 1040].forEach((f, i) => tone(f, f, 0.16, 0.12, 'square', i * 0.09)),
  fall: () => tone(500, 60, 0.6, 0.2, 'triangle'),
  clear: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.24, 0.16, 'square', i * 0.11)),
  pew: () => tone(1500, 260, 0.13, 0.045, 'sawtooth'),
  cluck: () => { tone(520, 760, 0.06, 0.12, 'sawtooth'); tone(700, 420, 0.1, 0.12, 'sawtooth', 0.08); tone(900, 1300, 0.16, 0.13, 'sawtooth', 0.2); },
  egg: () => [0, 0.16, 0.32, 0.48].forEach((d, i) => tone(i === 3 ? 330 : 230 + i * 24, 200, 0.14, 0.1, 'square', d)),
  splat: () => { hiss(0.22, 500, 0.6); tone(260, 60, 0.2, 0.2); },
  purr: () => { for (let i = 0; i < 7; i++) tone(330 + i % 2 * 60, 300, 0.05, 0.09, 'triangle', i * 0.055); },
  squeak: () => tone(900, 1700, 0.14, 0.12, 'triangle'),
  beam: () => { for (let i = 0; i < 16; i++) tone(700 + i * 90 + (i % 3) * 180, 1300 + i * 70, 0.2, 0.04, 'sine', i * 0.055); hiss(1, 3800, 0.1); },
  bonk: () => { tone(180, 60, 0.3, 0.3); hiss(0.15, 400, 0.6); tone(620, 900, 0.1, 0.1, 'sawtooth', 0.1); },
  breath: () => { hiss(0.8, 620, 0.35); hiss(0.9, 380, 0.4, 1); },
  ding: () => { tone(2093, 2093, 0.5, 0.12, 'sine'); tone(4186, 4186, 0.3, 0.05, 'sine'); },
  alarm: () => { for (let i = 0; i < 3; i++) tone(420, 820, 0.32, 0.09, 'sawtooth', i * 0.4); },
  locked: () => { tone(160, 150, 0.14, 0.18); tone(120, 110, 0.24, 0.18, 'square', 0.16); },
  // Strauss, 1896: three long notes and a great deal of confidence.
  sunrise: () => { duck(4); const n = (f, d, t, v) => { tone(f, f, d, v, 'sawtooth', t); tone(f / 2, f / 2, d, v, 'triangle', t); }; n(262, 0.9, 0, 0.09); n(392, 0.9, 0.55, 0.1); n(523, 1.1, 1.1, 0.12); for (const f of [523, 659, 784]) n(f, 0.4, 1.75, 0.07); for (const f of [523, 622, 784]) n(f, 1.6, 1.95, 0.08); for (let i = 0; i < 6; i++) tone(i % 2 ? 98 : 131, 60, 0.2, 0.3, 'sine', 2.4 + i * 0.17); },
  fanfare: () => { duck(2.4); const n = (f, d, t) => { for (const k of [1, 1.26, 1.5]) tone(f * k, f * k, d, 0.06, 'sawtooth', t); }; n(349, 0.14, 0); n(349, 0.14, 0.16); n(349, 0.14, 0.32); n(466, 0.6, 0.48); n(392, 0.16, 1.1); n(440, 0.16, 1.28); n(523, 1, 1.46); hiss(0.5, 5000, 0.2, 1.46); },
  tape: () => { hiss(0.12, 200, 0.7); tone(90, 60, 0.12, 0.3); hiss(4.4, 5200, 0.05, 0.1); tone(59, 60, 4, 0.05, 'sawtooth', 0.1); hiss(0.5, 1800, 0.25, 0.15); },
  crush: () => { tone(110, 40, 0.22, 0.3); hiss(0.18, 300, 0.7); tone(900, 500, 0.08, 0.05, 'square', 0.02); },
  tube: () => { tone(160, 1300, 0.5, 0.12, 'triangle'); hiss(0.8, 1500, 0.35); },
  pop: () => { tone(300, 1100, 0.07, 0.2, 'triangle'); hiss(0.08, 1800, 0.3); },
  warp: () => { duck(2.6); tone(70, 420, 0.8, 0.12, 'sawtooth'); tone(140, 900, 0.8, 0.12, 'sawtooth', 0.8); tone(280, 2400, 1.3, 0.1, 'sawtooth', 1.6); hiss(3, 1400, 0.3); },
  menu: () => tone
(440, 660, 0.09, 0.12),
};
function play(name) {
  if (!ac) { early = [name, performance.now()]; return; }       // asked for as a finger lands; start() plays it as the finger lifts
  if (!muted && effects[name]) effects[name](); }

// The tunes are in music.js.
const MUSIC = 0.8;
function duck(seconds) { const g = music.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(MUSIC * 0.35, t, 0.12); g.setTargetAtTime(MUSIC, t + seconds, 0.5); }
// Everyone aboard talks in burbles, each at their own pitch.
function babble(pitch, letters) { if (ac && !muted) for (let i = 0; i < Math.min(14, letters / 4); i++) { const f = pitch * (0.85 + Math.random() * 0.4); tone(f, f * (0.8 + Math.random() * 0.4), 0.07, 0.05, 'triangle', i * 0.075); } }
return {
  start, play, babble, sleep(on) { if (ac) { on ? ac.suspend() : ac.resume(); born = performance.now(); } },
  setSong(name, delay = 0) { song = name; wait = delay; if (player) player.play(name, delay); },
  toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
  get muted() { return muted; },
  get running() { return !!ac && ac.state === 'running'; },
};
})();
