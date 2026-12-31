// The crowns a player can earn, doodled around the middle of the band, which is 160 wide.
import { WHITE, blob, dot, frames, oval, stroke, write } from './doodle.js';
import { C, once, still } from './theme.js';

/** Fruit in a row -> crown. */
export const TIERS = [
  { at: 10, name: 'Pineapple', shout: 'PINEAPPLE CROWN', worth: 60 },
  { at: 20, name: 'Golden', shout: 'GOLDEN CROWN', worth: 72 },
  { at: 30, name: 'Royal Fruit', shout: 'ROYAL CROWN', worth: 86 },
  { at: 50, name: 'Legendary', shout: 'LEGENDARY!', worth: 105 },
];
/** Beating the best score gives its own crown, above all of them. */
export const RECORD = TIERS.length + 1;
export const tierOf = (streak) => TIERS.filter((t) => streak >= t.at).length;
/** How far along the way to the next crown, 0 to 1. */
export const toNext = (streak) => { const l = tierOf(streak); if (l === TIERS.length) return 1; const from = l ? TIERS[l - 1].at : 0; return (streak - from) / (TIERS[l].at - from); };
/** Band width on a real head, in centimetres. */
export const crownSize = [0, 17, 17.5, 18.5, 20, 24];

/** The crown skin from the shop: gold, its lines, leaves, dark leaves. */
const PLAIN = ['#ffc21c', '#d98a00', '#1fbf3a', '#0c7d2c']; let worn = { id: 'classic', colors: PLAIN };
export const wearCrown = (skin) => { worn = skin; };
let [GOLD, DEEP, LEAF, DARK] = PLAIN; const sharp = (p) => p.flatMap((q) => [q, q]);
const LEAVES = [[-66, 24], [-104, -40], [-60, -18], [-62, -96], [-26, -40], [-4, -122], [22, -42], [58, -100], [58, -20], [104, -46], [66, 24]], TALL = LEAVES.map(([a, b]) => [a * 1.1, b * (b < 0 ? 1.24 : 1)]);
const ZIGZAG = [[-78, 30], [-90, -44], [-42, 2], [-5, -68], [30, 0], [84, -52], [74, 28]], HIGH = [[-78, 30], [-96, -52], [-58, -12], [-46, -82], [-18, -26], [2, -100], [24, -26], [50, -84], [58, -12], [96, -56], [76, 28]];
const BAND = [[-80, 8], [-80, 8], [0, 20], [80, 6], [80, 6], [77, 32], [77, 32], [0, 46], [-76, 34], [-76, 34]];
const slice = (x, a, b, r, rind, flesh, s) => { blob(x, oval(r, r, s, a, b), rind, s, 0.6); blob(x, oval(r * 0.68, r * 0.68, s + 1, a, b), flesh, s, 0.5); };
const gem = (x, a, b, r, c, s) => blob(x, sharp([[a, b - r], [a + r * 0.84, b], [a, b + r], [a - r * 0.84, b]]), c, s, 0.8);

