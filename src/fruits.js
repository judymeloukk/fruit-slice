// The fruit catalogue, and how each one is shown and cut. The drawings themselves live in art.js.
import * as THREE from 'three';
import { ART, drawFruit, outline, skinRoom } from './art.js';
import { INK, WHITE, frames, wave } from './doodle.js';
import { flat, forget, texture } from './flat.js';
import { canvas, rand } from './paint.js';

/** r = size in the world, juice = colour of its drops, hits = where a long fruit can be touched (in sizes). */
const LONG = { hits: [[-0.76, 0.36, 0], [-0.42, -0.12, 0], [0.05, -0.44, 0], [0.7, -0.42, 0]], long: true };
export const DEFS = {
  watermelon: { r: 1.32, juice: '#f53b4c' }, orange: { r: 0.94, juice: '#ff921c' }, lemon: { r: 0.86, juice: '#ffe02e' }, lime: { r: 0.8, juice: '#84d943' }, redApple: { r: 0.98, juice: '#ffe9ae' }, greenApple: { r: 0.98, juice: '#c8f06a' },
  kiwi: { r: 0.8, juice: '#84d943' }, peach: { r: 0.94, juice: '#ffb45e' }, mango: { r: 0.98, juice: '#ffcf2e' }, pear: { r: 0.9, juice: '#e4f07a' }, plum: { r: 0.84, juice: '#b765e8' }, passion: { r: 0.84, juice: '#ffb81c' },
  coconut: { r: 1.0, juice: '#ffffff' }, pineapple: { r: 1.0, juice: '#ffdf3d' }, banana: { r: 1.0, juice: '#ffe98a', hitR: 0.52, ...LONG }, strawberry: { r: 0.86, juice: '#ff4a63' },
  pomegranate: { r: 1.28, juice: '#e4103a', special: true },
  ...Object.fromEntries([['freeze', '#8adfff'], ['frenzy', '#ff5a49'], ['double', '#b98af5']].map(([power, juice]) => [power, { r: 1.05, juice, hitR: 0.75, ...LONG, special: true, power }])),
  king: { r: 1.32, juice: '#f53b4c', special: true },
  bomb: { r: 1.0, juice: '#333333', special: true },
  // Boss Rush: the bosses and what they throw
  cub: { r: 1.2, juice: '#ffdf6b', special: true }, megaPine: { r: 1.3, juice: '#ffdf3d', special: true }, durian: { r: 1.3, juice: '#ffdf6b', special: true }, goldApple: { r: 1.1, juice: '#ffe894', special: true }, seed: { r: 0.7, juice: '#c98a4b', special: true }, flame: { r: 0.74, juice: '#ff921c', special: true },
};
export const FRUITS = Object.keys(DEFS).filter((k) => !DEFS[k].special);

const clip = (poly, nx, ny, d) => { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], u = a[0] * nx + a[1] * ny - d, v = b[0] * nx + b[1] * ny - d; if (u >= 0) out.push(a); if (u >= 0 !== v >= 0) { const t = u / (u - v); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out; };
const middle = (p) => { let A = 0, x = 0, y = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length], k = a * d - c * b; A += k; x += (a + c) * k; y += (b + d) * k; } return Math.abs(A) < 1e-3 ? null : [x / (3 * A), y / (3 * A), Math.abs(A / 2)]; };
const RARES = 9; // rare drawings kept ready at the same time

