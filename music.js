// Music: a small make-believe band and the tunes it plays. Everything is synthesised; all tunes are original.
const Music = (() => {
'use strict';
const freq = n => 440 * 2 ** ((n - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
// 'A4/1.5 r/.5' is an A for a beat and a half, then half a beat of rest.
const tune = s => { let at = 0; return s.split(' ').map(w => { const [n, d] = w.split('/'), o = { at, d: +d, n: n === 'r' ? null : midi(n) }; at += o.d; return o; }).filter(o => o.n !== null); };
const notes = s => s.split(' ').map(midi);

// ---- The band ------------------------------------------------------------------------------------
// The echo of the room is by far the most work, so every tune shares one, and phones get a shorter one.
const rooms = new WeakMap(), small = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
function roomFor(ac, out) {
  let r = rooms.get(ac); if (r) return r;
  const n = Math.floor(ac.sampleRate * (small ? 1.2 : 2.4)), ir = ac.createBuffer(2, n, ac.sampleRate), wet = ac.createConvolver(), warm = ac.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 3200;
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** (small ? 2 : 3.2); } wet.buffer = ir; warm.connect(wet); wet.connect(out);
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  rooms.set(ac, r = { echo: warm, noise }); return r;
}
class Band {
  constructor(ac, out, room = 0.25, vol = 1) {
    const r = roomFor(ac, out); this.ac = ac; this.ringing = []; this.noise = r.noise;
    this.out = ac.createGain(); this.out.gain.value = vol; this.out.connect(out);
    this.send = ac.createGain(); this.send.gain.value = room * vol; this.send.connect(r.echo);
  }
  // A gain that swells over a, holds until d and fades over r. pan: -1 left to 1 right.
  env(t, a, d, r, v, pan = 0, wet = 1) {
    const g = this.ac.createGain(), p = this.ac.createStereoPanner(); p.pan.value = pan; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d)); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, d) + r);
    const parts = [t + Math.max(a, d) + r + 0.1, g, p]; this.ringing.push(parts);
    g.connect(p); p.connect(this.out); if (wet) { const s = this.ac.createGain(); s.gain.value = wet; p.connect(s); s.connect(this.send); parts.push(s); } return g;
  }
  sweep(now) { this.ringing = this.ringing.filter(([end, ...parts]) => end > now || parts.forEach(n => n.disconnect())); }   // finished notes still cost work until unplugged
  pluck(t, a, d, v, pan, wet) { const g = this.env(t, a, a, d, v, pan, wet); return g; }
  osc(type, f, t, end, to, cents = 0) { const o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = cents; o.connect(to); o.start(t); o.stop(end); return o; }
  low(f, to, q = 0.6) { const b = this.ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
  fm(f, ratio, depth, decay, t, end, to) { const g = this.ac.createGain(), c = this.osc('sine', f, t, end, to); g.gain.setValueAtTime(f * depth, t); g.gain.exponentialRampToValueAtTime(0.01, t + decay); g.connect(c.frequency); this.osc('sine', f * ratio, t, end, g); }
  keys(n, t, d, v = 1, pan = -0.2) { const f = freq(n), g = this.pluck(t, 0.004, Math.min(1.6, d + 0.35), 0.085 * v, pan, 0.8); this.fm(f, 1, 1.3 * v, 0.5, t, t + 2.2, g); this.fm(f, 7, 0.35 * v, 0.09, t, t + 0.5, g); }
  vibes(n, t, d, v = 1, pan = 0.25) { const f = freq(n), g = this.pluck(t, 0.003, d + 0.9, 0.12 * v, pan, 1.3), trem = this.ac.createGain(), k = this.ac.createGain(); trem.gain.value = 0.8; trem.connect(g); k.gain.value = 0.2; k.connect(trem.gain); this.osc('sine', 5.2, t, t + d + 1.1, k); this.osc('sine', f, t, t + d + 1.1, trem); const h = this.pluck(t, 0.002, 0.16, 0.035 * v, pan, 1); this.osc('sine', f * 4, t, t + 0.2, h); }
  bass(n, t, d, v = 1) { const f = freq(n), g = this.env(t, 0.008, d * 0.75, 0.12, 0.125 * v, 0, 0.12), l = this.low(520, g); this.osc('triangle', f, t, t + d + 0.2, l); this.osc('sine', f, t, t + d + 0.2, l); }
  tuba(n, t, d, v = 1, pan = -0.15) { const f = freq(n), g = this.env(t, 0.03, d * 0.65, 0.12, 0.17 * v, pan, 0.4), l = this.low(420, g, 1.8); l.frequency.setValueAtTime(220, t); l.frequency.linearRampToValueAtTime(820, t + 0.05); l.frequency.linearRampToValueAtTime(400, t + d); const s = this.osc('sawtooth', f * 0.96, t, t + d + 0.2, l); s.frequency.linearRampToValueAtTime(f, t + 0.04); this.osc('triangle', f, t, t + d + 0.2, g); }
  // The tuba steps forward: a whole line, down a couple of octaves, with a little wobble on the long notes.
  solo(line, t0, beat, v = 1, down = 24) {
    for (const m of line) { const t = t0 + m.at * beat, d = m.d * beat, f = freq(m.n - down), g = this.env(t, 0.035, d * 0.82, 0.13, 0.095 * v, 0.15, 0.7), l = this.low(600, g, 1.6); l.frequency.setValueAtTime(260, t); l.frequency.linearRampToValueAtTime(1150, t + 0.06); l.frequency.linearRampToValueAtTime(560, t + d);
      const s = this.osc('sawtooth', f, t, t + d + 0.2, l), u = this.osc('triangle', f, t, t + d + 0.2, g); if (d > 0.6) { const k = this.ac.createGain(); k.gain.setValueAtTime(0, t + 0.25); k.gain.linearRampToValueAtTime(14, t + 0.6); k.connect(s.detune); k.connect(u.detune); this.osc('sine', 5, t, t + d + 0.2, k); } }
  }
  brass(n, t, d, v = 1, pan = 0.15) { const f = freq(n), g = this.env(t, 0.035, d * 0.8, 0.14, 0.062 * v, pan, 0.8), l = this.low(700, g, 0.9); l.frequency.setValueAtTime(500, t); l.frequency.linearRampToValueAtTime(2300, t + 0.07); l.frequency.linearRampToValueAtTime(1300, t + d); for (const c of [-7, 6]) this.osc('sawtooth', f, t, t + d + 0.3, l, c); }
  strings(ns, t, d, v = 1) { for (const [i, n] of ns.entries()) { const g = this.env(t, Math.min(0.5, d * 0.3), d * 0.9, 0.7, 0.026 * v, (i / Math.max(1, ns.length - 1) - 0.5) * 0.9, 1.2), l = this.low(1250, g); for (const c of [-9, 8]) this.osc('sawtooth', freq(n), t, t + d + 0.9, l, c); } }
  pizz(n, t, v = 1, pan = 0) { const g = this.pluck(t, 0.003, 0.32, 0.16 * v, pan, 1), l = this.low(1700, g); this.osc('triangle', freq(n), t, t + 0.4, l); }
  harp(n, t, v = 1, pan = 0.35) { const g = this.pluck(t, 0.003, 1.3, 0.09 * v, pan, 1.4); this.fm(freq(n), 2, 0.5, 0.25, t, t + 1.4, g); }
  organ(ns, t, d, v = 1) { for (const n of ns) { const g = this.env(t, 0.01, d, 0.06, 0.045 * v, -0.3, 1.1), f = freq(n); this.osc('sine', f, t, t + d + 0.1, g); this.osc('sine', f * 2, t, t + d + 0.1, g, 4); } }
  // The theremin glides from note to note and cannot hold still.
  theremin(line, t0, beat, v = 1) {
    if (!line.length) return; const end = t0 + (line[line.length - 1].at + line[line.length - 1].d) * beat, g = this.env(t0 + line[0].at * beat, 0.09, end - t0 - line[0].at * beat - 0.12, 0.3, 0.085 * v, 0.1, 1.5), l = this.low(2400, g), o = this.osc('sine', freq(line[0].n), t0 + line[0].at * beat, end + 0.3, l), o2 = this.osc('triangle', freq(line[0].n), t0 + line[0].at * beat, end + 0.3, l), k = this.ac.createGain(); k.gain.value = 16; k.connect(o.detune); k.connect(o2.detune); this.osc('sine', 5.6, t0, end + 0.3, k);
    for (const m of line.slice(1)) for (const x of [o, o2]) x.frequency.setTargetAtTime(freq(m.n), t0 + m.at * beat - 0.02, 0.035);
  }
  hiss(t, d, type, f, v, pan = 0, wet = 0.3) { const s = this.ac.createBufferSource(), b = this.ac.createBiquadFilter(), g = this.pluck(t, 0.002, d, v, pan, wet); s.buffer = this.noise; b.type = type; b.frequency.value = f; s.connect(b); b.connect(g); s.start(t, Math.random() * 0.6); s.stop(t + d + 0.05); }
  kick(t, v = 1) { const g = this.pluck(t, 0.002, 0.22, 0.42 * v, 0, 0.05), o = this.osc('sine', 105, t, t + 0.3, g); o.frequency.exponentialRampToValueAtTime(46, t + 0.1); }
  brush(t, v = 1) { this.hiss(t, 0.17, 'bandpass', 2300, 0.11 * v, 0.1); }
  shaker(t, v = 1) { this.hiss(t, 0.05, 'highpass', 6500, 0.045 * v, 0.4); }
  ride(t, v = 1) { this.hiss(t, 0.3, 'highpass', 8200, 0.04 * v, -0.35); }
  rim(t, v = 1) { const g = this.pluck(t, 0.001, 0.05, 0.12 * v, -0.3, 0.7); this.osc('triangle', 1650, t, t + 0.08, g); }
  timp(n, t, v = 1) { const g = this.pluck(t, 0.004, 0.8, 0.34 * v, 0, 1), o = this.osc('sine', freq(n) * 1.06, t, t + 0.9, g); o.frequency.exponentialRampToValueAtTime(freq(n), t + 0.08); this.hiss(t, 0.05, 'lowpass', 500, 0.2 * v); }
  stop(t) { for (const g of [this.out, this.send]) { g.gain.setTargetAtTime(0, t, 0.22); setTimeout(() => g.disconnect(), 1500); } }
}

