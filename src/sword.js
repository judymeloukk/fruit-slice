// The little sword at the end of a finger: a flat blade, a guard and a grip, each finger with its own colour.
import { FRAMES, WHITE, shaky, trace } from './doodle.js';
import { C } from './theme.js';

const COLORS = { 4: C.orange, 8: C.red, 12: C.yellow, 16: '#4fd04f', 20: '#a56bea' }, SHADE = '#cfe3ee';
const LONG = 278, GRIP = 31; // the drawing: how far the point is from the guard's middle, and how much of the grip sits on the finger
// Up to ten swords are drawn in every picture, so they are kept as outlines to fill: in Firefox that is far quicker than copying a small picture.
const outline = (list, amp) => Array.from({ length: FRAMES }, (_, f) => { const o = new Path2D(); for (const [p, s] of list) { shaky(trace(p, true, 9), s + f * 7, amp).forEach(([a, b], i) => (i ? o.lineTo(a, b) : o.moveTo(a, b))); o.closePath(); } return o; });
const blade = outline([[[[-15, -58], [-15, -58], [-18, -140], [-15, -214], [-1, -278], [-1, -278], [15, -212], [17, -140], [15, -58], [15, -58]], 3]], 1.6);
const shade = outline([[[[2, -60], [2, -60], [3, -140], [1, -214], [0, -262], [0, -262], [11, -210], [13, -140], [11, -60], [11, -60]], 5]], 1.2); // the far side of the blade
const grip = outline([[[[-8, -50], [8, -50], [9, -24], [8, -2], [0, 3], [-8, -2], [-9, -24]], 8], [[[-38, -66], [-20, -63], [0, -66], [20, -63], [38, -67], [43, -56], [36, -47], [18, -50], [0, -48], [-18, -50], [-37, -46], [-43, -56]], 11]], 1.4);

/** Draw one: its grip on the fingertip (px, py), its point (dx, dy) further on, all in screen pixels. */
export function sword(x, finger, px, py, dx, dy, boil, pop = 1) {
  const k = (Math.hypot(dx, dy) / (LONG - GRIP)) * pop, f = boil % FRAMES; x.save(); x.translate(px, py); x.rotate(Math.atan2(dy, dx) + Math.PI / 2); x.scale(k, k); x.translate(0, GRIP);
  x.fillStyle = WHITE; x.fill(blade[f]); x.fillStyle = SHADE; x.fill(shade[f]); x.fillStyle = COLORS[finger] || C.red; x.fill(grip[f]); x.restore();
}