export class FruitKit {
  constructor() { this.kinds = {}; this.rares = new Map(); this.skin = 'plain'; const one = canvas(2), x = one.getContext('2d'); x.fillStyle = WHITE; x.fillRect(0, 0, 2, 2); this.ink = flat(texture(one), INK); this.eye = new THREE.CircleGeometry(1, 16); this.eye.shared = true; }
  /** Draw every fruit once. Yields between fruits so the page stays responsive. */
  async load(onStep) { const names = Object.keys(DEFS); for (let i = 0; i < names.length; i++) { this.build(names[i]); onStep?.((i + 1) / names.length); await new Promise((r) => setTimeout(r)); } }
  build(name) {
    const def = DEFS[name], a = { ...ART[name], A: ART[name].A + (def.special ? 0 : skinRoom(this.skin)) }, W = a.A * 2, k = def.r / a.r, geo = new THREE.PlaneGeometry(W * k, W * k); geo.shared = true;
    this.kinds[name] = { name, def, art: a, k, geo, shape: outline(name).map(([x, y]) => [x * k, -y * k]) }; Object.assign(this.kinds[name], this.paint(name, null));
  }
  /** Dress every fruit in another skin. `show(textures)` hands the new pictures to the graphics card before anybody plays. */
  async reskin(skin, show) {
    if (skin === this.skin) return; this.skin = skin; const old = [...this.rares.values()]; this.rares.clear();
    for (const name of FRUITS) { if (this.skin !== skin) break; const was = this.kinds[name]; old.push(was); this.build(name); const { mat, inMat } = this.kinds[name]; show?.([mat.map, inMat?.map]); await new Promise((r) => setTimeout(r)); }
    setTimeout(() => old.forEach((o) => this.scrap(o)), 9000);
  }
  scrap(o) { for (const c of o.art2d) if (c) forget(c); o.mat.dispose(); o.inMat?.dispose(); o.geo?.dispose(); }
  paint(name, rare) {
    const { art: a, def } = this.kinds[name], px = rare ? 320 : a.px || 384, W = a.A * 2, skin = def.special ? 'plain' : this.skin, whole = frames(W, W, px, (x, s) => drawFruit(x, name, s, { rare, skin })), inside = a.cut && frames(W, W, px, (x, s) => drawFruit(x, name, s, { rare, inside: true }), 1);
    return { art2d: [whole, inside], mat: flat(texture(whole)), inMat: inside && flat(texture(inside)) };
  }
  /** Rare versions are drawn when they are first needed; the last few are kept. */
  look(name, rare) {
    const k = this.kinds[name]; if (!rare) return k; const id = name + rare; let l = this.rares.get(id); if (l) this.rares.delete(id); else l = this.paint(name, rare); this.rares.set(id, l);
    if (this.rares.size > RARES) { const [old, o] = this.rares.entries().next().value; this.rares.delete(old); setTimeout(() => this.scrap(o), 9000); } // by then its last pieces are long gone
    return { ...k, ...l };
  }
  mesh(name, rare) { const k = this.look(name, rare), g = new THREE.Group(); g.add(new THREE.Mesh(k.geo, k.mat)); return g; }
  /** Cut along a line: nWorld points across the cut, q is how the fruit is turned. Gives two halves showing the inside, each with its own eyes; the first is on the nWorld side. */
  split(name, nWorld, q, offset = 0, rare = null) {
    const k = this.look(name, rare), n = nWorld.clone().applyQuaternion(q.clone().invert()); let nx = n.x, ny = n.y; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (k.def.long) { const s = nx < 0 ? -1 : 1; ny *= 0.4; nx = s * Math.max(Math.abs(nx), 0.6); const m = Math.hypot(nx, ny); nx /= m; ny /= m; offset *= 0.5; } // a banana always splits across its length
    const H = k.art.A * k.k, seed = rand(1000), edge = [], tx = -ny, ty = nx; for (let i = 0; i <= 14; i++) { const t = (i / 14) * 2 - 1; edge.push([t, wave(i * 0.8, seed) * 0.02 * k.def.r]); }
    return [1, -1].map((side) => {
      const part = middle(clip(k.shape, nx * side, ny * side, offset * side)); if (!part || part[2] < 0.004) return null; const [cx, cy] = part;
      // the picture's square on this side of the cut, with the cut itself drawn by hand
      const sq = clip([[-H, -H], [H, -H], [H, H], [-H, H]], nx * side, ny * side, offset * side), on = sq.map(([a, b]) => Math.abs(a * nx + b * ny - offset) < 1e-6 * H + 1e-9), i0 = sq.findIndex((_, i) => on[i] && on[(i + 1) % sq.length]); if (i0 < 0) return null;
      const A = sq[i0], B = sq[(i0 + 1) % sq.length], poly = []; for (let i = 0; i < sq.length; i++) { const j = (i0 + 2 + i) % sq.length; if (j !== i0 && j !== (i0 + 1) % sq.length) poly.push(sq[j]); }
      const ta = A[0] * tx + A[1] * ty, tb = B[0] * tx + B[1] * ty, at = (t) => { const u = (t / H + 1) * 7, i = Math.max(0, Math.min(13, Math.floor(u))); return edge[i][1] + (edge[i + 1][1] - edge[i][1]) * Math.max(0, Math.min(1, u - i)); };
      for (let i = 0; i <= 20; i++) { const t = ta + ((tb - ta) * i) / 20, d = offset + at(t); poly.push([tx * t + nx * d, ty * t + ny * d]); }
      const pos = [0, 0, 0], uv = [(cx / H + 1) / 2, (cy / H + 1) / 2], idx = []; poly.forEach(([a, b], i) => { pos.push(a - cx, b - cy, 0); uv.push((a / H + 1) / 2, (b / H + 1) / 2); idx.push(0, i + 1, ((i + 1) % poly.length) + 1); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); const g = new THREE.Group(); g.add(new THREE.Mesh(geo, k.inMat));
      if (part[2] > 0.25 * k.def.r * k.def.r) for (const e of [-1, 1]) { const m = new THREE.Mesh(this.eye, this.ink), s = 0.075, gap = 0.135; m.scale.set(s * 0.82, s, 1); m.rotation.z = Math.atan2(ty, tx); m.position.set(tx * e * gap, ty * e * gap, 0.1); g.add(m); }
      return { group: g, center: new THREE.Vector3(cx, cy, 0) };
    });
  }
}
export const freeGroup = (g) => g.traverse((o) => { if (o.geometry && !o.geometry.shared) o.geometry.dispose(); });