// ---- The tunes -----------------------------------------------------------------------------------
// bar(band, n, t, b) plays bar n starting at time t, with beats b seconds long. vol evens out their loudness.
const swing = x => Math.floor(x) + (x % 1 ? 0.64 : 0);
const seq = (lines, play) => (B, n, t, b) => { const l = lines[n % lines.length]; if (l) for (const m of tune(l)) play(B, m.n, t + m.at * b, m.d * b); };
const TUNES = {
  // Title: a strut for a very small parade.
  parade: (() => {
    const chords = ['F4 A4 C5', 'F4 A4 Eb5', 'F4 Bb4 D5', 'F4 Bb4 Db5', 'F4 A4 C5', 'F#4 A4 C5', 'F4 G4 B4', 'E4 Bb4 C5'].map(notes), low = [['F2', 'C2'], ['F2', 'C2'], ['Bb1', 'F2'], ['Bb1', 'F2'], ['F2', 'C2'], ['D2', 'A1'], ['G1', 'D2'], ['C2', 'G1']].map(a => a.map(midi));
    const lead = seq(['C5/1 A4/.67 C5/.33 F5/2', 'Eb5/1 C5/.67 A4/.33 F4/2', 'D5/.67 D5/.33 F5/1 Bb5/1 A5/1', 'Ab5/.67 F5/.33 Db5/1 Bb4/2', 'C5/.67 F5/.33 A5/1 G5/1 F5/1', 'F#5/.67 D5/.33 C5/1 A4/2', 'B4/.67 D5/.33 F5/1 E5/1 D5/1', 'C5/2 E5/.67 D5/.33 C5/1'], (B, n, t, d) => B.brass(n, t, d, 1.15)), low2 = ['r/3 F2/.33 G2/.33 A2/.34', 'r/2 C3/.67 A2/.33 F2/1', 'r/3 Bb2/.33 C3/.33 D3/.34', 'r/2 Db3/.67 Bb2/.33 F2/1', 'r/3 A2/.33 C3/.33 F3/.34', 'r/2 D3/.67 C3/.33 A2/1', 'r/3 B2/.33 D3/.33 F3/.34', 'C3/.67 Bb2/.33 A2/.67 G2/.33 E2/1 C2/1'].map(tune), big = ['F4/1 C4/.67 F4/.33 A4/2', 'A4/.67 G4/.33 F4/1 Eb4/2', 'D4/1 F4/.67 Bb4/.33 D5/2', 'Db5/1 Bb4/1 F4/2', 'A4/.67 C5/.33 F5/1 C5/1 A4/1', 'F#4/1 A4/1 D5/2', 'B4/.67 G4/.33 D4/1 F4/1 G4/1', 'E4/1 G4/1 C5/1 C4/1'].map(tune);
    return { bpm: 112, beats: 4, room: 0.3, vol: 1.35, bar(B, n, t, b) {
      const i = n % 8, c = chords[i], l = low[i], round = Math.floor(n / 8) % 3; B.tuba(l[0], t, b, 1); B.tuba(l[1], t + 2 * b, b, 0.9); for (const x of [1, 3]) { for (const q of c) B.pizz(q, t + x * b, 0.5, -0.3); B.brush(t + x * b, 0.9); } for (let x = 0; x < 4; x++) B.shaker(t + swing(x + 0.5) * b, 0.8); B.kick(t, 0.6); B.kick(t + 2 * b, 0.5); if (round !== 1) for (const m of low2[i]) B.tuba(m.n, t + m.at * b, m.d * b, 0.8, 0.35);
      if (round === 0) lead(B, n, t, b); else if (round === 1) { B.solo(big[i], t, b, 1.05); for (const [x, q] of [[2.67, 1], [3, 2]]) B.vibes(c[q] + 12, t + x * b, b * 0.6, 0.6); } else { lead(B, n, t, b); if (i % 2) for (const [x, q] of [[2, 0], [2.33, 1], [2.67, 2]]) B.vibes(c[q] + 12, t + x * b, b * 0.4, 0.7); }
    } };
  })(),
  // Cargo bay: a bossa for people who are supposed to be loading something.
  lounge: (() => {
    const F = 'A3 C4 E4 G4', G = 'Bb3 D4 F4 A4', C = 'Bb3 D4 E4 A4', A = 'G3 C4 E4 B4', D = 'F#3 C4 E4 A4', Bb = 'A3 D4 F4 C5', Bm = 'Ab3 Db4 F4 C5';
    const chords = [F, F, G, C, A, D, G, C, F, F, G, C, Bb, Bm, F, C].map(notes), roots = ['F2', 'F2', 'G2', 'C2', 'A2', 'D2', 'G2', 'C2', 'F2', 'F2', 'G2', 'C2', 'Bb1', 'Bb1', 'F2', 'C2'].map(midi);
    const lead = ['A4/1.5 C5/.5 E5/2', 'D5/.5 C5/1.5 A4/2', 'Bb4/1.5 D5/.5 F5/2', 'E5/.5 D5/1.5 Bb4/2', 'C5/1.5 E5/.5 G5/2', 'F#5/.5 A5/1.5 D5/2', 'D5/1 Bb4/1 G4/2', 'E4/3 r/1', 'A4/1.5 C5/.5 E5/2', 'G5/.5 E5/1.5 C5/2', 'D5/1.5 F5/.5 A5/2', 'G5/.5 E5/1.5 Bb4/2', 'D5/1 F5/1 A5/2', 'Ab5/1 F5/1 Db5/2', 'C5/1.5 A4/.5 F4/2', 'r/4'].map(tune);
    return { bpm: 116, beats: 4, room: 0.28, vol: 1.35, bar(B, n, t, b) {
      const i = n % 16, c = chords[i], r = roots[i], round = Math.floor(n / 16) % 3; const low = round === 2 && n > 3 ? 'bass' : 'tuba'; B[low](r, t, b * 1.4, 0.9); B[low](r + 7, t + 1.5 * b, b * 0.45, 0.6); B[low](r + 7, t + 2 * b, b * 1.4, 0.8); B[low](r, t + 3.5 * b, b * 0.45, 0.6);
      for (const x of i % 2 ? [0.5, 2, 3.5] : [0, 1.5, 3]) for (const q of c) B.keys(q, t + x * b, b * 0.7, 0.62); for (let x = 0; x < 8; x++) B.shaker(t + x / 2 * b, x % 2 ? 0.55 : 0.95); for (const x of i % 2 ? [1, 2] : [0, 1.5, 3]) B.rim(t + x * b, 0.6); B.kick(t, 0.35); B.kick(t + 2 * b, 0.35);
      if (n < 4) return; if (round === 0) for (const m of lead[i]) B.vibes(m.n, t + m.at * b, m.d * b * 0.8, 0.95); else if (round === 1) B.theremin(lead[i], t, b, 0.8); else { B.solo(lead[i], t, b, 0.95); if (i % 4 === 3) for (const [x, q] of [[1, 0], [1.5, 1], [2, 2], [2.5, 3]]) B.vibes(c[q] + 12, t + x * b, b, 0.6); }
    } };
  })(),
  // Reactor: sneaking about, not very well.
  spy: (() => {
    const minor = [0, 0, 3, 5, 6, 7], major = [0, 0, 4, 5, 6, 7], bars = [['D2', minor, 'F4 A4 B4'], ['D2', minor, 'F4 A4 B4'], ['G1', minor, 'F4 Bb4 D5'], ['D2', minor, 'F4 A4 B4'], ['Bb1', major, 'F4 Ab4 D5'], ['A1', major, 'E4 G4 C#5'], ['D2', minor, 'F4 A4 B4'], ['A1', major, 'E4 G4 C#5']].map(([r, k, c]) => [midi(r), k, notes(c)]);
    const lead = ['r/1 A4/.5 D5/.5 F5/1 E5/1', 'D5/3 r/1', 'r/1 Bb4/.5 D5/.5 G5/1 F5/1', 'D5/2 A4/2', 'r/1 D5/.5 F5/.5 Ab5/2', 'G5/1 E5/1 C#5/2', 'D5/4', 'r/4'].map(tune);
    return { bpm: 96, beats: 4, room: 0.35, vol: 1.3, bar(B, n, t, b) {
      const [r, k, c] = bars[n % 8], round = Math.floor(n / 8) % 4; [0, 1, 1.5, 2, 3, 3.5].forEach((x, i) => B[round === 2 ? 'bass' : 'tuba'](r + k[i], t + swing(x) * b, b * (x % 1 || i === 1 || i === 4 ? 0.4 : 0.7), i ? 0.85 : 1.05));
      for (const x of [1, 3]) { B.brush(t + x * b, 0.8); B.rim(t + x * b, 0.35); } for (let x = 0; x < 4; x++) { B.ride(t + x * b, 0.6); if (x % 2) B.ride(t + swing(x + 0.5) * b, 0.4); } B.kick(t, 0.45); B.kick(t + swing(2.5) * b, 0.3);
      if (n % 2 || round) for (const q of c) B.vibes(q, t + swing(1.5) * b, b * 0.5, 0.5); if (round === 1 || round === 3) B.theremin(lead[n % 8], t, b, 0.9); else if (round === 2) { B.solo(lead[n % 8], t, b, 1); if (n % 2) for (const [x, q] of [[2, 2], [2.5, 1], [3, 0]]) B.pizz(c[q] + 12, t + swing(x) * b, 0.7, 0.4); }
    } };
  })(),
  // Restaurant: the house trio, booked until the end of time.
  swing: (() => {
    const bars = [['Bb1 D2', 'D4 F4 A4', 'G1 B1', 'F4 A4 B4'], ['C2 Eb2', 'Eb4 G4 Bb4', 'F2 A1', 'Eb4 G4 A4'], ['D2 F2', 'F4 A4 C5', 'G2 B1', 'F4 A4 B4'], ['C2 G2', 'Eb4 G4 Bb4', 'F2 C2', 'Eb4 G4 A4'], ['F2 Ab2', 'Eb4 Ab4 C5', 'Bb2 D2', 'D4 Ab4 C5'], ['Eb2 G2', 'D4 G4 Bb4', 'Eb2 Gb2', 'Db4 Gb4 Bb4'], ['D2 A2', 'F4 A4 C5', 'G2 D2', 'F4 A4 B4'], ['C2 Eb2', 'Eb4 G4 Bb4', 'F2 A1', 'Eb4 G4 A4']].map(b => b.map(notes));
    const lead = ['D5/1 F5/.67 D5/.33 B4/1 G4/1', 'Eb5/1 G5/.67 Eb5/.33 C5/1 A4/1', 'F5/1.67 D5/.33 B4/2', 'C5/.67 Eb5/.33 G5/1 F5/2', 'Ab5/1 F5/.67 Eb5/.33 D5/2', 'G5/1.67 Eb5/.33 Gb5/2', 'F5/1 D5/1 B4/1 D5/1', 'C5/2 A4/2'].map(tune);
    return { bpm: 138, beats: 4, room: 0.22, vol: 1.35, bar(B, n, t, b) {
      const [w1, c1, w2, c2] = bars[n % 8], round = Math.floor(n / 8) % 3; [...w1, ...w2].forEach((q, i) => { if (round === 2) B.bass(q, t + i * b, b * 0.85, i % 2 ? 0.85 : 1); else B.tuba(q, t + i * b, b * 0.9, i % 2 ? 0.7 : 0.95); }); for (const [x, c] of n % 2 ? [[0, c1], [1.5, c1], [2.5, c2]] : [[0.5, c1], [2, c2], [3.5, c2]]) for (const q of c) B.keys(q, t + swing(x) * b, b * 0.35, 0.6);
      for (const x of [0, 1, 1.5, 2, 3, 3.5]) B.ride(t + swing(x) * b, x % 1 ? 0.55 : x % 2 ? 1 : 0.8); for (const x of [1, 3]) B.brush(t + x * b, 0.6); B.kick(t, 0.25);
      if (round === 0) for (const m of lead[n % 8]) B.vibes(m.n, t + m.at * b, m.d * b * 0.8, 0.95); else if (round === 1) { if (n % 2) for (const [x, q] of [[0, 2], [0.67, 1], [1, 0], [2, 1], [2.67, 2]]) B.keys((x < 2 ? c1 : c2)[q] + 12, t + x * b, b * 0.5, 0.9, 0.2); } else B.solo(lead[n % 8], t, b, 1);
    } };
  })(),
  // Station: a waltz, because it is the law.
  waltz: (() => {
    const D = ['D2', 'A3 D4 F#4'], A = ['A1', 'G3 C#4 E4'], E = ['E2', 'G3 B3 E4'], bars = [D, D, A, A, E, A, D, D, ['G1', 'G3 B3 D4'], ['G1', 'G3 Bb3 D4'], ['F#1', 'A3 D4 F#4'], ['B1', 'B3 D4 F#4'], E, A, D, D].map(([r, c]) => [midi(r), notes(c)]);
    const lead = ['F#5/2 A5/1', 'A5/3', 'G5/2 E5/1', 'C#5/3', 'E5/2 G5/1', 'G5/1 F#5/1 E5/1', 'F#5/3', 'r/3', 'B5/2 G5/1', 'Bb5/2 G5/1', 'A5/2 F#5/1', 'D5/3', 'E5/1 F#5/1 G5/1', 'C#5/2 E5/1', 'D5/3', 'r/3'].map(tune);
    return { bpm: 108, beats: 3, room: 0.5, vol: 1.4, bar(B, n, t, b) {
      const [r, c] = bars[n % 16], round = Math.floor(n / 16) % 3; B.tuba(r + (r < 34 ? 12 : 0), t, b * 1.3, 0.85); for (const x of [1, 2]) for (const q of c) B.pizz(q, t + x * b, 0.42, -0.25); if (n % 2 === 0) B.strings(c, t, b * 6, 0.75);
      if (n % 16 > 13 || round === 2) [...c, ...c.map(q => q + 12)].forEach((q, i) => B.harp(q + 12, t + i * b / 2, 0.6)); if (round === 0) for (const m of lead[n % 16]) B.strings([m.n], t + m.at * b, m.d * b, 2.6); else if (round === 1) { B.solo(lead[n % 16], t, b, 0.95); if (n % 4 === 3) for (const [x, q] of [[1, 1], [2, 2]]) B.vibes(c[q] + 24, t + x * b, b, 0.5); } else if (n % 16 < 14) B.theremin(lead[n % 16].map(m => ({ ...m, n: m.n - 12 })), t, b, 0.6);
    } };
  })(),
  // Mining ship: three million years from home, and the kettle is broken.
  dub: (() => {
    const bars = [['E2', 'G3 B3 D4'], ['C2', 'G3 B3 E4'], ['G2', 'G3 B3 D4'], ['D2', 'F#3 A3 D4'], ['E2', 'G3 B3 D4'], ['C2', 'G3 B3 E4'], ['A1', 'G3 C4 E4'], ['B1', 'F#3 A3 D#4']].map(([r, c]) => [midi(r), notes(c)]);
    const lead = ['B4/3 G4/1', 'E4/4', 'D5/3 B4/1', 'A4/4', 'G4/1 B4/1 E5/2', 'D5/2 B4/2', 'C5/2 A4/2', 'F#4/4'].map(tune);
    return { bpm: 78, beats: 4, room: 0.45, vol: 1.15, bar(B, n, t, b) {
      const [r, c] = bars[n % 8], round = Math.floor(n / 8) % 4; B.bass(r, t, b * 1.2, 0.8); B.tuba(r + 12, t, b * 1.2, 0.6); B.bass(r, t + 1.5 * b, b * 0.4, 0.8); B.bass(r + 7, t + 2.5 * b, b * 0.9, 0.7); B.tuba(r + 7, t + 2.5 * b, b * 0.9, 0.6); if (n % 2) B.bass(r + 12, t + 3.5 * b, b * 0.4, 0.7);
      for (const x of [0.5, 1.5, 2.5, 3.5]) B.organ(c.map(q => q + 12), t + x * b, 0.09, 0.8); B.kick(t + 2 * b, 0.9); B.rim(t + 2 * b, 0.8); if (n % 4 === 3) { B.rim(t + 3.25 * b, 0.6); B.rim(t + 3.5 * b, 0.5); } for (let x = 0; x < 8; x++) B.shaker(t + (Math.floor(x / 2) + (x % 2 ? 0.56 : 0)) * b, x % 2 ? 0.5 : 0.8);
      if (n % 2 === 0) B.strings(c, t, b * 4, 0.5); if (round === 1) B.theremin(lead[n % 8], t, b, 0.75); else if (round === 2) for (const m of lead[n % 8]) B.keys(m.n, t + m.at * b, m.d * b, 1, 0.2); else if (round === 3) B.solo(lead[n % 8], t, b, 0.95);
    } };
  })(),
  // Any deck, now and then: the tuba player's other band has turned up. Ska, with a slow reggae turn at the end.
  ska: (() => {
    const Bb = ['Bb1 D2 F2 G2', 'F4 Bb4 D5'], Gm = ['G1 Bb1 D2 F2', 'G4 Bb4 D5'], Cm = ['C2 Eb2 G2 Bb2', 'G4 C5 Eb5'], F = ['F2 Eb2 C2 A1', 'F4 A4 Eb5'], Eb = ['Eb2 G2 Bb2 G2', 'G4 Bb4 Eb5'], C = ['C2 E2 G2 Bb2', 'G4 Bb4 E5'];
    const bars = [Bb, Gm, Cm, F, Bb, Gm, Eb, F, Eb, Eb, Bb, Bb, C, C, F, F].map(([w, c]) => [notes(w), notes(c)]);
    const lead = ['F5/.5 r/.5 D5/.5 F5/1 G5/.5 F5/1', 'D5/1.5 Bb4/.5 G4/1 r/1', 'Eb5/.5 r/.5 C5/.5 Eb5/1 F5/.5 Eb5/1', 'C5/1.5 A4/.5 F4/1 r/1', 'F5/.5 r/.5 D5/.5 F5/1 Bb5/.5 A5/1', 'G5/1.5 F5/.5 D5/1 r/1', 'G5/.5 G5/.5 r/.5 Eb5/1 C5/.5 Bb4/1', 'A4/.5 C5/.5 Eb5/1 D5/.5 C5/1.5', 'Bb5/1.5 G5/1.5 Eb5/1', 'r/1 G5/.5 Ab5/.5 G5/1 Eb5/1', 'F5/1.5 D5/1.5 Bb4/1', 'r/1 D5/.5 Eb5/.5 D5/1 Bb4/1', 'E5/1.5 G5/1.5 C5/1', 'r/1 C5/.5 D5/.5 E5/1 G5/1', 'F5/.5 r/.5 F5/.5 r/.5 Eb5/.5 C5/.5 A4/1', 'F4/.5 G4/.5 A4/.5 C5/.5 Eb5/1 r/1'].map(tune);
    return { bpm: 148, beats: 4, room: 0.24, vol: 1.4, bar(B, n, t, b) {
      const i = n % 16, [w, c] = bars[i], round = Math.floor(n / 16) % 4, slow = round === 3;
      if (!slow) { w.forEach((q, x) => B[round === 1 ? 'bass' : 'tuba'](q, t + x * b, b * 0.8, x % 2 ? 0.8 : 1)); for (let x = 0; x < 4; x++) { B.organ(c, t + (x + 0.5) * b, 0.07, 0.8); for (const q of c) B.brass(q, t + (x + 0.5) * b, 0.07, 0.3, -0.35); B.ride(t + x * b, 0.6); B.shaker(t + (x + 0.5) * b, 1); } for (const x of [1, 3]) { B.kick(t + x * b, 0.6); B.rim(t + x * b, 0.9); } }
      else { B.tuba(w[0], t, b * 1.3, 1); B.tuba(w[2], t + 1.5 * b, b * 0.4, 0.8); if (i % 2) B.tuba(w[1], t + 3 * b, b * 0.8, 0.8); for (const x of [1, 3]) B.organ(c, t + x * b, 0.1, 0.95); B.kick(t + 2 * b, 0.9); B.rim(t + 2 * b, 0.9); for (let x = 0; x < 4; x++) B.shaker(t + x * b, 0.8); }
      if (i === 15 || i === 7) for (const x of [3, 3.25, 3.5]) B.rim(t + x * b, 0.9);
      if (round === 1) { B.solo(lead[i], t, b, 1.05); if (i % 4 === 1) for (const x of [3, 3.5]) for (const q of c) B.brass(q, t + x * b, 0.12, 0.5); } else if (slow) B.theremin(lead[i], t, b, 0.6); else if (n > 1) for (const m of lead[i]) { B.brass(m.n, t + m.at * b, m.d * b * 0.8, 1); B.brass(m.n - 12, t + m.at * b, m.d * b * 0.8, 0.6, -0.1); }
    } };
  })(),
  // Television studio: the theme from a programme with a very small budget and a very large brass section.
  quest: (() => {
    const bars = [['C2 G1', 'C4 E4 G4'], ['F2 C2', 'C4 F4 A4'], ['C2 G1', 'C4 E4 G4'], ['G1 D2', 'B3 D4 G4'], ['A1 E2', 'C4 E4 A4'], ['F2 C2', 'C4 F4 A4'], ['D2 A1', 'C4 F#4 A4'], ['G1 D2', 'B3 F4 G4']].map(b => b.map(notes));
    const lead = ['G4/.75 G4/.25 C5/1 E5/1 G5/1', 'F5/1.5 E5/.5 D5/1 C5/1', 'E5/1 C5/.5 D5/.5 E5/2', 'D5/3 r/1', 'C5/.75 C5/.25 E5/1 A5/1 G5/1', 'F5/1 A5/1 C6/2', 'A5/1 F#5/1 D5/1 E5/.5 F#5/.5', 'G5/3 r/1'].map(tune);
    return { bpm: 122, beats: 4, room: 0.36, vol: 1.3, bar(B, n, t, b) {
      const [w, c] = bars[n % 8], round = Math.floor(n / 8) % 3, i = n % 8; B.tuba(w[0], t, b, 1); B.tuba(w[1], t + 2 * b, b, 0.9); if (i % 4 === 3 && round !== 1) for (const [x, q] of [[3, 0], [3.33, 2], [3.67, 4]]) B.tuba(w[0] + q, t + x * b, b * 0.3, 0.8, 0.3);
      for (const x of [1, 3]) { for (const q of c) B.brass(q, t + x * b, b * 0.25, 0.28, -0.35); B.brush(t + x * b, 0.9); } for (const x of [0, 0.75, 1.5, 2, 2.75, 3.25, 3.5, 3.75]) B.rim(t + x * b, x % 1 ? 0.35 : 0.6); B.kick(t, 0.7); B.kick(t + 2 * b, 0.6); B.strings(c, t, b * 4, 0.5);
      if (round === 1) { B.solo(lead[i], t, b, 1); if (i % 2) for (const x of [2.5, 3]) B.vibes(c[2] + 12, t + x * b, b * 0.4, 0.5); } else for (const m of lead[i]) { B.brass(m.n, t + m.at * b, m.d * b, 1.05); if (round === 2) B.brass(m.n - 12, t + m.at * b, m.d * b, 0.6, -0.1); } if (i === 7) B.timp(43, t + 3 * b, 0.6);
    } };
  })(),
  // Future city: music to be posted to.
  parcel: (() => {
    const bars = [['E2', 'G3 B3 D4'], ['E2', 'G3 B3 D4'], ['A1', 'G3 C4 E4'], ['A1', 'G3 C4 E4'], ['C2', 'G3 B3 E4'], ['D2', 'F#3 A3 D4'], ['E2', 'G3 B3 D4'], ['B1', 'F#3 A3 D#4']].map(([r, c]) => [midi(r), notes(c)]);
    const lead = ['E5/.5 r/.5 G5/.5 E5/.5 B4/1 D5/1', 'E5/1.5 D5/.5 B4/2', 'C5/.5 r/.5 E5/.5 C5/.5 A4/1 G4/1', 'A4/1.5 C5/.5 E5/2', 'G5/1 E5/.5 G5/.5 B5/1 G5/1', 'A5/1 F#5/1 D5/2', 'E5/.5 G5/.5 E5/.5 D5/.5 B4/2', 'D#5/1 F#5/1 B4/2'].map(tune);
    return { bpm: 112, beats: 4, room: 0.24, vol: 1.4, bar(B, n, t, b) {
      const [r, c] = bars[n % 8], round = Math.floor(n / 8) % 3, i = n % 8; for (const [x, q, d] of [[0, 0, 0.6], [0.75, 0, 0.2], [1.5, 12, 0.4], [2, 7, 0.5], [2.5, i === 4 ? 9 : 10, 0.4], [3.5, 7, 0.4]]) B[round === 1 ? 'bass' : 'tuba'](r + q, t + x * b, d * b, x ? 0.8 : 1.05);
      B.kick(t, 0.8); B.kick(t + 1.75 * b, 0.5); B.kick(t + 2.5 * b, 0.6); for (const x of [1, 3]) { B.brush(t + x * b, 1.2); B.rim(t + x * b, 0.6); } for (let x = 0; x < 8; x++) B.shaker(t + x / 2 * b, x % 2 ? 1 : 0.6); for (const x of [0.5, 1.25, 2.75]) for (const q of c) B.keys(q + 12, t + x * b, b * 0.2, 0.55);
      if (n < 2) return; if (round === 0) for (const m of lead[i]) B.vibes(m.n + (m.n < 74 ? 12 : 0), t + m.at * b, m.d * b * 0.7, 0.9); else if (round === 1) { B.solo(lead[i], t, b, 1.05); if (i % 2) for (const q of c) B.brass(q + 12, t + 3.5 * b, 0.1, 0.5); } else { for (const m of lead[i]) B.brass(m.n, t + m.at * b, m.d * b * 0.8, 0.8); if (i % 4 === 3) for (const [x, q] of [[2, 0], [2.25, 1], [2.5, 2], [2.75, 1]]) B.vibes(c[q] + 24, t + x * b, b * 0.3, 0.6); }
    } };
  })(),
  // Desert, 1953: the theremin player has waited all her life for this.
  saucer: (() => {
    const bars = [['D2', 'D4 F4 A4'], ['D2', 'D4 F4 Ab4'], ['Bb1', 'D4 F4 Bb4'], ['A1', 'C#4 E4 G4'], ['D2', 'D4 F4 A4'], ['G1', 'D4 G4 Bb4'], ['Eb2', 'Eb4 G4 Bb4'], ['A1', 'C#4 E4 G4']].map(([r, c]) => [midi(r), notes(c)]);
    const lead = ['A4/2 D5/1 F5/1', 'Ab5/3 F5/1', 'D5/1.5 F5/.5 Bb5/2', 'A5/2 G5/1 E5/1', 'F5/3 D5/1', 'Bb4/1 D5/1 G5/2', 'G5/1 Bb5/1 Eb5/2', 'E5/2 C#5/2'].map(tune);
    return { bpm: 92, beats: 4, room: 0.5, vol: 1.1, bar(B, n, t, b) {
      const [r, c] = bars[n % 8], round = Math.floor(n / 8) % 3, i = n % 8; B.tuba(r, t, b * 1.1, 1); B.tuba(r + (i === 1 ? 6 : 7), t + 2 * b, b * 1.1, 0.85); B.timp(r, t, 0.6); B.timp(r, t + 2 * b, 0.4);   // the hen, walking
      for (let x = 0; x < 16; x++) for (const q of [c[x % 3]]) B.pizz(q, t + x / 4 * b, x % 4 ? 0.28 : 0.45, x % 2 ? 0.4 : -0.4); B.strings(c, t, b * 4, 1.1); if (i % 4 === 3) { for (const q of c) B.brass(q, t + 3 * b, b * 0.8, 0.6); B.ride(t + 3 * b, 1); }
      if (round === 1) { B.solo(lead[i], t, b, 1.05); if (i % 2) B.theremin([{ at: 2, d: 2, n: c[2] + 12 }], t, b, 0.4); } else B.theremin(lead[i], t, b, 1.15); if (round === 2 && i % 2 === 0) for (const q of c) B.brass(q, t, b * 0.4, 0.7);
    } };
  })(),
  // Towers: the villain has his own orchestra. It is mostly timpani, and tubas.
  boss: (() => {
    const bars = [['C3', 'C4 Eb4 G4'], ['C3', 'C4 Eb4 G4'], ['Ab2', 'C4 Eb4 Ab4'], ['G2', 'B3 D4 G4'], ['C3', 'C4 Eb4 G4'], ['F2', 'C4 F4 Ab4'], ['Db3', 'Db4 F4 Ab4'], ['G2', 'B3 D4 G4']].map(([r, c]) => [midi(r), notes(c)]);
    const lead = ['C4/1.5 Eb4/.5 G4/2', 'F4/1 Eb4/1 D4/1 C4/1', 'Ab4/3 G4/1', 'B3/2 D4/1 G4/1', 'C5/1.5 Bb4/.5 G4/2', 'Ab4/1 G4/1 F4/2', 'F4/1 Ab4/1 Db5/2', 'B4/2 G4/2'].map(tune);
    return { bpm: 118, beats: 4, room: 0.35, vol: 1.45, bar(B, n, t, b) {
      const [r, c] = bars[n % 8], round = Math.floor(n / 8) % 3; for (let i = 0; i < 8; i++) B.pizz(i % 2 || !i ? r : c[[0, 0, 1, 0, 2, 0, 1, 0][i]] - 12, t + i / 2 * b, i % 4 ? 0.65 : 0.9, i % 2 ? -0.35 : 0.3); B.tuba(r - 12, t, b * 1.5, 0.95); B.tuba(r - 5, t + 2 * b, b * 0.45, 0.75, 0.3); B.tuba(r - 12, t + 2.5 * b, b * 0.45, 0.75, 0.3); B.tuba(r, t + 3 * b, b * 0.8, 0.8, 0.3); B.timp(r - 12, t, 0.7); if (n % 2) { B.timp(r - 5, t + 3 * b, 0.45); B.timp(r - 5, t + 3.5 * b, 0.55); }
      B.strings(c, t, b * 4, 0.9); for (const x of [1, 3]) B.brush(t + x * b, 0.7); if (n > 3 && round !== 1) for (const m of lead[n % 8]) { B.brass(m.n, t + m.at * b, m.d * b, 1.1); if (round === 2) B.brass(m.n + 12, t + m.at * b, m.d * b, 0.5, -0.2); } else if (round === 1) { B.solo(lead[n % 8], t, b, 0.95, 12); if (n % 8 > 3) B.theremin(lead[n % 8].map(m => ({ ...m, n: m.n + 12 })), t, b, 0.6); }
    } };
  })(),
};

