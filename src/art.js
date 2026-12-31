// How each fruit is doodled: `body` is flat blobs in drawing order (the one called `main` is what gets cut), then a few quick lines, then two dots for eyes.
// `cut` is what shows inside: a rind, the flesh, and whatever is in it. Units: about 60 to a fruit's edge, y down.
import { TAU } from './paint.js';
import { INK, WHITE, blob, dot, flick, hash, inset, oval, stroke, trace, wave, within } from './doodle.js';

const g = '#1fbf3a', gd = '#0c7d2c', stem = '#5b2d10';
const ticks = (list, c, w = 4) => list.map(([a, b, dx = 1.5, dy = 5]) => [[[a, b], [a + dx, b + dy]], c, w]);
const spokes = (n, r0, r1, c, w = 4, cx = 0, cy = 0, s = 0.3) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + s + (hash(i + n) - 0.5) * 0.2; return [[[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]], c, w]; });
const leaf = (a, b, k = 1, c = g) => [[[0, 0], [0, 0], [16, -21], [40, -17], [40, -17], [26, 1]].map(([u, v]) => [a + u * k, b + v * k]), c];
const seeds = (n, r, c, w = 5, len = 0.13, s = 0.2) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + s, q = r * (0.9 + hash(i + n) * 0.22); return [[[Math.cos(a) * q, Math.sin(a) * q], [Math.cos(a) * q * (1 + len), Math.sin(a) * q * (1 + len)]], c, w]; });

const APPLE = [[-4, -34], [16, -46], [44, -36], [53, -2], [42, 34], [18, 50], [-4, 43], [-26, 50], [-47, 28], [-53, -8], [-38, -38], [-18, -44]];
const BANANA = [[-56, -30], [-56, -30], [-42, -38], [-42, -38], [-26, 0], [10, 20], [48, 14], [48, 14], [58, 26], [58, 26], [30, 46], [-12, 44], [-44, 16]], PEEL = [[-49, -28], [-49, -28], [-43, -31], [-43, -31], [-30, 4], [8, 27], [48, 21], [48, 21], [51, 26], [51, 26], [28, 39], [-10, 37], [-39, 12]];
const PEAR = [[2, -58], [18, -50], [22, -26], [40, 0], [44, 26], [26, 49], [-4, 54], [-34, 46], [-46, 20], [-36, -4], [-20, -28], [-14, -51]];
const LEMON = [[-60, 3], [-60, 3], [-50, -9], [-36, -32], [-2, -42], [32, -34], [50, -9], [61, -4], [61, -4], [52, 10], [36, 33], [2, 42], [-32, 34], [-50, 12]];
const MANGO = [[-8, -46], [22, -47], [47, -24], [52, 8], [34, 36], [2, 46], [-34, 40], [-54, 16], [-48, -12], [-30, -28]];
const STRAW = [[-4, -36], [28, -42], [48, -20], [40, 14], [16, 44], [-4, 56], [-22, 40], [-44, 10], [-47, -20], [-30, -40]];
const PINE = [[-2, -31], [32, -25], [46, 4], [42, 42], [16, 62], [-20, 60], [-44, 38], [-47, 2], [-30, -25]];
const MELON = [[-4, -58], [30, -55], [55, -30], [62, 6], [49, 42], [14, 60], [-26, 56], [-55, 32], [-62, -4], [-47, -40]];
const POM = [[0, -50], [32, -45], [55, -20], [57, 14], [36, 44], [0, 54], [-34, 46], [-56, 18], [-54, -18], [-32, -44]];
const banana = (skin, dark, tip = '#6b4310') => ({ r: 60, A: 63, main: 0, body: [[BANANA, skin]], lines: [[[[-44, -20], [-26, 14], [8, 31], [44, 24]], dark, 3.6], [[[-55, -30], [-43, -37]], tip, 7], [[[49, 15], [57, 25]], tip, 6]], eyes: [4, 22, 11], cut: { rind: skin, flesh: '#fff0b8', inner: PEEL, lines: ticks([[-34, 6, 1, 1], [-18, 21, 1, 1], [0, 30, 1, 1], [18, 32, 1, 1], [36, 28, 1, 1]], '#d9b45c', 5) } });

