// The first page: the name falls in letter by letter, a hand slices it, and a crowd of fruit watches and jumps under the blade.
import { ART, drawFruit } from './art.js';
import { TAU, clamp } from './paint.js';
import { INK, WHITE, blob, frames, hash, stroke, wave } from './doodle.js';
import { JUICE, NAME, letter } from './title.js';

const CROWD = ['watermelon', 'orange', 'strawberry', 'pineapple', 'plum', 'redApple', 'lemon', 'peach', 'lime', 'mango', 'kiwi', 'pear', 'passion', 'coconut', 'banana', 'greenApple'], LOOP = 10.5;
const back = (t) => { const k = clamp(t, 0, 1) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; }, ease = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

export class Intro {
  constructor(c) { this.c = c; this.x = c.getContext('2d'); this.names = CROWD; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.t = 0; this.drops = []; this.halves = []; this.tips = []; this.jump = []; this.on = false; this.pic = new Map(); addEventListener('resize', () => this.on && this.size()); }
  start() { if (this.on) return; this.on = true; this.size(); this.last = performance.now(); const step = (t) => { if (!this.on) return; requestAnimationFrame(step); if (t - this.last < 14) return; const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t; this.move(dt); this.draw(); }; requestAnimationFrame(step); }
  stop() { this.on = false; this.pic.clear(); this.drops = []; this.halves = []; this.c.width = this.c.height = 1; }
  size() {
    const W = innerWidth, H = innerHeight, k = Math.min(devicePixelRatio || 1, 2); Object.assign(this, { W, H, k }); this.c.width = W * k; this.c.height = H * k; this.pic.clear();
    const u = Math.min(H * 0.212, W * 0.16) / 130, top = W < H * 0.8 ? 78 : H * 0.035; this.u = u; const gap = 107 * u, wide = [0, 1, 2, 3, 4].map((i) => (i - 2) * gap); this.at = NAME.map((l, i) => ({ l, x: W / 2 + wide[i % 5] + (i < 5 ? -0.12 : 0.12) * gap, y: top + (i < 5 ? 82 : 232) * u, a: wave(i * 1.9, 4) * 0.08 })); this.cut = { x: W / 2, y: top + 157 * u, a: -0.14 };
    const r = clamp(H * 0.088, 40, 96), n = Math.ceil(W / (r * 1.5)) + 1; this.r = r; this.crowd = Array.from({ length: n }, (_, i) => ({ name: this.names[(i * 7 + 2) % this.names.length], x: (i + 0.1) * (W / (n - 1.2)) - r * 0.2, y: H - r * (0.34 + hash(i) * 0.2), s: hash(i + 9) * 6, k: 0.92 + hash(i + 3) * 0.25, up: 0 }));
  }
  /** A fruit, whole or open, as a flip book. */
  fruit(name, inside) { const key = name + !!inside; if (!this.pic.has(key)) this.pic.set(key, frames(176, 186, Math.round(this.r * 2.8 * this.k), (x, f) => { x.translate(0, 6); drawFruit(x, name, f, { inside }); })); return this.pic.get(key); }
  get hand() { if (!this.pic.has('hand')) this.pic.set('hand', frames(180, 260, Math.round(this.r * 2.5 * this.k), (x, f) => {
    x.translate(0, -112); const s = 2 + f * 4; blob(x, [[-30, 176], [-30, 176], [36, 172], [36, 172], [42, 236], [42, 236], [-36, 238], [-36, 238]], '#f53b4c', s, 1.6); blob(x, [[-32, 120], [-20, 94], [8, 88], [36, 96], [46, 126], [36, 170], [8, 180], [-24, 172]], WHITE, s, 1.4); stroke(x, [[-4, 12], [-5, 60], [-8, 110]], WHITE, 27, s, { amp: 0.8 }); stroke(x, [[-34, 118], [-30, 146], [2, 142]], WHITE, 21, s);
    for (const a of [12, 28]) stroke(x, [[a, 96], [a + 3, 116]], INK, 4, s + a, { amp: 0.5, flick: 0.3 }); stroke(x, [[-20, 158], [-2, 156], [8, 144]], INK, 4, s, { amp: 0.6, flick: 0.3 }); stroke(x, [[9, 88], [8, 106]], INK, 4, s + 7, { amp: 0.5 }); })); return this.pic.get('hand'); }

