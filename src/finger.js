// Which finger is the player using? The raised one. The index finger wins when several are up.
const FINGERS = { 8: 5, 12: 9, 16: 13, 20: 17 }; // fingertip -> its knuckle
const UP = 1.55, FOLDED = 1.3, WAIT = 3;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** How far each fingertip reaches from the wrist compared with its knuckle (about 1.9 straight, 1 folded). */
export const reach = (h) => Object.fromEntries(Object.entries(FINGERS).map(([tip, base]) => [tip, dist(h[tip], h[0]) / (dist(h[base], h[0]) || 1)]));

export class FingerPicker {
  constructor() { this.reset(); }
  reset() { this.tip = 0; this.next = 0; this.n = 0; }
  /** h: the 21 points of one hand in 3D. Returns the number of the fingertip that cuts; `up` then says how straight that finger is. */
  pick(h) { const n = this.choose((this.r = reach(h))); this.up = this.r[n]; return n; }
  choose(r) {
    const up = [8, 12, 16, 20].filter((t) => r[t] > UP), want = up.includes(8) ? 8 : up.sort((a, b) => r[b] - r[a])[0];
    if (!this.tip) return (this.tip = want || 8);
    // stay on the same finger while it is up, and never jump because of one blurred frame
    if (!want || want === this.tip || r[this.tip] > FOLDED) { this.n = 0; return this.tip; }
    if (want !== this.next) { this.next = want; this.n = 0; } if (++this.n >= WAIT) { this.tip = want; this.n = 0; } return this.tip;
  }
}
