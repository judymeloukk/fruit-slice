// Which fingers are up? Each of them carries a sword. One of them leads: the follower holds on to that one, and the others go along with it.
// The index finger leads when several are up.
const FINGERS = { 8: 5, 12: 9, 16: 13, 20: 17 }; // fingertip -> its knuckle
const UP = 1.55, FOLDED = 1.3, WAIT = 3;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** How far each fingertip reaches from the wrist compared with its knuckle (about 1.9 straight, 1 folded). */
export const reach = (h) => Object.fromEntries(Object.entries(FINGERS).map(([tip, base]) => [tip, dist(h[tip], h[0]) / (dist(h[base], h[0]) || 1)]));

/** How straight a finger is: 1 is a stick, a folded one is about 0.55. */
const straight = (h, t) => dist(h[t], h[t - 3]) / (dist(h[t], h[t - 1]) + dist(h[t - 1], h[t - 2]) + dist(h[t - 2], h[t - 3]) || 1);
/** How far the thumb's tip stands off the first two fingers, in palms: folded it lies on them (under 0.37), stretched out it is about 0.5 away. */
const thumb = (h) => Math.min(...[5, 6, 9, 10].map((k) => dist(h[4], h[k]))) / (dist(h[0], h[9]) || 1);

export class FingerPicker {
  constructor() { this.reset(); }
  reset() { this.tip = 0; this.next = 0; this.n = 0; this.up5 = new Map(); this.known = false; }
  /** All raised fingers, thumb included. A new hand shows all of them at once; one that goes up later is seen twice first, and one that folds goes after two or three pictures. Call after `pick`. */
  raised(h) {
    const seen = { 4: ((d) => (d > 0.42 ? 1 : d > 0.36 ? 0 : -1))(thumb(h)) };
    for (const t of [8, 12, 16, 20]) { const r = this.r[t], s = straight(h, t); seen[t] = r > UP && s > 0.85 ? 1 : r < 1.15 || s < 0.7 ? -2 : r < 1.4 || s < 0.8 ? -1 : 0; }
    // a blurred hand is easily misread: with the index finger not clearly up the others have to be seen once more, and a thumb on its own longer
    const others = [8, 12, 16, 20].filter((t) => seen[t] > 0).length, need = (this.known ? 2 : 1) + (seen[8] > 0 || others > 2 ? 0 : 1); if (others) this.known = true;
    for (const t of [4, 8, 12, 16, 20]) {
      const k = this.up5.get(t) || 0; // above 0: up, and how often it was missed since (1 = never); below 0: how often it was seen but not yet trusted
      if (seen[t] > 0) this.up5.set(t, k > 0 || k - 1 <= -(t === 4 && !others ? 4 : need) ? 1 : k - 1);
      else if (k < 0) this.up5.set(t, 0); else if (k > 0) { const n = seen[t] ? k - seen[t] * (t === 4 ? 2 : 1) : 1; this.up5.set(t, n > WAIT ? 0 : n); }
    }
    return [8, 4, 12, 16, 20].filter((t) => this.up5.get(t) > 0);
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
