// Faces, wings and thorns for the bosses of Boss Rush. King Watermelon's own face is in stickers.js.
import { TAU } from './paint.js';
import { INK, WHITE, blob, dot, frames, hash, oval, stroke, wave } from './doodle.js';
import { once } from './theme.js';
import { kingFace } from './stickers.js';

/** mood: 0 sure of himself, 1 worried, 2 dizzy, 3 ouch, 4 up to something. */
const FACES = {
  megaPine(x, s, mood) {
    for (const e of [-1, 1]) {
      const ex = 66 * e, ey = -34; if (mood === 3) { stroke(x, [[ex + e * 30, ey - 30], [ex + e * 30, ey - 30], [ex - e * 24, ey], [ex - e * 24, ey], [ex + e * 32, ey + 30]], INK, 16, s + e); continue; }
      blob(x, oval(40, 36, e + 4, ex, ey), WHITE, s + e, 1.6); if (mood === 2) stroke(x, Array.from({ length: 13 }, (_, i) => { const a = i * 0.95, r = 2 + i * 2.2; return [ex + Math.cos(a * e) * r, ey + Math.sin(a) * r]; }), INK, 7, s + e); else dot(x, ex - e * 8, ey + (mood ? -2 : 8), mood ? 11 : 15, mood ? 12 : 17, INK);
      stroke(x, mood === 1 ? [[ex - e * 38, ey - 58], [ex + e * 40, ey - 42]] : [[ex - e * 40, ey - 18], [ex + e * 44, ey - 52]], '#8a4d00', 21, s + e);
    }
    if (mood === 1 || mood === 3) blob(x, oval(36, 26, 4, 0, 78), INK, s, 1.6); else { blob(x, [[-76, 40], [-76, 40], [0, 54], [76, 38], [76, 38], [58, 98], [0, 116], [-58, 100]], INK, s, 1.6); for (let i = -2; i < 3; i++) blob(x, [[i * 25 - 11, 48], [i * 25 - 11, 48], [i * 25 + 11, 48], [i * 25 + 11, 48], [i * 25, 74], [i * 25, 74]], WHITE, s + i, 0.8); }
  },
  durian(x, s, mood) {
    for (const e of [-1, 1]) {
      const ex = 64 * e, ey = -30; if (mood === 3) { stroke(x, [[ex + e * 30, ey - 26], [ex + e * 30, ey - 26], [ex - e * 24, ey], [ex - e * 24, ey], [ex + e * 32, ey + 28]], INK, 16, s + e); continue; }
      blob(x, [[ex - e * 40, ey + 14], [ex - e * 40, ey + 14], [ex - e * 10, ey - 24], [ex + e * 44, ey - 36], [ex + e * 44, ey - 36], [ex + e * 34, ey + 18], [ex, ey + 30]], mood === 4 ? '#ff5a1f' : '#ffd52b', s + e, 1.4);
      if (mood === 2) stroke(x, Array.from({ length: 11 }, (_, i) => { const a = i * 0.95, r = 2 + i * 2; return [ex + Math.cos(a * e) * r, ey + Math.sin(a) * r]; }), INK, 6, s + e); else dot(x, ex + (mood === 1 ? 0 : -e * 4), ey + 2, mood === 1 ? 12 : 6, 22, INK);
    }
    for (const e of [-1, 1]) dot(x, e * 13, 22, 6, 8, INK);
    if (mood === 4 || mood === 3) { blob(x, oval(58, 40, 6, 0, 84), INK, s, 1.8); blob(x, oval(34, 18, 3, 0, 100), '#f53b4c', s, 1); } else stroke(x, mood === 1 ? [[-60, 86], [-20, 66], [20, 84], [60, 64]] : [[-74, 58], [-34, 76], [34, 76], [74, 54]], INK, 12, s);
    if (mood !== 1) for (const e of [-1, 1]) blob(x, [[e * 48, 60], [e * 48, 60], [e * 24, 64], [e * 24, 64], [e * 35, 98], [e * 35, 98]], WHITE, s + e, 0.8);
  },
  goldApple(x, s, mood) {
    for (const e of [-1, 1]) {
      const ex = 56 * e, ey = -20; if (mood === 3) { stroke(x, [[ex + e * 26, ey - 24], [ex + e * 26, ey - 24], [ex - e * 20, ey], [ex - e * 20, ey], [ex + e * 28, ey + 24]], INK, 14, s + e); continue; }
      blob(x, oval(34, 32, e + 4, ex, ey), WHITE, s + e, 1.4); if (mood === 2) { stroke(x, Array.from({ length: 11 }, (_, i) => { const a = i * 0.95, r = 2 + i * 2; return [ex + Math.cos(a * e) * r, ey + Math.sin(a) * r]; }), INK, 6, s + e); continue; }
      dot(x, ex + 9, ey + 4, 12, 13, INK); if (!mood) blob(x, [[ex - 38, ey - 34], [ex - 38, ey - 34], [ex, ey - 40], [ex + 38, ey - 34], [ex + 38, ey - 34], [ex + 36, ey - 6], [ex + 36, ey - 6], [ex - 36, ey - 4], [ex - 36, ey - 4]], '#e39a00', s + e, 1);
    }
    if (mood === 4) { stroke(x, [[-46, 44], [0, 62], [46, 44]], INK, 11, s); blob(x, [[-14, 56], [-14, 56], [16, 57], [16, 57], [15, 88], [2, 98], [-12, 88]], '#f53b4c', s, 1); } else if (mood === 1 || mood === 3) blob(x, oval(20, 16, 4, 0, 62), INK, s, 1.2); else stroke(x, [[-22, 58], [8, 66], [40, 46]], INK, 11, s);
  },
};
export const bossFace = (id, mood) => (id === 'king' ? kingFace(mood === 4 ? 0 : mood) : once(`face${id}${mood}`, () => frames(400, 320, 360, (x, f) => FACES[id](x, 3 + f * 17, mood))));
/** The dragon's wings, spread to both sides of him. */
export const wings = () => once('wings', () => frames(760, 360, 640, (x, f) => { for (const e of [-1, 1]) { blob(x, [[90, 40], [90, 40], [150, -90], [230, -160], [230, -160], [350, -130 + f * 14], [350, -130 + f * 14], [300, -60], [326, 10], [326, 10], [250, -6], [232, 70], [232, 70], [170, 34], [110, 100], [110, 100]].map(([a, b]) => [a * e, b]), '#c9243a', 3 + f + e, 1.6); for (const [a, b] of [[230, -150], [318, 0], [230, 58]]) stroke(x, [[100 * e, 50], [a * e * 0.8, b * 0.6], [a * e, b]], '#8a1022', 7, a + f); } }));
/** The long thorns he puts out: do not touch. */
export const thorns = () => once('thorns', () => frames(420, 420, 512, (x, f) => { for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + 0.1, r = 176 + hash(i) * 22 + wave(i + f * 5, 3) * 6, w = 0.1, P = (q, k) => [Math.cos(q) * k, Math.sin(q) * k]; blob(x, [P(a - w, 112), P(a - w, 112), P(a, r), P(a, r), P(a + w, 112), P(a + w, 112)], i % 2 ? '#c9243a' : '#ff5a49', i + f, 0.8); } }));
/** A ring of quick marks round something that is about to land on the player. */
export const target = () => once('target', () => frames(300, 300, 256, (x, f) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + f * 0.12; stroke(x, [[Math.cos(a) * 116, Math.sin(a) * 116], [Math.cos(a) * 138, Math.sin(a) * 138]], '#ff4a3d', 11, i + f, { amp: 0.6 }); } }));