export const ART = {
  watermelon: { r: 62, A: 65, px: 512, main: 0, body: [[MELON, '#4fd04f'], [[[-16, -56], [-16, -56], [-33, -30], [-28, -20], [-45, 0], [-38, 14], [-46, 36], [-46, 36], [-28, 14], [-31, 2], [-16, -22], [-22, -30], [-8, -57], [-8, -57]], gd, 1], [[[2, -58], [2, -58], [-6, -28], [2, -16], [-10, 8], [0, 22], [-8, 59], [-8, 59], [6, 58], [6, 58], [14, 24], [6, 10], [16, -14], [8, -28], [12, -56], [12, -56]], gd, 1], [[[24, -54], [24, -54], [32, -28], [28, -16], [44, 4], [36, 18], [38, 48], [38, 48], [48, 40], [48, 40], [50, 18], [57, 2], [42, -18], [46, -30], [34, -51], [34, -51]], gd, 1]], lines: [], eyes: [24, 24, 14], cut: { rind: '#1faa40', flesh: '#f53b4c', k: 0.83, lines: [...seeds(9, 33, '#3b0d16', 5.4), ...seeds(4, 14, '#3b0d16', 5, 0.35, 0.9)] } },
  orange: { r: 50, A: 69, main: 0, body: [[[[2, -47], [32, -38], [50, -10], [45, 26], [18, 47], [-18, 45], [-45, 22], [-49, -12], [-29, -39]], '#ff921c'], leaf(4, -45)], lines: [[[[-28, -14], [-26, -12]], '#d96b06', 4], [[[-14, -27], [-12, -26]], '#d96b06', 4], [[[-32, 8], [-30, 10]], '#d96b06', 4], [[[-16, 28], [-14, 29]], '#d96b06', 4]], eyes: [14, 6, 13], cut: { rind: '#ff8a12', flesh: '#ffc25a', k: 0.8, lines: spokes(7, 3, 36, '#ff921c', 4) } },
  lemon: { r: 52, A: 65, main: 0, body: [[LEMON, '#ffe02e'], leaf(-6, -40, 0.62)], lines: ticks([[-34, -8, 2, 1], [-22, -20, 2, 1], [-30, 10, 2, 1], [-14, 24, 2, 1], [28, -18, 2, 1]], '#d9ac00'), eyes: [12, 5, 13], cut: { rind: '#ffe02e', flesh: '#fff7b5', k: 0.8, lines: spokes(7, 3, 30, '#ffdf3d', 4) } },
  lime: { r: 47, A: 60, main: 0, body: [[[[-6, -42], [24, -38], [44, -16], [54, -6], [54, -6], [46, 12], [30, 36], [0, 44], [-30, 36], [-46, 10], [-44, -18], [-28, -36]], '#56b81f']], lines: [...ticks([[-28, -10, 2, 1], [-14, -24, 2, 1], [-28, 12, 2, 1], [-8, 30, 2, 1], [28, -14, 2, 1]], '#2f8410'), [[[48, -6], [54, -5]], '#2f8410', 6]], eyes: [10, 5, 12], cut: { rind: '#56b81f', flesh: '#d8f58c', k: 0.8, lines: spokes(7, 3, 30, '#a5db4a', 4) } },
  redApple: { r: 54, A: 72, main: 0, body: [[APPLE, '#ee2f3a'], leaf(4, -44, 1)], lines: [[[[-3, -34], [-6, -50], [-12, -62]], stem, 6]], eyes: [12, 4, 14], cut: { rind: '#ee2f3a', flesh: '#fff1c9', k: 0.85, lines: [[[[-1, -30], [-4, 0], [-1, 32]], '#ecd48c', 3.6], ...ticks([[-15, 2, -2, 9], [11, 2, 2, 9]], stem, 6.5)] } },
  greenApple: { r: 54, A: 72, main: 0, body: [[APPLE.map(([a, b]) => [-a * 0.98, b]), '#9be035'], leaf(-2, -44, 1, gd)], lines: [[[[0, -34], [2, -50], [-4, -63]], stem, 6]], eyes: [-10, 6, 14], cut: { rind: '#8bd62e', flesh: '#fbfbdc', k: 0.85, lines: [[[[1, -30], [3, 0], [1, 32]], '#d9e08e', 3.6], ...ticks([[-13, 2, -2, 9], [13, 2, 2, 9]], stem, 6.5)] } },
  kiwi: { r: 48, A: 54, main: 0, body: [[[[0, -46], [34, -35], [48, -4], [38, 31], [6, 47], [-30, 39], [-48, 8], [-38, -29]], '#a3713a']], lines: [...ticks([[-28, -16, 4, 6], [-10, -32, 4, 6], [14, -28, 4, 6], [-34, 8, 4, 6], [-14, 24, 4, 6], [10, 30, 4, 6], [32, -8, 4, 6]], '#744a1c', 3.6)], eyes: [6, 4, 13], cut: { rind: '#8a5a24', flesh: '#84d943', k: 0.83, blobs: [[[[0, -13], [13, -6], [12, 9], [-2, 14], [-14, 6], [-11, -8]], '#f2f7cf']], lines: seeds(10, 22, '#1d2b10', 4, 0.18) } },
  peach: { r: 51, A: 69, main: 0, body: [[[[4, -40], [30, -46], [51, -22], [48, 16], [26, 42], [0, 53], [-28, 43], [-49, 16], [-51, -20], [-28, -46]], '#ff9d78'], leaf(6, -41, 0.9)], lines: [[[[3, -40], [-9, -18], [-10, 4]], '#e2633f', 4.6]], eyes: [14, 8, 13], cut: { rind: '#ff8f66', flesh: '#ffd36e', k: 0.88, blobs: [[oval(17, 21, 4), '#a34a22']], lines: ticks([[-5, -8, 1, 7], [5, 0, -1, 8]], '#7a3010', 3.4) } },
  mango: { r: 54, A: 60, main: 0, body: [[MANGO, '#ffb01f'], [[[-8, -46], [22, -47], [46, -25], [51, 2], [51, 2], [32, -10], [18, -26], [-14, -30], [-14, -30]], '#f4603f', 1]], lines: [[[[-10, -44], [-14, -53]], stem, 6]], eyes: [-2, 8, 13], cut: { rind: '#f59a1c', flesh: '#ffd640', k: 0.88, blobs: [[oval(27, 15, 6), '#fbf0b4']], lines: ticks([[-14, -3, 12, 1], [4, 4, 11, -1]], '#dcb95a', 3.4) } },
  pear: { r: 52, A: 74, main: 0, body: [[PEAR, '#cfe03a'], leaf(4, -55, 0.62)], lines: [[[[2, -56], [0, -66], [5, -72]], stem, 6], ...ticks([[-24, 18, 1, 1], [-14, 32, 1, 1], [-26, 32, 1, 1], [28, 22, 1, 1], [-8, -30, 1, 1]], '#93a313', 4.6)], eyes: [6, 14, 13], cut: { rind: '#b9cc26', flesh: '#fffbe0', k: 0.86, lines: [[[[2, -40], [0, 0], [-1, 40]], '#e3dfa0', 3.6], ...ticks([[-12, 14, -2, 9], [10, 14, 2, 9]], stem, 6)] } },
  plum: { r: 48, A: 60, main: 0, body: [[[[4, -40], [28, -42], [48, -14], [42, 24], [14, 47], [-18, 45], [-44, 22], [-48, -14], [-26, -41]], '#8f43c4']], lines: [[[[3, -40], [-8, -18], [-8, 8]], '#61239a', 4.6], [[[3, -38], [6, -54]], stem, 6]], eyes: [14, 6, 13], cut: { rind: '#7a2fae', flesh: '#ffb04d', k: 0.86, blobs: [[oval(14, 19, 9), '#8a4a20']], lines: ticks([[-3, -7, 1, 8]], '#5f2d0e', 3.4) } },
  passion: { r: 48, A: 54, main: 0, body: [[oval(48, 47, 12), '#6d2358']], lines: ticks([[-26, -14, 1, 1], [-10, -28, 1, 1], [-30, 8, 1, 1], [-14, 26, 1, 1], [24, -20, 1, 1], [28, 24, 1, 1]], '#a1518a', 5), eyes: [9, 3, 13, WHITE], cut: { rind: '#6d2358', flesh: '#f7e4ea', k: 0.84, blobs: [[oval(30, 29, 5, 0, 0, 9, 0.1), '#ffb81c']], lines: [...seeds(7, 18, '#33210a', 6, 0.2), ...ticks([[-3, -2, 2, 4]], '#33210a', 6)] } },
  coconut: { r: 52, A: 57, main: 0, body: [[oval(52, 51, 3), '#80502b']], lines: [[[[-40, -10], [-34, -28], [-20, -40]], '#57320f', 3.6], [[[-41, 12], [-32, 32], [-18, 42]], '#57320f', 3.6], [[[24, 41], [38, 28], [43, 10]], '#57320f', 3.6], [[[18, -43], [32, -34], [41, -18]], '#57320f', 3.6], [[[9, 19], [9.5, 20]], '#2c1604', 9]], eyes: [9, 4, 18, '#2c1604', 1.45], cut: { rind: '#80502b', flesh: '#ffffff', k: 0.85, blobs: [[oval(27, 26, 8), '#dfe9ec']], lines: [] } },
  pineapple: { r: 60, A: 84, px: 448, main: 1, body: [[[[-28, -22], [-28, -22], [-52, -48], [-52, -48], [-26, -44], [-26, -44], [-24, -74], [-24, -74], [-4, -52], [-4, -52], [14, -80], [14, -80], [18, -51], [18, -51], [46, -62], [46, -62], [30, -20], [30, -20]], g], [PINE, '#ffc21c']], lines: [[[[-40, -4], [-6, 26], [22, 56]], '#d98a00', 3.6], [[[-14, -27], [18, 6], [42, 28]], '#d98a00', 3.6], [[[36, -14], [2, 18], [-32, 48]], '#d98a00', 3.6], [[[6, -28], [-24, 0], [-45, 18]], '#d98a00', 3.6]], eyes: [14, 30, 13], cut: { rind: '#e39a00', flesh: '#ffe35e', k: 0.87, cy: 16, blobs: [[[[-1, -10], [9, 0], [10, 30], [0, 44], [-10, 32], [-9, 0]], '#fff3ad']], lines: [[[-26, 0], [-30, 16], [-25, 34], [25, -1], [30, 16], [25, 33]].map(([a, b], i) => [[[a, b], [a * 0.68, b * 0.8 + 3]], '#e8b51c', 3.6, i])].flat() } },
  banana: { ...banana('#ffd52b', '#dda400') },
  strawberry: { r: 50, A: 66, main: 0, body: [[STRAW, '#f0304a'], [[[-34, -43], [-34, -43], [-8, -46], [-3, -62], [-3, -62], [8, -47], [34, -45], [34, -45], [20, -30], [20, -30], [8, -34], [2, -20], [2, -20], [-8, -33], [-24, -27], [-24, -27]], g]], lines: ticks([[-28, -10, 1, 5], [-16, 16, 1, 5], [28, -14, 0, 5], [-2, 36, 0, 4], [22, 14, -1, 5]], '#ffd36b'), eyes: [1, 0, 13], cut: { rind: '#f0304a', flesh: '#ff8590', k: 0.84, blobs: [[[[0, -20], [13, -10], [8, 12], [0, 28], [-8, 12], [-13, -10]], '#ffe6e2']], lines: [] } },
  pomegranate: { r: 56, A: 74, px: 512, main: 1, body: [[[[-15, -44], [-15, -44], [-22, -68], [-22, -68], [-8, -60], [-8, -60], [0, -73], [0, -73], [8, -60], [8, -60], [22, -68], [22, -68], [15, -44], [15, -44]], '#b5182f'], [POM, '#dc2440']], lines: [[[[-40, -10], [-42, 8], [-36, 24]], '#a8112b', 4.4], [[[-24, -32], [-32, -24]], '#a8112b', 4.4]], eyes: [12, 4, 16], cut: { rind: '#c91d38', flesh: '#ffe9c4', k: 0.88, blobs: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => { const a = i * 2.4, q = 8 + i * 2.7; return [oval(8.5, 7, i + 3, Math.cos(a) * q, Math.sin(a) * q, 6), i % 3 ? '#e4103a' : '#b8042a']; }), lines: [] } },
  freeze: { ...banana('#8adfff', '#3fa9d8', '#2f86b5') },
  frenzy: { ...banana('#ff5a49', '#c2281c', '#7d1410') },
  double: { ...banana('#a56bea', '#6f35b8', '#4a1f86') },
  bomb: { r: 48, A: 82, px: 448, main: 0, body: [[[[0, -42], [32, -32], [46, 0], [36, 34], [4, 48], [-32, 38], [-47, 4], [-34, -30]], '#23232b']], lines: [[[[12, -42], [16, -56], [28, -60]], '#c9a06a', 6]], eyes: [0, 5, 20, '#ff4a3d', 1.35], cross: true },
};
ART.king = { ...ART.watermelon, px: 640, eyes: null }; // his own face goes on top
/** The flat cut face and rind follow the body, so any fruit can be cut anywhere. */
const RARE = {
  golden: { rind: '#ffbf14', flesh: '#ffe894', line: '#d98a00', leaf: '#e39a00', light: '#fff3bf' },
  diamond: { rind: '#6fd3f7', flesh: '#dff6ff', line: '#3fa9dc', leaf: '#a9e9ff', light: '#ffffff' },
};
export const BOW = ['#f53b4c', '#ff921c', '#ffd52b', '#4fd04f', '#38a6f0', '#a56bea'];
const bands = (x, s, turn) => { for (let i = -5; i < 6; i++) { const c = BOW[(((i + turn) % 6) + 6) % 6], u = i * 21; blob(x, [[u - 40, -92], [u - 40, -92], [u - 17, -92], [u - 17, -92], [u + 12 + wave(i, s) * 4, 0], [u + 30, 92], [u + 30, 92], [u + 6, 92], [u + 6, 92], [u - 12 + wave(i - 1, s) * 4, 0]], c, s + i, 1.5); } };

