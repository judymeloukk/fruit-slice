// One digital pen. Everything on screen is a flat lumpy blob or a single uneven pen stroke: no gradients, no shine, no shadows.
import { TAU, canvas } from './paint.js';

export const INK = '#17131a', WHITE = '#ffffff', FRAMES = 3;
export const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export const wave = (t, s) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return (hash(i + s * 57.3) * (1 - u) + hash(i + 1 + s * 57.3) * u) * 2 - 1; };

/** A smooth hand path through the points. A point given twice in a row is a corner. */
export function trace(p, closed, step = 2.5) {
  const n = p.length, at = (i) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]), out = [], same = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]) < 0.01;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), L = Math.hypot(c[0] - b[0], c[1] - b[1]); if (L < 0.01) { out.push([b[0], b[1]]); continue; }
    const m = Math.max(2, Math.ceil(L / step)), t1 = same(a, b) ? [0, 0] : [(c[0] - a[0]) / 2, (c[1] - a[1]) / 2], t2 = same(c, d) ? [0, 0] : [(d[0] - b[0]) / 2, (d[1] - b[1]) / 2];
    for (let k = 0; k < m; k++) { const s = k / m, s2 = s * s, s3 = s2 * s, h1 = 2 * s3 - 3 * s2 + 1, h2 = s3 - 2 * s2 + s, h3 = -2 * s3 + 3 * s2, h4 = s3 - s2; out.push([h1 * b[0] + h2 * t1[0] + h3 * c[0] + h4 * t2[0], h1 * b[1] + h2 * t1[1] + h3 * c[1] + h4 * t2[1]]); }
  }
  if (!closed) out.push(p[n - 1]); return out;
}
/** The hand never keeps quite to the path. */
export const shaky = (q, s, amp) => { let d = 0; return q.map(([x, y], i) => { if (i) d += Math.hypot(x - q[i - 1][0], y - q[i - 1][1]); return [x + wave(d / 26, s) * amp, y + wave(d / 26, s + 9) * amp, d]; }); };
const line = (x, q) => { x.beginPath(); q.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); };

