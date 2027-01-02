// The same flat scene drawn on a plain 2D canvas, for a computer whose graphics card the browser does not use (an old driver, or "graphics acceleration" switched off).
// It knows just what this game uses: squares with a picture, the two halves of a cut fruit, round eyes, and the drops and sparks.
const TAU = Math.PI * 2, SMALL = 220, TINTED = 40;

const shape = (r, n = 40) => { const p = new Path2D(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, d = r(a); p.lineTo(Math.cos(a) * d, Math.sin(a) * d); } p.closePath(); return p; };
const drop = new Path2D(); drop.moveTo(-0.96, 0); drop.bezierCurveTo(-0.5, -0.2, -0.25, -0.62, 0.3, -0.6); drop.bezierCurveTo(1.16, -0.5, 1.16, 0.5, 0.3, 0.6); drop.bezierCurveTo(-0.25, 0.62, -0.5, 0.2, -0.96, 0);
const dash = new Path2D(); dash.moveTo(-0.74, -0.2); dash.lineTo(0.74, -0.2); dash.arc(0.74, 0, 0.2, -TAU / 4, TAU / 4); dash.lineTo(-0.74, 0.2); dash.arc(-0.74, 0, 0.2, TAU / 4, -TAU / 4);
const ring = new Path2D(); ring.arc(0, 0, 0.85, 0, TAU); ring.moveTo(0.51, 0); ring.arc(0, 0, 0.51, 0, TAU, true);
const heart = new Path2D(); heart.moveTo(0, 0.82); heart.bezierCurveTo(-0.5, 0.42, -0.96, 0, -0.9, -0.42); heart.bezierCurveTo(-0.82, -0.9, -0.2, -0.92, 0, -0.42); heart.bezierCurveTo(0.2, -0.92, 0.82, -0.9, 0.9, -0.42); heart.bezierCurveTo(0.96, 0, 0.5, 0.42, 0, 0.82);
/** In the order of DROP, SMOKE, SPARK, STAR, DASH, RING, HEART in fx.js. */
const SHAPES = [drop, shape((a) => 0.8 + 0.09 * Math.sin(a * 5) + 0.05 * Math.sin(a * 3)), shape(() => 0.72, 20), shape((a) => (0.94 / (Math.abs(Math.cos(a)) ** 0.6 + Math.abs(Math.sin(a)) ** 0.6)) ** (1 / 0.6), 48), dash, ring, heart], HEART = 6;

export class Paper {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); this.k = 1; this.tinted = new Map(); }
  setPixelRatio(k) { this.k = k; }
  setSize(w, h) { this.c.width = Math.round(w * this.k); this.c.height = Math.round(h * this.k); }
  initTexture() {}

  /** Everything that can be seen, from back to front. */
  collect(o, order, list) { if (!o.visible) return; if (o.isGroup) order = o.renderOrder; if (o.isMesh || o.isPoints) list.push([order, o.renderOrder, o.matrixWorld.elements[14], o.id, o]); for (const c of o.children) this.collect(c, order, list); }
  render(scene) {
    const { x, c } = this, list = []; scene.updateMatrixWorld(); this.collect(scene, 0, list); list.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3]);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, c.width, c.height); this.u = c.height / 10; for (const [, , , , o] of list) if (o.isPoints) this.points(o.geometry); else this.mesh(o);
    x.globalAlpha = 1;
  }
  mesh(o) {
    const { x, c, u } = this, e = o.matrixWorld.elements, { map, tint, alpha, frame, frames } = o.material.uniforms, g = o.geometry, box = (g.paper ||= measure(g)); if (alpha.value < 0.004 || Math.abs(e[0]) + Math.abs(e[1]) < 2e-3) return;
    x.setTransform(e[0] * u, -e[1] * u, -e[4] * u, e[5] * u, c.width / 2 + e[12] * u, c.height / 2 - e[13] * u); x.globalAlpha = Math.min(1, alpha.value); const color = tint.value, white = color.r > 0.995 && color.g > 0.995 && color.b > 0.995;
    if (box.round) { x.fillStyle = '#' + color.getHexString(''); x.fill(box.round); return; }
    const n = frames.value, img = white ? map.value.image : this.tint(map.value.image, color), w = img.width / n, draw = () => x.drawImage(img, Math.floor(frame.value % n) * w, 0, w, img.height, box.x, box.y, box.w, box.h);
    if (!box.path) { draw(); return; } x.save(); x.clip(box.path); draw(); x.restore();
  }
  /** A picture in another colour, kept small: it is only used for splashes. */
  tint(img, color) {
    const key = `${(img.paperId ||= ++ids)}${color.getHexString('')}`; let c = this.tinted.get(key); if (c) { this.tinted.delete(key); this.tinted.set(key, c); return c; }
    const k = Math.min(1, SMALL / img.height); c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#' + color.getHexString(''); x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0, c.width, c.height);
    this.tinted.set(key, c); if (this.tinted.size > TINTED) this.tinted.delete(this.tinted.keys().next().value); return c;
  }
  points(g) {
    const { x, c, u } = this, { position, tint, size, kind, turn } = g.attributes, n = Math.min(g.drawRange.count, size.count); x.globalAlpha = 1;
    for (let i = 0; i < n; i++) {
      const r = (size.array[i] * u) / 2, k = Math.round(kind.array[i]); if (r < 0.4) continue; const a = k === HEART ? 0 : turn.array[i], C = Math.cos(a) * r, S = Math.sin(a) * r, p = position.array, t = tint.array;
      x.setTransform(C, -S, S, C, c.width / 2 + p[i * 3] * u, c.height / 2 - p[i * 3 + 1] * u); x.fillStyle = `rgb(${(t[i * 3] * 255) | 0},${(t[i * 3 + 1] * 255) | 0},${(t[i * 3 + 2] * 255) | 0})`; x.fill(SHAPES[k] || SHAPES[2]);
    }
  }
}
let ids = 0;
/** Where the picture lies on this piece, and the outline to cut it with (only for the halves of a fruit). Up is down on a 2D canvas. */
function measure(g) {
  const { parameters: P, type } = g; if (type === 'CircleGeometry') { const round = new Path2D(); round.arc(0, 0, P.radius, 0, TAU); return { round }; } if (type === 'PlaneGeometry') return { x: -P.width / 2, y: -P.height / 2, w: P.width, h: P.height };
  const p = g.attributes.position.array, v = g.attributes.uv.array, path = new Path2D(); let w = 1, h = 1, far = 0, tall = 0; // the first point is the middle, the others go around it
  for (let i = 1; i < p.length / 3; i++) { const X = p[i * 3], Y = p[i * 3 + 1]; path.lineTo(X, -Y); if (Math.abs(X) > far) { far = Math.abs(X); w = X / (v[i * 2] - v[0]); } if (Math.abs(Y) > tall) { tall = Math.abs(Y); h = Y / (v[i * 2 + 1] - v[1]); } }
  path.closePath(); return { path, x: -v[0] * w, y: -(1 - v[1]) * h, w, h };
}