export function eyes(x, [ex, ey, gap, col = INK, k = 1], s, cross) {
  for (const e of [-0.5, 0.5]) { const a = ex + e * gap, b = ey + e * 1.5; if (cross) stroke(x, [[a - 6.5 * Math.sign(e), b - 7], [a + 6 * Math.sign(e), b - 13]], col, 5, s + 2); dot(x, a, b, 3.5 * k, 4.3 * k, col); }
}
/** Draw a fruit, whole or showing its inside. `s` is which frame of the flip book. */
export function drawFruit(x, name, s = 0, { inside = false, rare = null } = {}) {
  const f = ART[name], R = RARE[rare], bow = rare === 'rainbow', seed = 3 + s * 50, amp = 1.15;
  if (name === 'bomb') for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.35 + (s === 1 ? 0.05 : 0); if (Math.abs(a - 5.15) > 0.45) flick(x, 0, 2, a, 58 + (hash(i + s) - 0.5) * 3, 70 + hash(i * 3 + s) * 5, '#ff3b30', 5.5, i + s * 9); }
  f.body.forEach(([p, c, on], i) => {
    if (i !== f.main) { if (on && (inside || bow)) return; blob(x, p, R ? (on ? R.line : R.leaf) : c, seed + i, amp); return; }
    blob(x, p, R ? R.rind : bow ? BOW[0] : inside ? f.cut.rind : c, seed + i, amp); if (!inside) { if (bow) within(x, p, seed + i, amp, () => bands(x, seed, -s)); if (rare === 'diamond') within(x, p, seed + i, amp, () => facets(x, seed)); return; }
    const C = f.cut, cy = C.cy || 0, core = (k) => inset(p, k, 0, cy);
    if (bow) { if (C.inner) within(x, C.inner, seed + 20, amp, () => bands(x, seed, 2)); else [0.84, 0.68, 0.52, 0.36, 0.2].forEach((k, j) => blob(x, core(k), BOW[j + 1], seed + j + 20, amp)); return; }
    blob(x, C.inner || core(C.k), R ? R.flesh : C.flesh, seed + 20, amp); (C.blobs || []).forEach(([q, k], j) => blob(x, q, R ? (j % 2 ? R.rind : R.light) : k, seed + 30 + j, 0.8)); C.lines.forEach(([q, k, w], j) => stroke(x, q, R ? R.line : k, w, seed + 5 + j, { amp: 0.6 }));
  });
  if (!inside) f.lines.forEach(([p, c, w], i) => stroke(x, p, R ? R.line : bow ? WHITE : c, w, seed + i + 5, { amp: 0.8 })); else f.lines.forEach(([p, c, w], i) => { if (c === stem || (f.cut.inner && w >= 6)) stroke(x, p, R ? R.line : c, w, seed + i + 5, { amp: 0.8 }); });
  if (!inside && f.eyes) eyes(x, name === 'passion' && rare ? [9, 3, 13] : f.eyes, seed, f.cross);
}
function facets(x, s) { for (const p of [[[-70, -14], [-24, -20], [0, -70]], [[-24, -20], [26, -14], [70, -34]], [[-24, -20], [-10, 30], [-40, 74]], [[26, -14], [-10, 30], [30, 74]], [[26, -14], [72, 22]]]) stroke(x, p.flatMap((q) => [q, q]), '#c8f1ff', 4, s, { amp: 0.8 }); }
/** The outline that gets cut, as points. */
export const outline = (name) => trace(ART[name].body[ART[name].main][0], true, 4);
