// The simulation: fixed 120 steps per second, no drawing. Units are map pixels and seconds.
const World = (() => {
'use strict';
const DT = 1 / 120, T = 16;
const RUN = 190, WALK_ANIM = 120, GROUND_ACCEL = 1300, AIR_ACCEL = 950, FRICTION = 1500;
const JUMP = 385, BOOST = 335, GRAVITY = 1150, FALL_GRAVITY = 1400, CUT_GRAVITY = 2700, MAX_FALL = 520;
const BELT = 62, COYOTE = 0.09, BUFFER = 0.12, HALF = 7, TALL = 29;

const CRUSH = 72, BEAT = 2.4, SUCK = 430;                  // crusher travel and timing; speed inside a tube

// A tube goes up from one ledge, across, and down onto another. Points with the distance travelled so far.
function tubePath(a, b) {
  const top = Math.min(a.y, b.y) - 62, s = Math.sign(b.x - a.x) || 1, r = Math.min(26, Math.abs(b.x - a.x) / 2), pts = [[a.x, a.y]], out = [];
  for (let i = 0; i <= 6; i++) { const q = i / 6 * Math.PI / 2; pts.push([a.x + s * r * (1 - Math.cos(q)), top + r * (1 - Math.sin(q))]); }
  for (let i = 0; i <= 6; i++) { const q = i / 6 * Math.PI / 2; pts.push([b.x - s * r * (1 - Math.sin(q)), top + r * (1 - Math.cos(q))]); }
  pts.push([b.x, b.y - 34]); let d = 0; pts.forEach(([x, y], i) => { if (i) d += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]); out.push({ x, y, d }); }); return out;
}
const along = (path, d) => { const i = Math.max(1, path.findIndex(q => q.d >= d)), a = path[i - 1], b = path[i], k = Math.max(0, Math.min(1, (d - a.d) / (b.d - a.d || 1))); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; };

const approach = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);