const ART = [
  (x, s) => { blob(x, sharp(LEAVES.map(([a, b]) => [a * 0.82, b * 0.72 + 4])), DARK, s + 3); blob(x, sharp(LEAVES), LEAF, s + 1); blob(x, BAND, GOLD, s); for (const [a, b] of [[-62, 14], [-34, 20], [-6, 23], [22, 21], [48, 16]]) { stroke(x, [[a, b], [a + 15, b + 16]], DEEP, 4, s + a); stroke(x, [[a + 16, b], [a + 1, b + 16]], DEEP, 4, s + a + 1); } },
  (x, s) => { blob(x, [...sharp(ZIGZAG), [0, 40]], GOLD, s + 9); stroke(x, [[-66, 14], [0, 23], [62, 12]], DEEP, 5, s + 5); },
  (x, s) => { blob(x, [[-72, 20], [-88, -28], [-62, -70], [-20, -76], [0, -60], [22, -78], [64, -70], [88, -26], [72, 20]], C.red, s + 2); stroke(x, [[-3, -60], [2, -20], [0, 16]], '#b51d33', 5, s); blob(x, [...sharp([[-80, 30], [-92, -24], [-50, 2], [-34, -40], [0, 0], [36, -42], [50, 2], [92, -26], [78, 30]]), [0, 44]], GOLD, s + 9); slice(x, 0, -84, 19, '#ff8a12', '#ffc25a', s + 1); slice(x, -44, 22, 12, '#8a5a24', '#84d943', s + 3); slice(x, 0, 28, 14, '#1faa40', '#f53b4c', s + 4); slice(x, 44, 21, 12, '#8a5a24', '#84d943', s + 5); },
  (x, s) => { blob(x, sharp(TALL), LEAF, s + 1); blob(x, [...sharp(HIGH), [0, 42]], '#a56bea', s + 9); blob(x, BAND, GOLD, s); gem(x, 1, -26, 25, '#8adfff', s); stroke(x, [[-5, -36], [-9, -28]], WHITE, 5, s); for (const [a, b] of [[-96, -52], [-46, -82], [2, -100], [50, -84], [96, -56]]) dot(x, a, b, 10, 10, GOLD); for (const [a, b, c] of [[-54, 22, C.red], [-20, 28, WHITE], [18, 28, C.red], [52, 20, WHITE]]) dot(x, a, b, 7, 7, c); },
  (x, s) => { blob(x, sharp(TALL), LEAF, s + 1); blob(x, [...sharp(HIGH), [0, 42]], GOLD, s + 9); for (const [a, b] of [[-96, -52], [-46, -82], [2, -100], [50, -84], [96, -56]]) dot(x, a, b, 10, 10, C.red); blob(x, [[-66, -14], [-66, -14], [0, -20], [66, -16], [66, -16], [64, 28], [64, 28], [0, 34], [-64, 28], [-64, 28]], WHITE, s, 1.6); write(x, 'best!', 0, 7, 50, C.red, { seed: 3 }); },
];

/** The drawing for a crown level (1..4, or RECORD). (ox, oy) is the band's middle, W x H its size, `tall` how far it reaches above that. */
const W = 290, H = 250, OY = 190;
export const crown = (level, skin = worn) => once('crown' + level + skin.id, () => { [GOLD, DEEP, LEAF, DARK] = skin.colors; return Object.assign(frames(W, H, 580, (x, s) => { x.translate(0, OY - H / 2); ART[level - 1](x, 3 + s * 13); }), { W, H, ox: W / 2, oy: OY, tall: [0, 122, 72, 104, 152, 152][level] }); });
/** The crown a boss wears never changes. */
export const bossCrown = () => crown(2, { id: 'classic', colors: PLAIN });
/** Draw a crown with the middle of its band at (0, 0). */
export const putCrown = (x, level, f = 0) => { const c = crown(level); still(x, c, f, -c.ox, -c.oy, c.W, c.H); };
/** Copy a crown into a small HUD canvas; `k` of it is coloured in so far, the rest waits as a pale shape. */
export function drawCrownIcon(c, level, k = 1) {
  const a = crown(level), x = c.getContext('2d'); c.width = 144; c.height = 116; const s = Math.min(144 / 218, 116 / (a.tall + 56)), X = 72 - a.ox * s, Y = 114 - (a.oy + 48) * s, w = a.W * s, h = a.H * s; if (k >= 1) { still(x, a, 0, X, Y, w, h); return; }
  still(x, a, 0, X, Y, w, h); x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(0, 0, 144, 116); x.globalCompositeOperation = 'source-over'; x.beginPath(); x.rect(0, 0, 8 + 128 * k, 116); x.clip(); x.clearRect(0, 0, 144, 116); still(x, a, 0, X, Y, w, h);
}
