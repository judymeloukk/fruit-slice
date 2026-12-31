// Follows the fingertips of one hand from one camera frame to the next by matching small patches of the picture.
// One finger leads and is searched for far and wide. The others move with it, so each of them only needs a quick look around the place it should be.
// The hand model is accurate but slow, and it lets go of fast hands. This takes about a millisecond, so it can run
// on every camera frame; each model result then puts it back on the exact fingertip.
const KEEP = 12; // frames remembered, so a late model result can be replayed up to now
// reach: furthest move between two frames, in small-picture pixels. coast: ms it may go on alone after the model last saw the thing.
const STRAIGHT = 1.45, PATIENCE = 1500; // how straight a raised finger looks to the model, and how long (ms) to doubt answers that say otherwise
const NEAR = [4, 4], AGAIN = [6, 6], LEASH = 0.45; // how far around its place another finger is looked for (pixels), and how far it may stray from where the model saw it (finger lengths)
const GONE = 4, SLOW = 2; // so many answers in a row without a hand, while the picture moves less than so many pixels, mean that it is gone
const FINGER = { reach: [30, 22], coast: 1300, back: 0.42 }, HEAD = { reach: [12, 8], coast: 1200, back: 0.5 };

/** Small picture as brightness + redness, which is what sets a hand apart from most rooms. */
export function toPlanes(rgba, w, h) {
  const n = w * h, Y = new Uint8Array(n), C = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) { const r = rgba[j], g = rgba[j + 1]; Y[i] = (r + 2 * g + rgba[j + 2]) >> 2; const c = r - g + 96; C[i] = c < 0 ? 0 : c > 255 ? 255 : c; }
  return { Y, C, w, h };
}

export class Follower {
  constructor(kind = 'finger') { this.o = kind === 'head' ? HEAD : FINGER; this.frames = []; this.who = 0; this.reset(); }
  reset() { this.tip = null; this.more = []; this.slip = [0, 0]; this.v = [0, 0]; this.hand = null; this.sure = -1e9; this.good = -1e9; this.doubt = 0; this.miss = 0; }