// ---- Playing -------------------------------------------------------------------------------------
class Player {
  constructor(ac, out) { this.ac = ac; this.out = out; this.band = null; this.name = null; }
  play(name, wait = 0) {
    if (name === this.name) return; this.name = name; if (this.band) { this.band.stop(this.ac.currentTime); this.band = null; } if (!name) return;
    this.song = TUNES[name]; this.band = new Band(this.ac, this.out, this.song.room, this.song.vol); this.n = 0; this.next = this.ac.currentTime + 0.3 + wait;
  }
  tick() {                                               // a bar at a time, just before it is needed
    if (!this.band) return; const { bpm, beats } = this.song, b = 60 / bpm, now = this.ac.currentTime; if (this.next < now) this.next = now + 0.06;
    if (this.next < now + 0.35) { this.band.sweep(now); this.song.bar(this.band, this.n++, this.next, b); this.next += beats * b; }
  }
}
// For checking loudness without a loudspeaker.
async function render(name, seconds) { const oc = new OfflineAudioContext(2, 44100 * seconds, 44100), s = TUNES[name], band = new Band(oc, oc.destination, s.room, s.vol), b = 60 / s.bpm; for (let n = 0, t = 0.05; t < seconds; n++, t += s.beats * b) s.bar(band, n, t, b); return oc.startRendering(); }
return { Player, TUNES, render, tune, midi };
})();
