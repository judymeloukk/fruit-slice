// The doodle look: flat colours, white handwriting, and the small drawings around the fruit.
import { TAU, canvas } from './paint.js';
import { WHITE, blob, dot, flick, frames, lasso, measure, oval, stroke, wave, write } from './doodle.js';

export const C = { red: '#f53b4c', green: '#1fbf3a', yellow: '#ffd52b', orange: '#ff921c', ice: '#8adfff', grape: '#b98af5', white: WHITE };
/** The Fruit Frenzy colours. */
export const RAINBOW = ['#f53b4c', '#ff921c', '#ffd52b', '#4fd04f', '#38a6f0', '#a56bea'];
/** The three power-ups: their name, colour and how many seconds they last. */
export const POWERS = { freeze: { name: 'FREEZE', photo: 'ICE COLD', color: C.ice, deep: '#2f9ed1', secs: 6 }, frenzy: { name: 'FRUIT RAIN', photo: 'RAINING FRUIT', color: '#ff5a49', deep: '#e2382a', secs: 5 }, double: { name: 'DOUBLE', photo: 'DOUBLE UP', color: C.grape, deep: '#8447cf', secs: 9 } };
/** Everything that runs on a timer and gets a label at the bottom: the power-ups, plus the rainbow fruit's multiplier. */
export const TIMED = { ...POWERS, rainbow: { name: 'RAINBOW 3×', color: C.yellow, deep: '#38a6f0', secs: 7 } };

const cache = new Map(), art = new Map();
/** Words come and go; the other drawings are made once and stay. */
const keep = (key, make) => { let v = cache.get(key); if (!v) { if (cache.size > 120) cache.clear(); cache.set(key, (v = make())); } return v; };
export const once = (key, make) => { let v = art.get(key); if (!v) art.set(key, (v = make())); return v; };
/** Copy one frame of a drawing into a 2D picture. */
export const still = (x, c, f, X, Y, W, H) => { const w = c.width / (c.frames || 1); x.drawImage(c, w * (f % (c.frames || 1)), 0, w, c.height, X, Y, W, H); };

const tone = (c) => (c === 'yellow' ? C.yellow : WHITE);
/** A few words in white handwriting. */
export const word = (text, size, color) => keep(`w${text}|${size}|${color}`, () => { const c = canvas(4), x = c.getContext('2d'); c.width = Math.ceil(measure(x, text, size) + size * 0.5); c.height = Math.ceil(size * 1.5); write(x, text, c.width / 2, c.height / 2, size, tone(color), { seed: text.length }); return c; });
/** A figure with a smaller line under it. Points are yellow. */
export const tag = (big, small, size) => keep(`t${big}|${small}|${size}`, () => {
  const c = canvas(4), x = c.getContext('2d'), a = size * 0.42, b = size * 0.21; c.width = Math.ceil(Math.max(measure(x, big, a), measure(x, small, b)) + size * 0.2); c.height = Math.ceil(size * 0.86);
  const col = (t) => (t[0] === '+' ? C.yellow : WHITE); write(x, big, c.width / 2, size * 0.3, a, col(big), { seed: big.length + 2 }); write(x, small, c.width / 2, size * 0.67, b, col(small), { seed: small.length }); return c;
});

/** A choice in the menu: a loop round the fruit, its name underneath. 100 = one unit of the world. */
export const badge = (label, foot = '', px = 640) => once(`b${label}|${foot}|${px}`, () => frames(740, 740, px, (x, s) => { lasso(x, 0, 0, 188, WHITE, 11, 4 + label.length + s * 11, 3); write(x, label, 0, 262, Math.min(118, (118 * 700) / measure(x, label, 118)), WHITE, { seed: label.length + 1 }); if (foot) write(x, foot, 0, 340, 48, WHITE, { seed: 5 }); }));