  /* ---------- what happens when ---------- */
  move(dt) {
    const was = this.t; this.t += dt; if (this.calm) { this.t = Math.max(this.t, 2); return; } const t = this.t < 2 ? 0 : (this.t - 2) % LOOP, old = was < 2 ? 0 : (was - 2) % LOOP, hit = (at) => this.t > 2 && old < at && t >= at, { W, H, u } = this;
    // the hand: [starts, from, to] in the round of ten seconds. The title first, then a jump on the left, a jump on the right
    const L = this.cut, far = 310 * u, S = Math.min(W * 0.13, H * 0.23), swings = [[0.35, [L.x - far, L.y + far * 0.14], [L.x + far * 1.06, L.y - far * 0.15]], [4.35, [S - W * 0.1, H * 0.47], [S + W * 0.12, H * 0.31]], [7.35, [W - S + W * 0.1, H * 0.44], [W - S - W * 0.12, H * 0.33]]];
    this.tip = null; if (this.t > 2) for (const [at, a, b] of swings) { const q = t - at; if (q < -0.45 || q > 0.75) continue; const wind = ease((q + 0.45) / 0.4), go = ease(q / 0.2), out = ease((q - 0.42) / 0.33), side = Math.sign(b[0] - a[0]); this.tip = { x: a[0] + (b[0] - a[0]) * go + side * out * W * 0.12 - (1 - wind) * side * W * 0.14, y: a[1] + (b[1] - a[1]) * go + (1 - wind) * H * 0.5 + out * H * 0.75, cutting: q > 0 && q < 0.24, a: side * (-0.25 + go * 0.6) }; }
    if (this.tip) this.tips.push({ x: this.tip.x, y: this.tip.y, t: 0, cut: this.tip.cutting }); for (const p of this.tips) p.t += dt; this.tips = this.tips.filter((p) => p.t < 0.16);
    if (hit(0.46)) { this.split = 0; this.at.forEach((p, i) => { const y = L.y + (p.x - L.x) * Math.tan(L.a); for (let n = 0; n < 5; n++) this.drip(p.x + (hash(i * 9 + n) - 0.5) * 60 * u, y, JUICE[i], 1); }); } if (this.split !== undefined && (this.split += dt) > 2.3) this.split = undefined;
    for (const [at, side] of [[3.6, 0], [6.6, 1]]) if (hit(at)) { const mid = side ? W - S : S; this.jump = this.crowd.map((c) => [Math.abs(c.x - mid), c]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, c], i) => { c.up = 1; const top = H * (0.37 + i * 0.035); return { c, x: c.x, y: c.y, vx: ((mid + (i - 1) * this.r * 1.9 * (side ? -1 : 1)) * 1 - c.x) / 0.82, vy: -(c.y - top) * 2 / 0.82, g: (2 * (c.y - top)) / 0.82 ** 2, a: 0, w: (hash(at + i) - 0.5) * 2.4 }; }); this.jump.sort((a, b) => a.x - b.x); }
    for (const f of this.jump) { f.x += f.vx * dt; f.y += f.vy * dt + f.g * dt * dt / 2; f.vy += f.g * dt; f.a += f.w * dt; if (this.tip?.cutting && Math.abs(this.tip.x - f.x) < W * 0.045 && !f.dead) { f.dead = true; for (const d of [-1, 1]) this.halves.push({ name: f.c.name, k: f.c.k, d, x: f.x, y: f.y, vx: f.vx * 0.2 + d * 70, vy: -H * (0.34 + hash(f.x + d) * 0.12), a: f.a, w: d * (1.6 + hash(f.y) * 2), g: H * 1.9 }); for (let i = 0; i < 9; i++) this.drip(f.x, f.y, ART[f.c.name].cut.flesh, 1.5); } if (f.y > H + this.r) f.dead = true; if (f.dead) { f.c.up = -0.7; f.c.name = this.names[(this.names.indexOf(f.c.name) + 5) % this.names.length]; } } this.jump = this.jump.filter((f) => !f.dead);
    for (const h of this.halves) { h.x += h.vx * dt; h.y += h.vy * dt; h.vy += h.g * dt; h.a += h.w * dt; } this.halves = this.halves.filter((h) => h.y < H + this.r * 2); for (const d of this.drops) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += H * 1.7 * dt; d.t += dt; } this.drops = this.drops.filter((d) => d.t < d.life); for (const c of this.crowd) if (c.up < 0) c.up = Math.min(0, c.up + dt);
  }
  drip(x, y, c, k) { const a = -TAU / 4 + (Math.random() - 0.5) * 2.6, v = this.H * (0.18 + Math.random() * 0.5) * k * 0.8; this.drops.push({ x, y, c, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: this.u * (5 + Math.random() * 9), t: 0, life: 0.5 + Math.random() * 0.5 }); }

  /* ---------- drawing ---------- */
  put(c, x, y, w, a, f) { const X = this.x, n = c.frames, W = c.width / n, h = (w * c.height) / W; X.save(); X.translate(x, y); if (a) X.rotate(a); X.drawImage(c, W * (f % n), 0, W, c.height, -w / 2, -h / 2, w, h); X.restore(); }
  draw() {
    const { x, W, H, k, t, u, r } = this, beat = Math.floor(t * 5); x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#4a63e8'; x.fillRect(0, 0, W, H);
    // a sun of paper strips behind everything, turned a little at every beat
    x.fillStyle = '#5a73f0'; const R = Math.hypot(W, H), cy = this.cut.y; for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + Math.floor(t * 8) * 0.0045, w = 0.115 + hash(i) * 0.03; x.beginPath(); x.moveTo(W / 2 + Math.cos(a) * 20, cy + Math.sin(a) * 20); x.lineTo(W / 2 + Math.cos(a - w) * R, cy + Math.sin(a - w) * R); x.lineTo(W / 2 + Math.cos(a + w) * R, cy + Math.sin(a + w) * R); x.fill(); }
    for (const f of this.jump) this.put(this.fruit(f.c.name), f.x, f.y, r * 2.8 * f.c.k, f.a, beat); this.title(beat);
    for (const h of this.halves) { x.save(); x.translate(h.x, h.y); x.rotate(h.a); x.beginPath(); x.rect(h.d < 0 ? -r * 2 : 0, -r * 2, r * 2, r * 4); x.clip(); x.rotate(0); this.put(this.fruit(h.name, true), 0, 0, r * 2.8 * h.k, 0, beat); x.restore(); }
    for (const d of this.drops) { const q = Math.min(1, (d.life - d.t) * 5); x.fillStyle = d.c; x.save(); x.translate(d.x, d.y); x.rotate(Math.atan2(d.vy, d.vx)); x.beginPath(); x.ellipse(0, 0, d.r * 1.35 * q, d.r * 0.8 * q, 0, 0, TAU); x.fill(); x.restore(); }
    this.slash(); if (this.tip) this.put(this.hand, this.tip.x + Math.sin(this.tip.a) * -r * 0.1, this.tip.y + r * 1.5, r * 2.3, this.tip.a * 0.5, beat);
    this.crowd.forEach((c, i) => { if (c.up > 0) return; const hop = Math.abs(Math.sin(t * 3.1 + c.s)) ** 1.5 * r * 0.16, cheer = this.split !== undefined && this.split < 1.4 ? Math.abs(Math.sin(this.split * 7 + c.s)) * r * 0.42 : 0, drop = back((t - 0.2 - i * 0.05) / 0.5); this.put(this.fruit(c.name), c.x, c.y - hop - cheer + (1 - drop) * r * 2.4 - c.up * r * 3.4, r * 2.8 * c.k, Math.sin(t * 1.7 + c.s) * 0.07, beat + i); });
  }
  title(beat) {
    const { x, t, u, W, H, cut: L } = this, px = Math.round(150 * u * this.k), all = () => this.at.forEach((p, i) => { const q = this.calm ? 1 : back((t - 0.15 - i * 0.075) / 0.42), y = p.y - (1 - q) * (p.y + 160 * u), hop = Math.sin(t * 2.2 + i * 0.9) * 2.4 * u; this.put(letter(p.l, px), p.x, y + hop, 150 * u, p.a + (1 - Math.min(1, q)) * (i % 2 ? 0.5 : -0.5), beat + i); });
    const s = this.split; if (s === undefined) { all(); return; } const o = s < 1.5 ? Math.min(1, s / 0.16) * (1 + Math.min(1, s) * 0.12) : 1.12 * (1 - back((s - 1.5) / 0.4)), dx = 15 * u * o, dy = 13 * u * o, far = W + H;
    for (const d of [-1, 1]) { x.save(); x.translate(-d * dx, d * dy); x.beginPath(); const at = (q) => [L.x + Math.cos(L.a) * q, L.y + Math.sin(L.a) * q]; x.moveTo(...at(-far)); x.lineTo(...at(far)); x.lineTo(L.x + far, L.y + d * far); x.lineTo(L.x - far, L.y + d * far); x.closePath(); x.clip(); all(); x.restore(); }
  }
  /** The white stroke behind the fingertip, as in the game. */
  slash() { const { x, u } = this, p = this.tips.filter((q) => q.cut); if (p.length < 2) return; const n = p.length, w = 17 * u, up = [], down = []; p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, k = (i / (n - 1)) * (1 - q.t / 0.16) * w; up.push([q.x - ((b.y - a.y) / d) * k, q.y + ((b.x - a.x) / d) * k]); down.unshift([q.x + ((b.y - a.y) / d) * k, q.y - ((b.x - a.x) / d) * k]); }); x.fillStyle = WHITE; x.beginPath(); [...up, ...down].forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.fill(); }
}
