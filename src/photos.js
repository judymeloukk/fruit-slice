// Snaps the player at the best moments of a round. Pictures live in memory only and are gone when the round or the page ends.
import { canvas } from './paint.js';
const KEEP = 3;

export class Photos {
  /** layers(): the pictures to stack, camera first, as [source, mirrored]. */
  constructor(layers) { this.layers = layers; this.reset(); }
  reset() { this.list = []; this.wish = null; this.clock = 0; }
  /** Ask for a picture a moment from now. A better moment replaces a waiting one. */
  want(worth, caption, delay = 0.12) { if (!this.wish || worth > this.wish.worth) this.wish = { worth, caption, at: this.clock + delay }; }
  /** Call right after the frame is drawn, while the WebGL picture is still there. */
  tick(dt) {
    this.clock += dt; const w = this.wish; if (!w || this.clock < w.at) return; this.wish = null;
    const close = this.list.find((p) => this.clock - p.at < 1.6); if (close && close.worth >= w.worth) return; // same moment, already have a better one
    if (!close && this.list.length >= KEEP && w.worth <= Math.min(...this.list.map((p) => p.worth))) return;
    const pic = this.snap(); if (!pic) return; if (close) this.list.splice(this.list.indexOf(close), 1);
    this.list.push({ pic, worth: w.worth, caption: w.caption, at: this.clock }); if (this.list.length > KEEP) this.list.splice(this.list.reduce((m, p, i, l) => (p.worth < l[m].worth ? i : m), 0), 1);
  }
  snap() {
    const W = 640, H = 400, c = canvas(W, H), x = c.getContext('2d'); let any = false; x.fillStyle = '#4a63e8'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high';
    for (const [src, mirrored] of this.layers()) { const w = src.videoWidth || src.width, h = src.videoHeight || src.height; if (!w || !h) continue; const s = Math.max(W / w, H / h); x.save(); if (mirrored) { x.translate(W, 0); x.scale(-1, 1); } x.drawImage(src, (W - w * s) / 2, (H - h * s) / 2, w * s, h * s); x.restore(); any = true; }
    return any && c;
  }
}
