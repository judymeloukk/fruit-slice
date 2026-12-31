// The name of the game, every letter cut out of a different fruit: a rind, some flesh and the seeds along the pen stroke.
import { TAU } from './paint.js';
import { INK, blob, frames, hash, shaky, stroke, trace } from './doodle.js';

const LEAF = '#1fae3c';
/** Pen strokes in a box about 100 wide and 130 high, the middle at (0, 0). A point given twice is a corner. */
const PEN = {
  F: [[[40, -57], [-30, -59], [-30, -59], [-33, 61]], [[-31, 2], [22, -1]]], R: [[[-33, 62], [-32, -58], [-32, -58], [10, -59], [37, -31], [10, 0], [-31, 4]], [[-2, 4], [38, 61]]],
  U: [[[-39, -60], [-37, 8], [-22, 50], [2, 60], [26, 49], [38, 8], [39, -60]]], I: [[[-6, -60], [6, -2], [-5, 61]]], T: [[[-43, -54], [44, -58]], [[1, -56], [2, 62]]],
  S: [[[34, -42], [6, -61], [-29, -47], [-28, -18], [6, 2], [33, 24], [28, 53], [-4, 63], [-36, 46]]], L: [[[-28, -61], [-31, 58], [-31, 58], [37, 56]]], J: [[[6, -60], [-5, 0], [5, 61]]],
  C: [[[38, -40], [8, -61], [-27, -44], [-39, 0], [-28, 43], [8, 62], [40, 42]]], E: [[[38, -58], [-31, -58], [-31, -58], [-33, 58], [-33, 58], [40, 56]], [[-31, 0], [24, -2]]],
};
/** The path under a stroke, for putting seeds on it: points with their direction. */
const walk = (p, s, step, from = step * 0.5) => { const q = shaky(trace(p), s, 1.6), out = []; let next = from; for (let i = 1; i < q.length; i++) if (q[i][2] >= next) { const a = Math.atan2(q[i][1] - q[i - 1][1], q[i][0] - q[i - 1][0]); out.push([q[i][0], q[i][1], a]); next += step; } return out; };
const pip = (x, X, Y, a, r, c, s) => { x.save(); x.translate(X, Y); x.rotate(a); blob(x, [[-r * 1.5, 0], [-r * 1.5, 0], [r * 0.3, -r * 0.8], [r * 1.2, 0], [r * 0.3, r * 0.8]], c, s, 0.4); x.restore(); };
const pips = (c, r = 3.6, step = 19, off = 5) => (x, p, s) => walk(p, s, step).forEach(([X, Y, a], i) => { const o = (i % 2 ? 1 : -1) * off; pip(x, X - Math.sin(a) * o, Y + Math.cos(a) * o, a + (hash(i + s) - 0.5) * 1.6, r, c, i); });
const ticks = (c, w = 3.4) => (x, p, s) => walk(p, s, 15, 9).forEach(([X, Y, a], i) => stroke(x, [[X - Math.sin(a) * 9 - Math.cos(a) * 3, Y + Math.cos(a) * 9 - Math.sin(a) * 3], [X + Math.sin(a) * 9 + Math.cos(a) * 3, Y - Math.cos(a) * 9 + Math.sin(a) * 3]], c, w, i, { amp: 0.3 }));
const leaf = (x, X, Y, a, L, c = LEAF) => { x.save(); x.translate(X, Y); x.rotate(a); blob(x, [[0, 0], [0, 0], [L * 0.45, -L * 0.26], [L, 0], [L, 0], [L * 0.45, L * 0.26]], c, 3, 0.8); x.restore(); };
const tuft = (x, X, Y, n, L, spread = 0.5) => { for (let i = 0; i < n; i++) leaf(x, X + (i - (n - 1) / 2) * 6, Y, -TAU / 4 + (i - (n - 1) / 2) * spread, L * (1 - Math.abs(i - (n - 1) / 2) * 0.12)); };

/** rind, pale edge and flesh from the outside in; what lies on top; what the juice looks like. */
const SKIN = {
  F: { rind: '#119a3b', pale: '#e2f7bd', flesh: '#f53b4c', on: pips(INK), juice: '#f53b4c' },
  R: { rind: '#ff8a14', pale: '#fff1cf', flesh: '#ffa928', on: ticks('#ffe1a1'), juice: '#ff9d1f', top: (x) => leaf(x, -30, -74, -0.5, 34) },
  U: { rind: '#8b5a2b', pale: '#b9ec6a', flesh: '#79cf35', on: (x, p, s) => { stroke(x, p, '#f3ffd2', 6, s, { amp: 1.6 }); pips(INK, 2.7, 12, 9)(x, p, s); }, juice: '#86d63c' },
  I: { rind: '#ffcf1f', pale: '#fff0a6', flesh: '#fffbe2', on: pips('#a9823c', 2.2, 17, 3), juice: '#ffe681', top: (x) => { stroke(x, [[-7, -78], [-6, -84]], '#6b4a22', 13, 2); stroke(x, [[-6, 79], [-7, 84]], '#6b4a22', 13, 4); } },
  T: { rind: '#e8263b', pale: '#ff5163', flesh: '#ff5163', on: pips('#ffe26a', 3.2, 16, 7), juice: '#ff5163', top: (x) => tuft(x, 0, -70, 5, 25, 0.62) },
  S: { rind: '#f03a9c', pale: '#ff9ed0', flesh: '#ffffff', on: pips(INK, 2.7, 11, 7), juice: '#ff7fc0', top: (x) => { for (const [a, b, q] of [[-44, -38, 3.5], [46, 28, -0.15], [-46, 46, 2.7], [14, -74, -1.0]]) leaf(x, a, b, q, 27, '#8fd83a'); } },
  L: { rind: '#1f9d36', pale: '#f0ffcf', flesh: '#a5e143', on: ticks('#eaffb4'), juice: '#a5e143' },
  J: { rind: '#6d2399', pale: '#f3dcff', flesh: '#ffbe1a', on: pips(INK, 3.3, 14, 5), juice: '#ffbe1a' },
  C: { rind: '#e2213a', pale: '#fff6d8', flesh: '#fff1c4', on: (x, p, s) => walk(p, s, 46, 46).forEach(([X, Y, a], i) => pip(x, X, Y, a, 5, '#6b3a1c', i)), juice: '#ffd9a0', top: (x) => { stroke(x, [[-4, -76], [-1, -94]], '#6b3a1c', 7, 2); leaf(x, 0, -86, -0.35, 32); } },
  E: { rind: '#dd8e0b', pale: '#ffd52b', flesh: '#ffd52b', on: ticks('#e79a12', 3), juice: '#ffd52b', top: (x) => tuft(x, -4, -72, 5, 38, 0.36) },
};
export const NAME = [...'FRUIT', ...'SLJCE'], JUICE = NAME.map((l) => SKIN[l].juice);
const art = new Map();
/** One letter as a little flip book, about `px` pixels wide. The box it stands on is 150 x 210. */
export function letter(l, px) { const key = l + px; if (!art.has(key)) art.set(key, frames(150, 210, px, (x, f) => { const { rind, pale, flesh, on, top } = SKIN[l], s = 3 + f * 5, o = { amp: 1.6 }; top?.(x); for (const [c, w] of [[rind, 45], [pale, 33], [flesh, 26]]) for (const p of PEN[l]) stroke(x, p, c, w, s, o); for (const p of PEN[l]) on(x, p, s); })); return art.get(key); }