  /** A new camera frame. Returns the fingertip in it (0..1), or null. */
  push(id, t, planes) {
    this.slip = [this.slip[0] * 0.55, this.slip[1] * 0.55]; for (const q of this.more) { q.sx *= 0.55; q.sy *= 0.55; } this.frames.push({ id, t, ...planes }); if (this.frames.length > KEEP) this.frames.shift();
    if (this.tip) { if (t - this.sure > this.o.coast) this.reset(); else this.advance(this.frames.at(-2), this.frames.at(-1)); }
    const p = this.where(); if (p) this.last = p; return p;
  }
  /** Every raised finger in the newest frame: { finger, x, y, kx, ky }. (kx, ky) leads from the fingertip back to the joint below it. */
  tips() {
    const p = this.where(), f = this.frames.at(-1); if (!p) return []; const all = this.hand.hide ? [] : [{ finger: this.finger, x: p.x, y: p.y, kx: this.hand.kx, ky: this.hand.ky }];
    for (const q of this.more) all.push({ finger: q.finger, x: (q.x + q.sx) / f.w, y: (q.y + q.sy) / f.h, kx: q.kx, ky: q.ky }); return all.filter((q) => q.x > -0.03 && q.y > -0.03 && q.x < 1.03 && q.y < 1.03);
  }
  /** The model's answer for an earlier frame: `hand` = { x, y, bx, by } (tip and base of the leading finger) with the others in `more`, or null when it found none. */
  correct(id, hand) {
    // The model loses fast hands all the time, so go on without it; `coast` decides when to give up. But a hand that stands still is easy to see: if it is not found then, it has left.
    if (!hand) { if (this.tip && ++this.miss >= GONE && Math.hypot(...this.v) < SLOW) this.reset(); return; } this.miss = 0;
    const k = this.frames.findIndex((f) => f.id === id); if (k < 0) return; const f = this.frames[k], { w, h } = f, seen = new Map(this.tips().map((q) => [q.finger, q]));
    // On a fast, blurred hand the model often takes a knuckle for the fingertip: the finger then looks folded. If we are on the finger already, that answer only proves the hand is still there.
    if (hand.up < STRAIGHT) { if (this.tip ? f.t - this.good < PATIENCE : ++this.doubt < 4) { this.sure = f.t; return; } } else { this.good = f.t; this.doubt = 0; }
    // a hand that turns up far from where the last one was is another hand, not a very long slash
    if (!this.tip && this.last && ((hand.side && hand.side !== this.side) || Math.hypot(hand.x - this.last.x, hand.y - this.last.y) > 0.6)) this.who++; this.side = hand.side;
    this.sure = f.t; this.finger = hand.finger; this.tip = [hand.x * w, hand.y * h]; const right = f.at && Math.hypot(f.at[0] - this.tip[0], f.at[1] - this.tip[1]) < 6; f.at = this.tip; const ax = hand.bx * w - this.tip[0], ay = hand.by * h - this.tip[1], len = Math.hypot(ax, ay) || 1;
    this.hand = { ax: ax / len, ay: ay / len, len, R: Math.round(Math.min(15, Math.max(6, len * 0.62))), kx: hand.kx, ky: hand.ky, hide: hand.hide, ...skinAlong(f, this.tip, ax, ay) };
    this.more = (hand.more || []).map((q) => { const x = q.x * w, y = q.y * h, ax = q.bx * w - x, ay = q.by * h - y, len = Math.hypot(ax, ay) || 1; return { finger: q.finger, x, y, sx: 0, sy: 0, ax: ax / len, ay: ay / len, len, R: Math.round(Math.min(10, Math.max(5, len * 0.42))), ox: x - this.tip[0], oy: y - this.tip[1], kx: q.kx, ky: q.ky, skin: skinAlong(f, [x, y], ax, ay) }; });
    for (let i = k + 1; i < this.frames.length && this.tip; i++) this.advance(this.frames[i - 1], this.frames[i], right && !!this.frames[i].go);
    // small corrections slide in over a few frames: a jump would look like a slash
    this.slip = [0, 0]; const now = this.where(), old = seen.get(this.finger); if (old && now) { const dx = (old.x - now.x) * w, dy = (old.y - now.y) * h; if (Math.hypot(dx, dy) < 9) this.slip = [dx, dy]; }
    for (const q of this.more) { const o = seen.get(q.finger); if (!o) continue; const dx = o.x * w - q.x, dy = o.y * h - q.y; if (Math.hypot(dx, dy) < 9) { q.sx = dx; q.sy = dy; } }
  }
  where() { const f = this.frames.at(-1); return this.tip && f ? { x: (this.tip[0] + this.slip[0]) / f.w, y: (this.tip[1] + this.slip[1]) / f.h, t: f.t, finger: this.finger } : null; }

  /** Move on from frame a to frame b. `near`: the way it went is already known, so look only around that. */
  advance(a, b, near = false) {
    const { ax, ay, len, R } = this.hand, cx = Math.round(this.tip[0] + ax * len * this.o.back), cy = Math.round(this.tip[1] + ay * len * this.o.back), m = match(a, b, cx, cy, R, this.v, this.hand, near ? AGAIN : this.o.reach, near ? b.go : undefined);
    if (!m) { this.reset(); return; }
    this.v = [m.dx, m.dy]; this.tip = [this.tip[0] + m.dx, this.tip[1] + m.dy]; const go = (b.go = [Math.round(m.dx), Math.round(m.dy)]); b.at = this.tip;
    for (const q of this.more) {
      const e = match(a, b, Math.round(q.x + q.ax * q.len * this.o.back), Math.round(q.y + q.ay * q.len * this.o.back), q.R, this.v, q.skin, NEAR, go) || m; q.x += e.dx; q.y += e.dy;
      const X = this.tip[0] + q.ox, Y = this.tip[1] + q.oy, d = Math.hypot(q.x - X, q.y - Y), far = q.len * LEASH; if (d > far) { q.x = X + ((q.x - X) * far) / d; q.y = Y + ((q.y - Y) * far) / d; }
    }
    if (this.tip[0] < -4 || this.tip[1] < -4 || this.tip[0] > a.w + 4 || this.tip[1] > a.h + 4) this.reset();
  }
}