class World {
  constructor(def, emit = () => {}, hearts = 3) {
    this.def = def; this.g = def.gravity || 1; this.hearts = hearts; this.emit = emit; this.t = 0;
    this.width = def.w * T; this.height = def.h * T;
    this.ledges = [];
    for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
      if (!Art.isPlatform(def.cells[y * def.w + x])) continue;
      const x0 = x;
      while (x < def.w && Art.isPlatform(def.cells[y * def.w + x])) x++;
      const belt = (def.belts || []).find(b => b[0] === x0 && b[1] === y); this.ledges.push({ x0: x0 * T, x1: x * T, y: y * T, belt: belt ? belt[2] * BELT : 0 });
    }
    this.lifts = def.lifts.map(l => ({ ...l, len: l.len * T, x: l.col * T, y: l.row * T, px: l.col * T, py: l.row * T }));
    const at = (col, row) => ({ x: col * T + 8, y: row * T });
    this.springs = def.springs.map(([c, r]) => ({ ...at(c, r), t: 9 }));
    this.zaps = def.zaps.map(z => ({ phase: 0, ...z, ...at(z.col, z.row), top: z.row * T - 66, live: false }));
    this.crushers = (def.crushers || []).map(z => ({ phase: 0, ...z, ...at(z.col, z.row), gap: CRUSH, shut: false }));
    this.tubes = (def.tubes || []).map(([a, b, c, d]) => ({ ...at(a, b), path: tubePath(at(a, b), at(c, d)), cool: 0 }));
    this.checkpoints = def.checkpoints.map(([c, r]) => ({ ...at(c, r), lit: false }));
    this.goal = at(...def.goal);
    this.start = at(...def.start);
    this.stars = def.stars.map(([c, r]) => ({ ...at(c, r), taken: false }));
    this.towels = (def.towels || []).map(([c, r]) => ({ ...at(c, r), taken: false }));
    this.truffles = [];
    for (const l of this.ledges) {                       // a row of truffles over every ledge
      const n = Math.min(6, Math.floor((l.x1 - l.x0) / 44)), mid = (l.x0 + l.x1) / 2;
      for (let i = 0; i < n; i++) {
        const x = mid + (i - (n - 1) / 2) * 20, y = l.y - 18 - Math.sin((i + 0.5) / n * Math.PI) * 14;
        if (Math.abs(x - this.start.x) > 40 || Math.abs(l.y - this.start.y) > 4) this.truffles.push({ x, y, taken: false });
      }
    }
    this.enemies = def.enemies.map(([type, c, r]) => {
      const e = { type, ...at(c, r), vx: 0, vy: 0, dir: -1, run: 0, alert: 0, dead: 0, hop: 1, hp: type === 'lord' ? 3 : 1, stun: 0 };
      e.home = this.ledges.find(l => l.y === e.y && e.x >= l.x0 && e.x <= l.x1);
      return Object.assign(e, { px: e.x, py: e.y });
    });
    this.deaths = 0; this.stomps = 0; this.done = false;
    this.spawn = this.start;
    this.player = {};
    this.respawn(this.hearts);
  }

  respawn(hp) {
    Object.assign(this.player, { x: this.spawn.x, y: this.spawn.y, px: this.spawn.x, py: this.spawn.y, vx: 0, vy: 0, dir: 1, hp,
      grounded: true, lift: null, tube: null, coyote: 0, buffer: 0, boosts: 1, run: 0, skid: 0, land: 0, jet: 0, safe: 1.2, drop: 0, dead: 0, still: 0, held: true, fresh: true });   // fresh: no key pressed yet, so pigs leave you alone
  }

  step(input) {
    this.t += DT;
    const p = this.player;
    p.px = p.x; p.py = p.y;
    this.moveMachines();
    if (p.dead > 0) {
      p.dead -= DT; p.vy += FALL_GRAVITY * DT; p.y += p.vy * DT; p.x += p.vx * DT;
      if (p.dead <= 0) { this.deaths++; p.towel = false; for (const o of this.towels) o.taken = false; for (const e of this.enemies) if (e.type === 'lord' && !e.dead) { e.hp = 3; e.stun = 0; } this.respawn(this.hearts); this.emit('respawn', p.x, p.y); }
    } else if (!this.done) this.movePlayer(p, input);
    for (const e of this.enemies) this.moveEnemy(e);
    if (p.dead <= 0 && !this.done) this.touch(p);
  }

  moveMachines() {
    for (const l of this.lifts) {
      const k = (1 - Math.cos(this.t * 2 * Math.PI / l.period)) / 2;
      l.px = l.x; l.py = l.y;
      l.x = (l.col + (l.to[0] - l.col) * k) * T; l.y = (l.row + (l.to[1] - l.row) * k) * T;
    }
    for (const s of this.springs) s.t += DT;
    for (const z of this.zaps) {
      const c = (this.t + z.phase) % (z.on + z.off);
      z.live = c > z.off; z.warn = !z.live && c > z.off - 0.45;
    }
    for (const z of this.crushers) {                     // hang, tremble, slam, sulk, and slowly up again
      const c = (this.t + z.phase) % BEAT, was = z.shut, k = c < 1.35 ? 1 : c < 1.45 ? 1 - ((c - 1.35) / 0.1) ** 2 : c < 1.75 ? 0 : (c - 1.75) / (BEAT - 1.75);
      z.gap = CRUSH * k; z.warn = c > 0.9 && c < 1.35; z.shut = k === 0; if (z.shut && !was) this.emit('crush', z.x, z.y);
    }
    for (const o of this.tubes) o.cool -= DT;
  }

  movePlayer(p, input) {
    if (p.tube) {                                        // along for the ride
      const o = p.tube, end = o.path[o.path.length - 1].d; o.at += SUCK * DT; const q = along(o.path, Math.min(o.at, end)); p.dir = Math.sign(q.x - p.x) || p.dir; p.x = q.x; p.y = q.y + 14 * Math.min(1, o.at / 50); p.safe = Math.max(p.safe, 0.5); p.held = input.jump;
      if (o.at >= end) { Object.assign(p, { tube: null, vx: 0, vy: 60, grounded: false, boosts: 1 }); o.cool = 1; this.emit('pop', p.x, p.y); } return;
    }
    if (p.grounded && !p.lift) for (const o of this.tubes) if (o.cool <= 0 && Math.abs(o.x - p.x) < 8 && Math.abs(o.y - p.y) < 2) { o.at = 0; Object.assign(p, { tube: o, x: o.x, vx: 0, vy: -200, grounded: false, fresh: false, skid: 0 }); this.emit('tube', o.x, o.y); return; }
    const want = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (want || input.jump || input.down) p.fresh = false;
    if (!p.fresh) p.safe -= DT;
    p.land -= DT; p.jet -= DT; p.drop -= DT; p.coyote -= DT; p.buffer -= DT;
    if (input.jump && !p.held) p.buffer = BUFFER;
    p.held = input.jump;

    // Running, with a skid when changing direction at speed.
    const turning = want && Math.sign(p.vx) === -want && Math.abs(p.vx) > 90;
    if (p.grounded) {
      if (turning && p.skid <= 0) this.emit('skid', p.x, p.y);
      p.skid = turning ? 0.09 : p.skid - DT;
      p.vx = want ? approach(p.vx, want * RUN, (turning ? 1.5 : 1) * GROUND_ACCEL * DT) : approach(p.vx, 0, FRICTION * DT);
    } else {
      p.skid = 0;
      if (want) p.vx = approach(p.vx, want * RUN, AIR_ACCEL * DT); else p.vx = approach(p.vx, 0, 250 * DT);
    }
    if (want && p.skid <= 0) p.dir = want;
    p.run += Math.abs(p.vx) * DT;
    p.still = p.grounded && Math.abs(p.vx) < 5 ? p.still + DT : 0;

    if (input.down && p.grounded && (p.lift || this.ledges.some(l => l.y > p.y && p.x > l.x0 && p.x < l.x1))) { p.drop = 0.16; p.grounded = false; p.lift = null; p.coyote = 0; p.y += 1; }
    if (p.buffer > 0 && (p.grounded || p.coyote > 0)) {
      p.vy = -JUMP; p.grounded = false; p.lift = null; p.coyote = p.buffer = 0; p.cut = true;
      this.emit('jump', p.x, p.y);
    } else if (p.buffer > 0 && p.boosts > 0) {
      p.vy = -BOOST; p.boosts--; p.buffer = 0; p.jet = 0.28; p.cut = true;
      this.emit('boost', p.x, p.y);
    }

    if (p.grounded && p.lift) { p.x += p.lift.x - p.lift.px; p.y = p.lift.y; }
    if (p.grounded && !p.lift) { const l = this.ledges.find(l => l.belt && l.y === p.y && p.x > l.x0 - HALF && p.x < l.x1 + HALF); if (l) p.x += l.belt * DT; }
    p.x += p.vx * DT;
    if (p.x < HALF || p.x > this.width - HALF) { p.x = Math.max(HALF, Math.min(this.width - HALF, p.x)); p.vx = 0; }

    if (p.grounded) {
      if (!this.support(p)) { p.grounded = false; p.lift = null; p.coyote = COYOTE; p.vy = 0; }
    } else {
      p.vy = Math.min(MAX_FALL, p.vy + (p.vy > 0 ? FALL_GRAVITY : input.jump || !p.cut ? GRAVITY : CUT_GRAVITY) * this.g * DT);
      const from = p.y;
      p.y += p.vy * DT;
      if (p.vy >= 0 && p.drop <= 0) this.landOn(p, from);
    }
    if (p.y > this.height + 50) {
      this.emit('fall', p.x, p.y);
      if (p.hp > 1) { const hp = p.hp - 1; this.respawn(hp); this.emit('respawn', p.x, p.y); } else this.die(p);
    }
  }

  support(p) {
    if (p.lift) return p.x > p.lift.x - HALF && p.x < p.lift.x + p.lift.len + HALF;
    return this.ledges.some(l => l.y === p.y && p.x > l.x0 - HALF && p.x < l.x1 + HALF);
  }
  landOn(p, from) {
    let best = null, top = Infinity;
    const over = (x0, x1) => p.x > x0 - HALF && p.x < x1 + HALF;
    for (const l of this.ledges) if (from <= l.y && p.y >= l.y && l.y < top && over(l.x0, l.x1)) { best = l; top = l.y; }
    for (const l of this.lifts) if (from <= l.py + 0.01 && p.y >= l.y && l.y < top && over(l.x, l.x + l.len)) { best = l; top = l.y; }
    if (!best) return;
    if (p.vy > 160) { p.land = 0.12; this.emit('land', p.x, top); }
    Object.assign(p, { y: top, vy: 0, grounded: true, lift: best.period ? best : null, boosts: 1 });
  }

  moveEnemy(e) {
    e.px = e.x; e.py = e.y;
    if (e.dead) { e.dead += DT; return; }
    const p = this.player, dx = p.x - e.x, dy = p.y - e.y;
    const lord = e.type === 'lord', hops = e.type === 'dribble'; e.stun -= DT;
    const sees = p.dead <= 0 && !p.fresh && Math.abs(dx) < (lord ? 230 : 150) && dy > -75 && dy < 30;
    if (sees && !e.alert) { e.alert = 0.001; this.emit('alert', e.x, e.y, e); }
    e.alert = sees ? e.alert + DT : 0;
    let want;
    if (sees) { if (Math.abs(dx) > 6) e.dir = Math.sign(dx); want = e.alert < 0.3 || e.stun > 0 ? 0 : e.dir * (lord ? 70 + 22 * (3 - e.hp) : hops ? 125 : 105); }
    else want = e.dir * 42;
    e.vx = approach(e.vx, want, 420 * DT);
    for (const o of this.enemies)                        // keep pigs from standing inside each other
      if (o !== e && !o.dead && o.home === e.home && Math.abs(o.x - e.x) < 24) e.vx += (e.x < o.x || e.x === o.x && e.dir < 0 ? -1 : 1) * 900 * DT;
    e.x += e.vx * DT;
    const lo = e.home.x0 + 9, hi = e.home.x1 - 9;        // never step off home ground
    if (e.x < lo || e.x > hi) { e.x = Math.max(lo, Math.min(hi, e.x)); e.vx = 0; if (!sees) e.dir = e.x === lo ? 1 : -1; }
    e.run += Math.abs(e.vx) * DT;
    e.vy += GRAVITY * this.g * DT; e.y += e.vy * DT; e.hop -= DT;
    if (e.y >= e.home.y) {
      e.y = e.home.y; e.vy = 0;
      if (hops && sees && e.alert > 0.45 && e.hop <= 0) { e.vy = -330; e.hop = 1.1; }
    }
  }

  touch(p) {
    const near = (o, w, h) => Math.abs(o.x - p.x) < w && o.y > p.y - TALL - h && o.y < p.y + h;
    for (const o of this.truffles) if (!o.taken && near(o, 14, 8)) { o.taken = true; this.emit('truffle', o.x, o.y); }
    for (const o of this.stars) if (!o.taken && near(o, 17, 10)) { o.taken = true; this.emit('star', o.x, o.y); }
    for (const o of this.towels) if (!o.taken && !p.towel && near(o, 14, 6)) { o.taken = p.towel = true; this.emit('towel', o.x, o.y); }
    for (const c of this.checkpoints) if (!c.lit && Math.abs(c.x - p.x) < 14 && Math.abs(c.y - p.y) < 30) {
      for (const k of this.checkpoints) k.lit = false;
      c.lit = true; this.spawn = c; p.hp = this.hearts; this.emit('checkpoint', c.x, c.y);
    }
    for (const s of this.springs) if (p.vy >= 0 && s.t > 0.2 && Math.abs(s.x - p.x) < 14 && Math.abs(s.y - p.y) < 7) {
      Object.assign(p, { vy: -665, grounded: false, lift: null, cut: false, boosts: 1, coyote: 0 }); s.t = 0; this.emit('spring', s.x, s.y);
    }
    for (const e of this.enemies) {
      const lord = e.type === 'lord', head = lord ? 40 : TALL;
      if (e.dead || e.stun > 0.25 || Math.abs(e.x - p.x) > (lord ? 23 : 19) || p.y - e.y > TALL || e.y - p.y > head) continue;
      if (p.vy > e.vy + 20 && p.y < e.y - (lord ? 18 : 9)) {
        if (--e.hp > 0) e.stun = 0.9; else { e.dead = DT; this.stomps++; } p.boosts = 1; p.cut = false; p.grounded = false;
        p.vy = p.held ? -400 : -260; this.emit(e.dead ? 'stomp' : 'bonk', e.x, e.y, e);
      } else this.hurt(p, Math.sign(p.x - e.x) || 1);
    }
    for (const z of this.zaps) if (z.live && Math.abs(z.x - p.x) < 10 && p.y > z.top && p.y - TALL < z.y) this.hurt(p, Math.sign(p.x - z.x) || -p.dir);
    for (const z of this.crushers) if (z.gap < CRUSH - 4 && Math.abs(z.x - p.x) < 20 && p.y > z.y - z.gap - 30 && p.y - TALL < z.y - z.gap - 1 && p.y <= z.y + 1) this.hurt(p, Math.sign(p.x - z.x) || -p.dir);
    if (p.grounded && Math.abs(p.x - this.goal.x) < 10 && Math.abs(p.y - this.goal.y) < 2) {
      if (this.guarded) { if (!(this.t < this.told)) { this.told = this.t + 5; this.emit('locked', this.goal.x, this.goal.y); } return; }
      this.done = true; p.vx = 0; this.emit('clear', this.goal.x, this.goal.y); }
  }
  get guarded() { return this.enemies.some(e => e.type === 'lord' && !e.dead); }   // the boss jams the transporter
  hurt(p, away) {
    if (p.safe > 0) return;
    p.safe = 1.5;
    if (p.towel) { p.towel = false; Object.assign(p, { vx: away * 120, vy: -170, grounded: false, lift: null, cut: false }); this.emit('towelled', p.x, p.y); return; }   // a towel soaks up anything, once
    p.hp--;
    Object.assign(p, { vx: away * 170, vy: -230, grounded: false, lift: null, cut: false });
    this.emit('hurt', p.x, p.y);
    if (p.hp <= 0) this.die(p);
  }
  die(p) { p.dead = 1.1; p.vy = -330; p.vx *= 0.4; p.hp = 0; if (p.y > this.height) { p.dead = 0.4; p.vy = 0; } }
}
return Object.assign(World, { DT, RUN, WALK_ANIM, CRUSH, tubePath });
})();