/* ---------- power-up fruit ---------- */
export const halo = (kind) => once('h' + kind, () => frames(360, 360, 320, (x, s) => { const c = POWERS[kind].color; lasso(x, 0, 0, 128, c, 8, 3 + s * 7, 2.5); for (let i = 0; i < 10; i++) flick(x, 0, 0, (i / 10) * TAU + 0.2, 146, 162 + wave(i + s * 3, 2) * 7, c, 8, i + s * 5); }));
export function icon(x, kind, cx, cy, r, s = 1) {
  x.save(); x.translate(cx, cy); x.scale(r / 50, r / 50); const pen = (p, w = 8, o) => stroke(x, p, WHITE, w, s, { amp: 1, ...o });
  if (kind === 'freeze') for (let i = 0; i < 3; i++) { x.rotate(TAU / 6); pen([[0, -36], [1, 0], [0, 36]], 7); for (const e of [-1, 1]) pen([[-10, e * 32], [-10, e * 32], [0, e * 20], [0, e * 20], [10, e * 32]], 5.5); }
  else if (kind === 'frenzy') for (const [a, b, q] of [[-19, 8, 11], [17, 14, 12], [1, -10, 10]]) { blob(x, oval(q, q, q, a, b), WHITE, q, 0.6); pen([[a - 1, b - q - 6], [a - 3, b - q - 17]], 5); }
  else if (kind === 'rainbow') [[38, C.red], [25, C.yellow], [12, '#38a6f0']].forEach(([q, c], i) => stroke(x, Array.from({ length: 7 }, (_, j) => { const a = Math.PI + (j / 6) * Math.PI; return [Math.cos(a) * q, 18 + Math.sin(a) * q]; }), c, 9, s + i, { amp: 0.8 }));
  else write(x, '2×', 0, 0, 62, WHITE, { seed: 2 });
  x.restore();
}
export const powerSticker = (kind) => once('p' + kind, () => frames(120, 120, 160, (x, s) => { blob(x, oval(52, 50, 7), POWERS[kind].deep, 3 + s * 9, 1.6); icon(x, kind, 0, 0, 46, 2 + s); }));
/** Quick lines flying off something, white so they can take any colour. */
export const dashes = () => once('dash', () => frames(200, 200, 256, (x, s) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + wave(i * 3 + s * 5, 4) * 0.28, r = 66 + wave(i + s * 7, 9) * 9; flick(x, 0, 0, a, r, r + 17 + wave(i * 2 + s, 6) * 6, WHITE, 6.5, i + s * 11); } }));
/** One flat splash of juice, white so it can take any colour. */
export const splat = (i) => once('splat' + i, () => frames(200, 200, 256, (x) => { blob(x, oval(40, 37, i + 2, 0, 0, 11, 0.24), WHITE, i, 2); const n = 6 + (i % 3); for (let k = 0; k < n; k++) { const a = (k / n) * TAU + wave(k + i * 9, 3) * 0.35, r = 58 + wave(k * 2 + i * 5, 8) * 20, q = 7 + wave(k + i, 5) * 4; stroke(x, [[Math.cos(a) * 28, Math.sin(a) * 28], [Math.cos(a) * r, Math.sin(a) * r]], WHITE, q * 1.5, k + i, { amp: 1 }); if (k % 2) dot(x, Math.cos(a) * (r + 17), Math.sin(a) * (r + 17), q * 0.8, q * 0.8, WHITE); } }, 1));
/** Hand-drawn beams all the way round, or only over the top half. */
export const beams = (top) => once('beam' + !!top, () => frames(400, 400, 384, (x, s) => { const n = top ? 11 : 16; for (let i = 0; i < n; i++) { const a = top ? Math.PI * (1.03 + (i / (n - 1)) * 0.94) : (i / n) * TAU, r0 = top ? 104 : 84, r1 = (i % 2 ? 150 : 178) + wave(i + s * 5, 2) * 8, w = i % 2 ? 0.035 : 0.05, P = (q, r) => [Math.cos(q) * r, Math.sin(q) * r]; blob(x, [P(a - w * 0.5, r0), P(a - w * 0.5, r0), P(a - w, r1), P(a - w, r1), P(a + w, r1), P(a + w, r1), P(a + w * 0.5, r0), P(a + w * 0.5, r0)], i % 2 ? WHITE : C.yellow, i + s * 9, 1); } }));