/** The finger's own colour, taken along the middle of the finger. */
function skinAlong(f, tip, ax, ay) {
  let sy = 0, sc = 0, n = 0; for (let k = 0.2; k <= 1; k += 0.1) { const x = Math.round(tip[0] + ax * k), y = Math.round(tip[1] + ay * k); if (x < 0 || y < 0 || x >= f.w || y >= f.h) continue; sy += f.Y[y * f.w + x]; sc += f.C[y * f.w + x]; n++; }
  return n ? { sy: sy / n, sc: sc / n } : { sy: 150, sc: 130 };
}

const PX = new Int32Array(31 * 31), PW = new Float32Array(31 * 31);
/** Where did the patch around (cx, cy) in `a` go in `b`? Pixels that look like the finger count most, so the room behind it does not hold the patch back. */
function match(a, b, cx, cy, R, v, skin, [RX, RY], [ox, oy] = [0, 0]) {
  const { w, h } = a; let n = 0, sum = 0;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const X = cx + x, Yy = cy + y; if (X < 0 || Yy < 0 || X >= w || Yy >= h) continue; const i = Yy * w + X;
    const like = 1.5 - Math.abs(a.Y[i] - skin.sy) / 45 - Math.abs(a.C[i] - skin.sc) / 16, k = 0.07 + (like > 1 ? 1 : like > 0 ? like : 0); PX[n] = i; PW[n++] = k; sum += k;
  }
  if (n < 40 || sum < n * 0.09) return null;
  const all = { 1: 0, 5: 0 }; for (const e of [1, 5]) for (let i = 0; i < n; i += e) all[e] += PW[i];
  /** How badly the patch fits when moved by (dx, dy). Gives up as soon as it is sure to be worse than `limit`: most places are, and that saves most of the work. */
  const cost = (dx, dy, every, limit = 1e9) => {
    const far = 0.05 * Math.hypot(dx - v[0], dy - v[1]), q = all[every], stop = (limit - far) * q, o = dy * w + dx, Y = a.Y, C = a.C, Y2 = b.Y, C2 = b.C, end = w * h; let s = 0; if (stop <= 0) return 1e9;
    for (let i = 0, c = 0; i < n; i += every) { const p = PX[i], X = (p % w) + dx, j = p + o, k = PW[i]; if (X < 0 || X >= w || j < 0 || j >= end) s += k * 60; else { const e = Y[p] - Y2[j], g = C[p] - C2[j]; s += k * ((e < 0 ? -e : e) + 1.6 * (g < 0 ? -g : g)); } if ((++c & 7) === 0 && s > stop) return 1e9; }
    return s / q + far;
  };
  let bx = 0, by = 0, best = 1e9; const vx = Math.round(v[0]), vy = Math.round(v[1]);
  const look = (x, y, every) => { if (Math.abs(x - ox) > RX + 6 || Math.abs(y - oy) > RY + 6) return; const c = cost(x, y, every, best); if (c < best) { best = c; bx = x; by = y; } };
  look(vx, vy, 5); for (let y = oy - RY; y <= oy + RY; y += 2) for (let x = ox - RX; x <= ox + RX; x += 2) look(x, y, 5);
  best = 1e9; const X0 = bx, Y0 = by; look(X0, Y0, 1); for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x || y) look(X0 + x, Y0 + y, 1);
  const sub = (l, r) => { const d = l + r - 2 * best; return d > 1e-6 ? Math.max(-0.5, Math.min(0.5, (0.5 * (l - r)) / d)) : 0; };
  return { dx: bx + sub(cost(bx - 1, by, 1), cost(bx + 1, by, 1)), dy: by + sub(cost(bx, by - 1, 1), cost(bx, by + 1, 1)), cost: best };
}