export function blob(x, p, c, s = 1, amp = 1.3) { line(x, shaky(trace(p, true), s, amp)); x.fillStyle = c; x.fill(); }
/** Keep whatever `fn` draws inside a blob. */
export function within(x, p, s, amp, fn) { x.save(); line(x, shaky(trace(p, true), s, amp)); x.clip(); fn(); x.restore(); }
/** A pen stroke: a little heavier where the hand slows, lighter where it flicks away. */
export function stroke(x, p, c, w = 5, s = 1, { closed = false, amp = 0.9, flick = 0 } = {}) {
  let q = trace(p, closed); if (closed) q = q.concat(q.slice(0, Math.min(8, q.length))); q = shaky(q, s, amp); const D = q[q.length - 1][2]; x.strokeStyle = c; x.lineCap = x.lineJoin = 'round';
  for (let i = 1; i < q.length; i++) { const d = q[i][2]; let k = 1 + wave(d / 34, s + 21) * 0.17; if (flick) k *= Math.min(1, 0.25 + (D - d) / (D * flick)); x.lineWidth = Math.max(0.6, w * k); x.beginPath(); x.moveTo(q[i - 1][0], q[i - 1][1]); x.lineTo(q[i][0], q[i][1]); x.stroke(); }
}
/** A round-ish shape as a hand puts it down. */
export const oval = (rx, ry = rx, s = 1, cx = 0, cy = 0, n = 9, j = 0.05) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU - 1.6 + (hash(i + s * 31) - 0.5) * 0.24, k = 1 + (hash(i * 3 + s * 17) - 0.5) * 2 * j; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; });
export const inset = (p, k, cx = 0, cy = 0) => p.map(([a, b]) => [cx + (a - cx) * k, cy + (b - cy) * k]);
/** A quick loop drawn round something, running past its own start. */
export const lasso = (x, X, Y, R, c, w, s, amp = 2) => stroke(x, [[-0.2, -1.02], [0.6, -0.86], [1.02, -0.1], [0.72, 0.74], [-0.12, 1.01], [-0.86, 0.6], [-1.03, -0.16], [-0.58, -0.9], [0.16, -1.12], [0.52, -1.06]].map(([a, b]) => [X + a * R, Y + b * R]), c, w, s, { amp, flick: 0.12 });
export const flick = (x, X, Y, a, r0, r1, c, w, s) => stroke(x, [[X + Math.cos(a) * r0, Y + Math.sin(a) * r0], [X + Math.cos(a + 0.05) * r1, Y + Math.sin(a + 0.05) * r1]], c, w, s, { amp: 0.4 });
/** Scribble a box in, back and forth, as far as k goes. */
export function scribble(x, X, Y, W, H, k, c, w, s, step = 7) { const p = []; for (let i = 0; i * step < W * k; i++) p.push([X + i * step + (i % 2 ? step * 0.7 : 0), Y + (i % 2 ? H - 1 : 1) + wave(i, s) * 1.6]); if (p.length > 1) stroke(x, p, c, w, s, { amp: 0.5 }); }
export const box = (x, X, Y, W, H, c, w, s, amp = 1.2) => stroke(x, [[X, Y + 1], [X, Y + 1], [X + W, Y - 1], [X + W, Y - 1], [X + W - 1, Y + H], [X + W - 1, Y + H], [X + 1, Y + H + 1], [X + 1, Y + H + 1]], c, w, s, { closed: true, amp });
export const star = (X, Y, R, n = 5, r = 0.45, s = 1) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU - TAU / 4 + (hash(i + s * 7) - 0.5) * 0.16, k = (i % 2 ? r : 1) * R * (1 + (hash(i * 5 + s) - 0.5) * 0.18), q = [X + Math.cos(a) * k, Y + Math.sin(a) * k]; p.push(q, q); } return p; };
export const dot = (x, X, Y, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, rx, ry, 0, 0, TAU); x.fill(); };

/** The same drawing done three times over, side by side: played in turn, the lines shiver a little like a flip book. `fn(x, frame)` draws around (0,0) in a box from -W/2 to W/2. */
export function frames(W, H, px, fn, n = FRAMES) { const k = px / W, c = canvas(px * n, Math.ceil(H * k)), x = c.getContext('2d'); for (let i = 0; i < n; i++) { x.save(); x.beginPath(); x.rect(px * i, 0, px, c.height); x.clip(); x.translate(px * (i + 0.5), c.height / 2); x.scale(k, k); fn(x, i); x.restore(); } c.frames = n; return c; }

/* ---------- handwriting ---------- */
export const FONT = '"Slice Hand", "Comic Sans MS", sans-serif';
/** Each letter exists twice in the font; the second one lives at U+E000 + its code. Repeated letters take turns so no two look stamped. */
export const letters = (t) => { let n = 0; return [...String(t).toLowerCase()].map((l) => { if (l === ' ') return l; const c = l === '’' ? 39 : l.codePointAt(0); return n++ % 2 && c < 0x1000 ? String.fromCodePoint(0xe000 + c) : l; }); };
/** One line of handwriting, its middle at (X, Y). Letters hop and lean a little. */
export function write(x, t, X, Y, size, c, { seed = 1, hop = 0.045, lean = 0.05, mid = true } = {}) {
  x.font = `${size}px ${FONT}`; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = c; const L = letters(t), w = L.map((l) => x.measureText(l).width), sum = w.reduce((a, b) => a + b, 0); let a = X - (mid ? sum / 2 : 0);
  L.forEach((l, i) => { x.save(); x.translate(a + w[i] / 2, Y + size * (0.26 + wave(i * 1.7, seed) * hop)); x.rotate(wave(i * 2.3, seed + 4) * lean); x.fillText(l, -w[i] / 2, 0); x.restore(); a += w[i]; }); return sum;
}
export const measure = (x, t, size) => { x.font = `${size}px ${FONT}`; return letters(t).reduce((a, l) => a + x.measureText(l).width, 0); };
