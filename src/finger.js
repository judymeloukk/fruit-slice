// Which fingers are up? Each of them carries a sword. One of them leads: the follower holds on to that one, and the others go along with it.
// The index finger leads when several are up.
const FINGERS = { 8: 5, 12: 9, 16: 13, 20: 17 }; // fingertip -> its knuckle
const UP = 1.55, FOLDED = 1.3, WAIT = 3, THUMB = [1.35, 1.15]; // the thumb is up when its tip is far from the little finger's knuckle
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** How far each fingertip reaches from the wrist compared with its knuckle (about 1.9 straight, 1 folded). */
export const reach = (h) => Object.fromEntries(Object.entries(FINGERS).map(([tip, base]) => [tip, dist(h[tip], h[0]) / (dist(h[base], h[0]) || 1)]));

const thumb = (h) => dist(h[4], h[17]) / (dist(h[5], h[17]) || 1);

export class FingerPicker {
  constructor() { this.reset(); }
  reset() { this.tip = 0; this.next = 0; this.n = 0; this.up5 = new Map(); }
  /** All raised fingers, thumb included. A finger shows at once, and goes only after a few pictures in a row without it. Call after `pick`. */
  raised(h) {
    for (const [n, r, up, low] of [[4, thumb(h), ...THUMB], ...Object.entries(this.r).map(([n, r]) => [+n, r, UP, FOLDED])]) { if (r > up) this.up5.set(n, 0); else if (r < low && this.up5.has(n)) { const k = this.up5.get(n) + 1; if (k >= WAIT) this.up5.delete(n); else this.up5.set(n, k); } else if (this.up5.has(n)) this.up5.set(n, 0); }
    return [...this.up5.keys()];
  }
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
