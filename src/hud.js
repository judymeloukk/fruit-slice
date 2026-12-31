// Everything drawn by hand on the page itself: the name, the meters, the crosses, the icons, and the wobbly edges of buttons and paper.
import { TAU, canvas } from './paint.js';
import { INK, WHITE, blob, box, hash, oval, scribble, stroke, wave } from './doodle.js';
import { cross } from './fx.js';
import { C, RAINBOW, icon, POWERS } from './theme.js';
import { NAME, letter } from './title.js';

const $ = (id) => document.getElementById(id);
/** Draw into a canvas on the page, in units of W x H. */
export function paint(c, W, H, fn, k = 2) { c.width = W * k; c.height = H * k; const x = c.getContext('2d'); x.scale(k, k); fn(x); return c; }

/** A hand-drawn box that scribbles itself full. */
export class Meter {
  constructor(c, W, H, line = WHITE) { Object.assign(this, { c, W, H, line, was: '' }); this.set(0, C.orange); }
  set(k, color, seed = 3) {
    const n = Math.round((k * (this.W - 12)) / 7), key = n + color + seed; if (key === this.was) return; this.was = key;
    paint(this.c, this.W, this.H, (x) => { if (n) scribble(x, 7, 5, this.W - 13, this.H - 10, k, color, Math.max(4.5, this.H * 0.24), seed); box(x, 4, 4, this.W - 8, this.H - 9, this.line, 3, 7, 0.9); });
  }
}

/** The name for the menu, cut through by one swipe: the top half has slid along the cut. */
export function logo(c) {
  const W = 1240, H = 230, word = canvas(W * 2, H * 2), q = word.getContext('2d'); q.scale(2, 2); NAME.forEach((l, i) => { const a = letter(l, 300), w = a.width / a.frames; q.save(); q.translate(74 + i * 113 + (i > 4 ? 52 : 0), 122 + wave(i * 1.7, 3) * 7); q.rotate(wave(i * 2.3, 7) * 0.09); q.drawImage(a, 0, 0, w, a.height, -72, -101, 144, 201.6); q.restore(); });
  paint(c, W, H, (x) => { const half = (top) => { x.save(); x.beginPath(); x.moveTo(0, top ? 0 : H); x.lineTo(W, top ? 0 : H); x.lineTo(W, 104); x.lineTo(0, 146); x.closePath(); x.clip(); if (top) x.translate(13, -9); x.drawImage(word, 0, 0, W, H); x.restore(); }; half(false); half(true); stroke(x, [[6, 147], [600, 124], [1232, 98]], WHITE, 6, 6, { flick: 0.3 }); });
}
export const life = (c, i, lost) => paint(c, 60, 60, (x) => cross(x, 30, 30, 17 + i * 2, lost ? C.red : WHITE, lost ? 9.5 : 6, i + 2));
export function icons() {
  paint($('i-pause'), 60, 60, (x) => { stroke(x, [[21, 13], [20, 30], [22, 47]], WHITE, 9, 2); stroke(x, [[39, 12], [40, 30], [38, 48]], WHITE, 9, 5); });
  paint($('i-gear'), 60, 60, (x) => { stroke(x, oval(12.5, 12.5, 4, 30, 30), WHITE, 6.5, 3, { closed: true, amp: 0.6 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.2; stroke(x, [[30 + Math.cos(a) * 17, 30 + Math.sin(a) * 17], [30 + Math.cos(a) * 23, 30 + Math.sin(a) * 23]], WHITE, 7, i); } });
  paint($('k-cross'), 420, 90, (x) => { stroke(x, [[14, 56], [150, 30], [270, 50], [404, 26]], C.red, 9, 4, { flick: 0.2, amp: 2 }); });
  check(false); const s = $('r-stamp'); paint(s, 300, 84, (x) => box(x, 6, 7, 286, 68, C.red, 5, 4, 2.2));
}
/** The sound switch: a box with or without a tick in it. */
export const check = (on) => paint($('i-check'), 64, 60, (x) => { box(x, 8, 12, 40, 38, INK, 5, 3, 1.4); if (on) stroke(x, [[15, 28], [28, 42], [28, 42], [58, 6]], '#1fbf3a', 9, 2, { flick: 0.2 }); });
export const powerIcon = (kind) => paint(document.createElement('canvas'), 100, 100, (x) => { blob(x, oval(44, 42, 7, 50, 50), kind === 'rainbow' ? INK : POWERS[kind].deep, 3, 1.4); icon(x, kind, 50, 50, kind === 'rainbow' ? 36 : 39, 2); });

/** A lumpy blob of a button. */
export function lump(e, seed = 1) {
  const p = [], n = 44; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), k = 0.975 + wave(i * 0.42, seed) * 0.022, X = Math.sign(c) * Math.abs(c) ** 0.42 * k, Y = Math.sign(s) * Math.abs(s) ** 0.62 * k; p.push(`${(50 + X * 50).toFixed(1)}% ${(50 + Y * 50).toFixed(1)}%`); }
  e.style.clipPath = `polygon(${p.join()})`;
}
/** Cut an element's edges the way scissors in a hurry would. `teeth` makes the bottom edge a torn zigzag. */
export function rough(e, { amp = 5, step = 9, seed = 1, teeth = 0 } = {}) {
  const p = [], j = (i) => (wave(i * 0.9, seed) + 1) * 0.5 * amp, end = (v) => `calc(100% - ${v.toFixed(1)}px)`; let i = 0; const n = Math.round(100 / step);
  for (let k = 0; k <= n; k++) { const t = k / n; p.push(`${(2 + t * 96).toFixed(1)}% ${j(i++).toFixed(1)}px`); }
  for (let k = 1; k < n; k++) p.push(`${end(j(i++))} ${((k / n) * 100).toFixed(1)}%`);
  if (teeth) for (let k = teeth * 2; k >= 0; k--) p.push(`${((k / teeth / 2) * 100).toFixed(1)}% ${end(k % 2 ? 1 + hash(k) * 4 : 13 + hash(k + 3) * 5)}`); else for (let k = n; k >= 0; k--) { const t = k / n; p.push(`${(2 + t * 96).toFixed(1)}% ${end(j(i++))}`); }
  for (let k = n - 1; k > 0; k--) p.push(`${j(i++).toFixed(1)}px ${((k / n) * 100).toFixed(1)}%`); e.style.clipPath = `polygon(${p.join()})`;
}

