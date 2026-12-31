// Drawings for the rare fruit and for King Watermelon.
import { TAU } from './paint.js';
import { INK, WHITE, blob, dot, flick, frames, oval, star, stroke, wave, write } from './doodle.js';
import { C, RAINBOW, once } from './theme.js';

/* ---------- rare fruit ---------- */
const GLOW = { golden: ['#ffc21c', WHITE], rainbow: RAINBOW, diamond: ['#8adfff', WHITE] };
/** Quick lines and small stars all round a rare fruit. */
export const glow = (rare) => once('glow' + rare, () => frames(400, 400, 384, (x, s) => {
  const col = GLOW[rare], n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.1, r = 142 + wave(i + s * 3, 2) * 5; if (i % 6 === 3) blob(x, star(Math.cos(a) * 168, Math.sin(a) * 168, 17, 4, 0.38, i + s), col[i % col.length], i + s, 0.6); else flick(x, 0, 0, a, r, r + (i % 2 ? 20 : 36), col[i % col.length], 9, i + s * 7); }
}));
/** A small price tag with a hole, hanging on the rare fruit. */
export const priceTag = (rare, text) => once('price' + rare, () => frames(180, 100, 240, (x, s) => {
  blob(x, [[-80, 2], [-80, 2], [-46, -36], [-46, -36], [74, -38], [74, -38], [78, 34], [78, 34], [-44, 38], [-44, 38]], rare === 'golden' ? C.red : rare === 'diamond' ? '#2f9ed1' : '#8447cf', 3 + s * 9, 1.6); dot(x, -52, 1, 7, 7, WHITE); write(x, text, 16, 0, text.length > 2 ? 60 : 70, WHITE, { seed: 3 });
}));

/* ---------- King Watermelon ---------- */
/** mood: 0 smug, 1 worried, 2 dizzy, 3 ouch. */
export const kingFace = (mood) => once('king' + mood, () => frames(512, 400, 448, (x, f) => {
  const s = 3 + f * 17, pen = (p, c, w, k = 0, o) => stroke(x, p, c, w, s + k, { amp: 1.4, ...o }); x.translate(0, -10);
  for (const e of [-1, 1]) {
    const ex = 70 * e, ey = -40;
    if (mood < 2) { blob(x, oval(40, 47, e + 4, ex, ey), WHITE, s + e, 1.6); dot(x, ex - e * (mood ? 0 : 11), ey + (mood ? 4 : 9), mood ? 11 : 17, mood ? 13 : 20, INK); pen([[ex - e * 38, ey + (mood ? -76 : -44)], [ex + e * 40, ey + (mood ? -54 : -76)]], INK, 17, e); }
    else if (mood === 2) { blob(x, oval(42, 44, e + 4, ex, ey), WHITE, s + e, 1.6); pen(Array.from({ length: 15 }, (_, i) => { const a = i * 0.95, r = 2 + i * 2.2; return [ex + Math.cos(a * e) * r, ey + Math.sin(a) * r]; }), INK, 7, e); }
    else pen([[ex + e * 30, ey - 32], [ex + e * 30, ey - 32], [ex - e * 24, ey], [ex - e * 24, ey], [ex + e * 32, ey + 32]], INK, 16, e);
  }
  // the royal moustache
  blob(x, [[0, 44], [-34, 34], [-76, 46], [-100, 70], [-124, 74], [-140, 48], [-140, 48], [-144, 88], [-112, 106], [-74, 100], [-34, 86], [0, 66], [34, 86], [74, 100], [112, 106], [144, 88], [140, 48], [140, 48], [124, 74], [100, 70], [76, 46], [34, 34]], INK, s, 2);
  if (mood === 0) pen([[-38, 122], [-4, 140], [40, 116]], INK, 11, 5); else if (mood === 1) pen([[-40, 134], [-20, 120], [0, 136], [20, 122], [40, 136]], INK, 10, 5); else blob(x, oval(27, mood === 3 ? 30 : 20, 4, 0, 138), INK, s, 1.4);
  if (mood === 1) blob(x, [[164, -98], [164, -98], [184, -56], [164, -38], [146, -56]], '#8adfff', s, 1);
}));
/** A cut left in the king's rind. */
/** A cut in a boss's skin; `plain` is white, to take the colour of the juice. */
export const gash = (plain = false) => once('gash' + plain, () => frames(384, 96, 384, (x) => { blob(x, [[-184, 0], [-184, 0], [-60, -30], [70, -28], [184, 2], [184, 2], [60, 32], [-70, 30]], plain ? '#ffffff' : '#f53b4c', 3, 2.4); }, 1));

/** What flies out when the king bursts. */
export const confetti = () => ['wedge', 'star', 'leaf', 'half', 'drop'].map((k) => once('bit' + k, () => frames(150, 150, 150, (x) => {
  if (k === 'wedge') { blob(x, [[-62, -26], [-62, -26], [0, -20], [62, -28], [62, -28], [42, 22], [0, 42], [-42, 24]], '#1faa40', 2); blob(x, [[-50, -22], [-50, -22], [0, -17], [50, -23], [50, -23], [33, 13], [0, 29], [-33, 14]], '#f53b4c', 4); for (const [a, b] of [[-20, -6], [4, -4], [22, -8], [-4, 12]]) stroke(x, [[a, b], [a + 1, b + 6]], '#3b0d16', 5, a); }
  if (k === 'star') blob(x, star(0, 2, 60, 5, 0.46, 3), '#ffc21c', 2, 1);
  if (k === 'leaf') { blob(x, [[-46, 38], [-46, 38], [-44, 2], [-12, -30], [48, -38], [48, -38], [40, 4], [6, 34]], '#1fbf3a', 2); stroke(x, [[-40, 32], [-6, 4], [26, -18]], '#0c7d2c', 5, 3); }
  if (k === 'half') { blob(x, oval(50, 48, 3), '#1faa40', 2); blob(x, oval(41, 39, 5), '#f53b4c', 3); for (let i = 0; i < 6; i++) { const a = i + 0.4; stroke(x, [[Math.cos(a) * 20, Math.sin(a) * 20], [Math.cos(a) * 26, Math.sin(a) * 26]], '#3b0d16', 5.5, i); } }
  if (k === 'drop') blob(x, [[0, -46], [0, -46], [30, 6], [18, 38], [-16, 40], [-31, 10]], '#f53b4c', 2);
}, 1)));