/** Pictures used by the style sheet: the scribbled Frenzy frame and the ice of Freeze. */
export function backdrops() {
  const put = (name, c) => document.body.style.setProperty(name, `url(${c.toDataURL()})`);
  const strip = (x) => RAINBOW.forEach((c, i) => { const p = []; for (let k = 0; k < 13; k++) p.push([i * 120 + 6 + k * 8.4 + (k % 2 ? 5 : 0), k % 2 ? 33 : 7]); stroke(x, p, c, 8, i + 3, { amp: 1.4 }); });
  put('--party-h', paint(canvas(1), 720, 40, strip, 1.5)); put('--party-v', paint(canvas(1), 40, 720, (x) => { x.translate(40, 0); x.rotate(TAU / 4); strip(x); }, 1.5));
  put('--ice', paint(canvas(1), 1600, 900, (x) => {
    const cols = ['#8adfff', '#bfeeff', '#5cc6f2']; let i = 0; // clear of the score, the crosses and the power names
    const spike = (a, b, dx, dy) => { const n = ++i, busy = (b < 420 && a < 620) || (b < 190 && a > 1160) || (b > 700 && a < 150) || (b > 880 && a > 420 && a < 1180), L = busy ? 12 + hash(n) * 10 : 30 + hash(n) * hash(n + 9) * 110, w = 13 + hash(n + 5) * 12; blob(x, [[a - dy * w, b + dx * w], [a - dy * w, b + dx * w], [a + dx * L + (hash(n + 2) - 0.5) * 12, b + dy * L], [a + dx * L + (hash(n + 2) - 0.5) * 12, b + dy * L], [a + dy * w, b - dx * w], [a + dy * w, b - dx * w]], cols[n % 3], n, 1.6); };
    for (let k = 0; k < 50; k++) { const a = (k + hash(k) * 0.7) * 32; spike(a, -6, 0, 1); spike(a + 14, 906, 0, -1); } for (let k = 0; k < 28; k++) { const b = (k + hash(k + 50) * 0.7) * 32; spike(-6, b, 1, 0); spike(1606, b + 9, -1, 0); }
    for (const [a, b, r] of [[190, 560, 40], [255, 760, 30], [1440, 690, 42], [1330, 800, 26], [860, 120, 30], [110, 690, 22], [1505, 400, 30]]) for (let k = 0; k < 3; k++) { const q = (k / 3) * Math.PI + 0.2; stroke(x, [[a - Math.cos(q) * r, b - Math.sin(q) * r], [a + Math.cos(q) * r, b + Math.sin(q) * r]], WHITE, 7, k + a); }
  }, 1));
}
