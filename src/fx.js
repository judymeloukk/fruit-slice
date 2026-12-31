// Juice, the pen stroke that follows the finger, flashes, bomb beams, words and the crown on the player's head.
import * as THREE from 'three';
import { TAU, clamp, mix, pick, rand, smooth } from './paint.js';
import { INK, WHITE, lasso, star, stroke, trace } from './doodle.js';
import { C, RAINBOW, beams, dashes, splat, still, tag, word } from './theme.js';
import { crownSize, crown, putCrown } from './crowns.js';
import { boil, flat, texture } from './flat.js';

/* ---------- drops, puffs, sparks (one draw call), all flat ---------- */
const MAX = 1400;
const vert = `attribute float size,kind,turn; attribute vec3 tint; varying vec3 vC; varying float vK; varying vec2 vR; uniform float px; void main(){ vC=tint; vK=kind; vR=vec2(cos(turn),sin(turn)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=size*px; }`;
const frag = `varying vec3 vC; varying float vK; varying vec2 vR; void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; vec2 p=vec2(q.x*vR.x+q.y*vR.y,q.y*vR.x-q.x*vR.y); float d;
 if(vK<.5){ float w=mix(.62,.12,smoothstep(.1,-1.,p.x)); d=max(abs(p.y)-w*sqrt(max(0.,1.-p.x*p.x*.98)),abs(p.x)-.96); }
 else if(vK<1.5){ float a=atan(p.y,p.x); d=length(p)-.8-.09*sin(a*5.+vR.x*9.)-.05*sin(a*3.); }
 else if(vK<2.5) d=length(p)-.72;
 else if(vK<3.5){ vec2 a=abs(p); d=pow(a.x,.6)+pow(a.y,.6)-.94; }
 else if(vK<4.5){ vec2 a=vec2(max(abs(p.x)-.74,0.),p.y); d=length(a)-.2; }
 else if(vK<5.5) d=abs(length(p)-.68)-.17;
 else { vec2 a=vec2(abs(q.x),q.y+.86)*.6; d=a.x+a.y>1.?length(a-vec2(.25,.75))-.3536:min(length(a-vec2(0.,1.)),length(a-.5*max(a.x+a.y,0.)))*sign(a.x-a.y); }
 float e=fwidth(d); float k=1.-smoothstep(-e,e*.5,d); if(k<.01) discard; gl_FragColor=vec4(vC,k); }`;
export const DROP = 0, SMOKE = 1, SPARK = 2, STAR = 3, DASH = 4, RING = 5, HEART = 6;
const SHAPES = { star: STAR, heart: HEART, ring: RING, drop: DROP };

class Particles {
  constructor(scene) {
    this.list = []; const g = (this.geo = new THREE.BufferGeometry()); this.a = {};
    for (const [n, s] of [['position', 3], ['tint', 3], ['size', 1], ['kind', 1], ['turn', 1]]) { const b = new THREE.BufferAttribute(new Float32Array(MAX * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); this.a[n] = b.array; }
    this.mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false, uniforms: { px: { value: 50 } } });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50; scene.add(this.mesh); this.col = new THREE.Color();
  }
  add(o) { if (this.list.length >= MAX) this.list.shift(); const c = this.col.set(o.color); this.list.push({ g: 1, drag: 0, vx: 0, vy: 0, grow: 0, kind: DROP, t: 0, turn: rand(TAU), ...o, r: c.r, gr: c.g, b: c.b }); }
  update(dt, G) {
    const a = this.a; let n = 0;
    for (const p of this.list) {
      p.t += dt; if (p.t >= p.life || p.y < -7) continue;
      const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy = p.vy * f - G * p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const wet = p.kind === DROP || p.kind === DASH; if (wet) p.turn = Math.atan2(p.vy, p.vx);
      const k = p.t / p.life, i = n++; this.list[i] = p; a.position[i * 3] = p.x; a.position[i * 3 + 1] = p.y; a.position[i * 3 + 2] = 90; a.tint[i * 3] = p.r; a.tint[i * 3 + 1] = p.gr; a.tint[i * 3 + 2] = p.b;
      a.size[i] = p.kind === SMOKE ? p.size * (1 + p.grow * k) * (1 - smooth(0.45, 1, k)) : p.size * (wet ? 1.5 : 1) * (1 - k ** 2.2); a.kind[i] = p.kind; a.turn[i] = p.turn; // things get small and go; nothing fades to mist
    }
    this.list.length = n; this.geo.setDrawRange(0, n); for (const k in this.geo.attributes) this.geo.attributes[k].needsUpdate = true;
  }
}

/* ---------- everything together ---------- */
export class FX {
  constructor(view, canvas2d) {
    this.view = view; this.c = canvas2d; this.x = canvas2d.getContext('2d'); this.stains = []; this.sprays = []; this.slashes = []; this.pops = []; this.stars = []; this.rays = []; this.marks = []; this.falling = []; this.bits = []; this.shines = []; this.rainbow = false; this.blade = [WHITE]; this.juice = null; this.wears = []; this.flashA = 0; this.flashC = '255,255,255';
    this.tex = [0, 1, 2, 3, 4].map((i) => texture(splat(i))); this.dash = texture(dashes()); this.plane = new THREE.PlaneGeometry(1, 1); this.dots = new Particles(view.scene); this.layer = new THREE.Group(); view.scene.add(this.layer);
  }
  resize() { const v = this.view; this.c.width = Math.round(v.w * v.dpr); this.c.height = Math.round(v.h * v.dpr); this.dots.mat.uniforms.px.value = v.unit() * v.dpr; }
  /** Pictures are stacked by `order`, then by z. */
  sprite(tex, color, z, order) { const m = new THREE.Mesh(this.plane, flat(tex, color)); m.position.z = z; m.renderOrder = order; this.layer.add(m); return m; }
  drop(m) { this.layer.remove(m); m.material.dispose(); }

  stain(x, y, size, color, angle, { life = 0.3 } = {}) {
    const m = this.sprite(pick(this.tex), color, -60, -10 + this.stains.length * 0.001); m.position.x = x; m.position.y = y; m.rotation.z = rand(TAU); m.scale.setScalar(1e-3); this.stains.push({ m, t: 0, life, size }); while (this.stains.length > 26) this.drop(this.stains.shift().m);
  }
  /** Quick lines flying off a hit. */
  spray(x, y, r, color, life = 0.26) { const m = this.sprite(this.dash, color, 60, 30); m.position.x = x; m.position.y = y; m.rotation.z = rand(TAU); m.scale.setScalar(1e-3); this.sprays.push({ m, t: 0, r, life }); }
  /** A juicy hit: one flat splash that is gone at once, quick lines, and drops along the swipe. */
  splash(x, y, r, color, dx, dy, power = 1) {
    const a = Math.atan2(dy, dx); this.stain(x + dx * r * 0.2, y + dy * r * 0.2, r * rand(2.7, 3.2) * power, color, a); this.spray(x, y, r * 4.2 * power, color);
    for (let i = 0; i < 13 * power; i++) { const along = rand(-0.4, 1), sp = rand(3, 11) * power, q = a + rand(-0.6, 0.6) + (along < 0 ? Math.PI : 0); this.dots.add({ kind: i % 3 ? DROP : DASH, x: x + rand(-r, r) * 0.6, y: y + rand(-r, r) * 0.4, vx: Math.cos(q) * sp, vy: Math.sin(q) * sp + rand(0, 2.5), size: rand(0.2, 0.4) * power, color, life: rand(0.35, 0.75), drag: 1.6 }); }
    if (this.juice?.shape) for (let i = 0; i < 9 * power; i++) { const q = rand(TAU), sp = rand(3, 9), drop = this.juice.shape === 'drop'; this.dots.add({ kind: SHAPES[this.juice.shape], x, y, vx: Math.cos(q) * sp, vy: Math.sin(q) * sp + 1.5, size: drop ? rand(0.24, 0.42) : rand(0.34, 0.62), color: pick(this.juice.colors), life: rand(0.35, 0.75), g: this.juice.shape === 'ring' ? -0.1 : 0.5, drag: 1.4 }); } // the juice effect from the shop
    for (let i = 0; i < 9 * power; i++) { const q = rand(TAU), sp = rand(3, 11); this.dots.add({ x, y, vx: Math.cos(q) * sp, vy: Math.sin(q) * sp, size: rand(0.12, 0.22), color, life: rand(0.3, 0.7), drag: 1.2 }); }
  }
  slash(x, y, dx, dy, len = 7) { this.slashes.push({ x, y, a: Math.atan2(dy, dx), len, t: 0, b: rand(-0.16, 0.16) }); }
  pop(lines, x, y, { life = 1.15, from = 1.5, rise = 0, tilt = 0, fixed = false, size = 0 } = {}) { const p = { lines, x, y, life, from, rise, tilt, fixed, size, t: 0 }; this.pops.push(p); return p; }
  /** One line of news low on the screen, under the player's face; new news replaces old, and any points still showing step aside for it. */
  banner(text, size, color, life = 1.3) { if (this.news) this.news.life = Math.min(this.news.life, this.news.t + 0.1); this.news = this.pop([[text, size, color]], 0, -3, { life, tilt: rand(-0.04, 0.02) }); for (const q of this.pops) if (q.size) q.to = this.beside(q.x, q.size); }
  /** A place next to the face (never on it) and above the news line, on the side where the action was if there is room. */
  beside(x, size) { const f = this.face?.() ?? 0, room = this.view.hw - size * 0.4, side = x < f ? -1 : 1, at = (d) => f + d * Math.max(d * (x - f), 2 + size * 0.42); return { x: Math.abs(at(side)) < room || Math.abs(at(-side)) >= room ? at(side) : at(-side), y: -2.3 + size * 0.36 }; }
  /** Points and praise: low on the screen, or beside the face while there is news. */
  tag(big, small, x, _y, { size = 3.9, ...o } = {}) {
    const news = this.pops.includes(this.news) && this.news.t < this.news.life - 0.25, p = news ? this.beside(x, size) : { x, y: (this.busy?.() ? -3.95 : -4.75) + size * 0.4 }; for (const q of this.pops) if (q.size && q.t < q.life - 0.3 && Math.abs((q.to || q).x - p.x) < 4) q.life = Math.min(q.life, q.t + 0.12); // the newest one takes the place
    return this.pop([[big, small]], p.x, p.y, { size, tilt: rand(-0.09, 0.03), ...o });
  }
  critical(x, y, dx, dy, points) {
    this.flash('255,213,43', 0.3); for (let i = -6; i <= 6; i++) if (i) this.stars.push({ x, y, vx: -dy * i * 2.1, vy: dx * i * 2.1, t: -Math.abs(i) * 0.012, s: rand(0.36, 0.52), r: rand(TAU), w: rand(-5, 5), k: Math.abs(i) });
    this.burst = { x, y, a: Math.atan2(dy, dx), t: 0 }; this.tag(`+${points}`, 'critical!', x, y, { size: 3.7, life: 1.1 });
  }
  miss(x) { this.marks.push({ x: clamp(x, -this.view.hw + 0.8, this.view.hw - 0.8), t: 0, s: rand(50) | 0 }); }
  flash(rgb, a) { this.flashC = rgb; this.flashA = Math.max(this.flashA, a); }
  ray(x, y, color = '255,255,255', keep = 9) { this.rays.push({ x, y, a: rand(TAU), w: rand(0.06, 0.2), t: 0, color, keep, len: 30 }); }
  clear() { for (const s of this.stains) this.drop(s.m); for (const s of this.sprays) this.drop(s.m); this.stains = []; this.sprays = []; this.slashes = []; this.pops = []; this.stars = []; this.rays = []; this.marks = []; this.falling = []; this.bits = []; this.shines = []; this.burst = null; this.dots.list.length = 0; }

  update(dt, real, G) {
    this.dots.update(dt, G);
    this.stains = this.stains.filter((s) => { s.t += real; const k = s.t / s.life; if (k >= 1) { this.drop(s.m); return false; } s.m.scale.setScalar(s.size * Math.max(0.001, (0.6 + 0.4 * clamp(s.t / 0.07)) * (1 - smooth(0.5, 1, k)))); return true; });
    this.sprays = this.sprays.filter((s) => { s.t += real; const k = s.t / s.life; if (k >= 1) { this.drop(s.m); return false; } s.m.scale.setScalar(s.r * mix(0.55, 1, 1 - (1 - k) ** 3)); s.m.material.opacity = k > 0.75 ? 0.6 : 1; return true; });
  }

  /** The crown on the player's head: drops in, lands with a squash, then follows. */
  crown(h, level, t) {
    const c = crown(level), u = this.view.unit() * h.s, p = this.view.toPx(h.x, h.y), want = (u * crownSize[level]) / 160, s = Math.max(want * 0.74, Math.min(want, (p.y - 6) / c.tall)); // shrink a little rather than leave the picture
    const k = clamp(t / 0.34), up = 9 * (1 - k * k) + (crownSize[level] - 17) * 0.18, land = t > 0.34 ? Math.exp(-(t - 0.34) * 9) * Math.cos((t - 0.34) * 26) * 0.16 : -0.1;
    if (level > 3 && t > 0.3) { const { x } = this, R = 210 * s * clamp((t - 0.3) / 0.15); x.save(); x.translate(p.x, p.y - up * u); x.rotate(h.a); x.translate(0, -30 * s); still(x, beams(true), boil.value, -R, -R, R * 2, R * 2); x.restore(); }
    this.stamp(level, p, h.a, s, up * u, 1 + land, 1 - land, clamp(t / 0.12));
  }
  stamp(level, p, a, s, up, sx, sy, alpha) { const { x } = this; x.save(); x.globalAlpha = alpha; x.translate(p.x, p.y); x.rotate(a); x.translate(0, -up + 40 * s); x.scale(s * sx, s * sy); x.translate(0, -40); putCrown(x, level, boil.value); x.restore(); }

  /** A lost crown hops off, grows legs and runs away. */
  dropCrown(h, level) { const vy = 7.5, floor = -3.5, g = 22; this.falling.push({ level, x: h.x, y0: h.y, a0: h.a, s: (h.s * crownSize[level]) / 160, dir: h.x >= 0 ? 1 : -1, t: 0, vy, g, floor, T: (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0.1, h.y - floor))) / g }); }
  runaway(f, real) {
    const { x, view: v } = this, u = v.unit(); f.t += real; const air = f.t < f.T, k = clamp(f.t / f.T), r = f.t - f.T; let y, a, sx = 1, sy = 1;
    if (air) { y = f.y0 + f.vy * f.t - (f.g / 2) * f.t * f.t; f.x += f.dir * 1.2 * real; a = mix(f.a0, f.dir * TAU, k * k * (3 - 2 * k)); }
    else { const q = Math.exp(-r * 9) * Math.cos(r * 24) * 0.42; sx = 1 + q; sy = 1 - q; const go = clamp((r - 0.32) / 0.35); f.x += f.dir * 11 * go * real; y = f.floor + Math.abs(Math.sin(r * 15)) * 0.24 * go; a = f.dir * 0.2 * go; }
    const p = v.toPx(clamp(f.x, -v.hw - 3, v.hw + 3), y), s = u * f.s * mix(1, 0.6, k); x.save(); x.translate(p.x, p.y); x.rotate(a); x.translate(0, 40 * s); x.scale(s * sx, s * sy); x.translate(0, -40);
    if (!air) for (const e of [-1, 1]) { const w = Math.sin(r * 30) * e * clamp((r - 0.25) / 0.2), fx = e * 28 + w * 30, fy = 86 - Math.max(0, w * f.dir) * 22; stroke(x, [[e * 28, 34], [fx, fy], [fx, fy], [fx + f.dir * 16, fy - 1]], WHITE, 9, 3 + e, { amp: 1 }); }
    putCrown(x, f.level, boil.value); x.fillStyle = INK; const big = air ? 11 : 8.5; for (const e of [-1, 1]) { x.beginPath(); x.ellipse(e * 17 - f.dir * (air ? 0 : 7), -8, big, big * 1.2, 0, 0, TAU); x.fill(); }
    x.restore(); return Math.abs(f.x) < v.hw + 2.2;
  }

  /** Little drawings thrown in every direction. */
  explode(x, y, art, n) { for (let i = 0; i < n; i++) { const a = rand(TAU), v = n > 1 ? rand(5, 15) : 0; this.bits.push({ c: art[i % art.length], x, y, vx: Math.cos(a) * v + (n > 1 ? 0 : 1.6), vy: Math.sin(a) * v + (n > 1 ? 4 : 11), a: rand(TAU), w: rand(-9, 9), s: n > 1 ? rand(0.75, 1.5) : 2.6, t: 0, life: n > 1 ? rand(0.9, 1.5) : 1.8 }); } }
  /** Beams behind a victory. */
  shine(x, y, life) { this.shines.push({ x, y, t: 0, life }); }

  draw(real, blades) {
    const { x, view: v } = this, u = v.unit(), dpr = v.dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, v.w, v.h);
    const P = (a, b) => v.toPx(a, b);
    this.shines = this.shines.filter((q) => { q.t += real; const k = q.t / q.life; if (k >= 1) return false; const c = P(q.x, q.y), R = u * 8.5 * (1 - (1 - clamp(q.t / 0.3)) ** 3) * (1 - smooth(0.8, 1, k)); still(x, beams(), boil.value, c.x - R, c.y - R, R * 2, R * 2); return true; });
    // beams of light
    this.rays = this.rays.filter((r) => { r.t += real; if (r.t > r.keep) return false; const c = P(r.x, r.y), a = -(r.a + r.t * 0.08), k = clamp(r.t / 0.22), L = r.len * u * k, f = r.keep < 5 ? 1 - r.t / r.keep : 1, w = r.w * (r.keep < 5 ? f : 1); x.fillStyle = `rgb(${r.color})`; x.beginPath(); x.moveTo(c.x, c.y); x.lineTo(c.x + Math.cos(a - w / 2) * L, c.y + Math.sin(a - w / 2) * L); x.lineTo(c.x + Math.cos(a + w / 2) * L, c.y + Math.sin(a + w / 2) * L); x.fill(); return true; });
    // the long white cut
    this.slashes = this.slashes.filter((s) => { s.t += real; const k = s.t / 0.17; if (k >= 1) return false; const c = P(s.x, s.y), L = s.len * u * (0.55 + 0.45 * Math.sqrt(k)), w = u * 0.17 * (1 - k) ** 0.7; x.save(); x.translate(c.x, c.y); x.rotate(-s.a); x.fillStyle = WHITE; x.beginPath(); x.moveTo(-L / 2, 0); x.quadraticCurveTo(L * s.b, -w + s.b * u * 0.6, L / 2, 0); x.quadraticCurveTo(L * s.b, w + s.b * u * 0.6, -L / 2, 0); x.fill(); x.restore(); return true; });
    this.falling = this.falling.filter((f) => this.runaway(f, real));
    this.bits = this.bits.filter((q) => { q.t += real; const k = q.t / q.life; if (k >= 1 || q.y < -7) return false; q.vy -= 15 * real; q.x += q.vx * real; q.y += q.vy * real; q.a += q.w * real; const c = P(q.x, q.y), z = q.s * u * (1 - smooth(0.75, 1, k)) * clamp(q.t / 0.08), h = (z * q.c.height * (q.c.frames || 1)) / q.c.width; x.save(); x.translate(c.x, c.y); x.rotate(q.a); still(x, q.c, boil.value, -z / 2, -h / 2, z, h); x.restore(); return true; });
    if (this.wear) this.crown(...this.wear); for (const w of this.wears) this.crown(...w);
    for (const b of blades) this.trail(b);
    if (this.burst) { const b = this.burst; b.t += real; const k = b.t / 0.32; if (k >= 1) this.burst = null; else { const c = P(b.x, b.y); x.save(); x.translate(c.x, c.y); x.rotate(-b.a); x.fillStyle = WHITE; for (const q of [0.45, -0.45, Math.PI - 0.45, Math.PI + 0.45]) { x.save(); x.rotate(q); const L = u * mix(1.6, 3.4, k), w = u * 0.13 * (1 - k); x.beginPath(); x.moveTo(u * 0.4, 0); x.quadraticCurveTo(L * 0.5, -w, L, 0); x.quadraticCurveTo(L * 0.5, w, u * 0.4, 0); x.fill(); x.restore(); } x.restore(); } }
    this.stars = this.stars.filter((s) => { s.t += real; if (s.t < 0) return true; const k = s.t / 0.75; if (k >= 1) return false; const e = 1 - (1 - k) ** 3, c = P(s.x + s.vx * e * 0.42, s.y + s.vy * e * 0.42), R = s.s * u * (1 - k ** 3); x.save(); x.translate(c.x, c.y); x.rotate(s.r + s.w * s.t); x.fillStyle = C.yellow; x.beginPath(); for (const [a, b] of star(0, 0, R, 5, 0.46, s.k)) x.lineTo(a, b); x.fill(); x.restore(); return true; });
    // red X where a fruit was dropped
    this.marks = this.marks.filter((m) => { m.t += real; const k = m.t / 1.3; if (k >= 1) return false; const c = P(m.x, -4.25), s = u * 0.36 * (1 + 0.9 * (1 - clamp(m.t / 0.16)) ** 2) * (1 - smooth(0.85, 1, k)); if (s > 1) cross(x, c.x, c.y, s, C.red, s * 0.42, m.s); return true; });
    // words
    this.pops = this.pops.filter((p) => {
      p.t += real; if (p.t >= p.life) return false; if (p.to) { const k = 1 - Math.exp(-real * 22); p.x += (p.to.x - p.x) * k; p.y += (p.to.y - p.y) * k; } const a = clamp(p.t / 0.13), out = smooth(p.life - 0.16, p.life, p.t); const sc = mix(p.from, 1, 1 - (1 - a) ** 3) * (1 + 0.06 * Math.sin(clamp((p.t - 0.13) / 0.2) * Math.PI)) * (1 - out * 0.7);
      const W = p.size ? [[tag(p.lines[0][0], p.lines[0][1], Math.round(p.size * u * dpr)), p.size * 0.8]] : p.lines.map(([t, s, st]) => [word(t, Math.round(s * u * dpr * 1.25), st), s]); const H = W.reduce((n, [, s]) => n + s * 1.06, 0) * u, wide = Math.max(...W.map(([c]) => c.width)) / dpr, c = P(p.x, p.y + p.rise * p.t), fit = Math.min(1, (v.w - 16) / wide);
      const px = p.fixed ? c.x : clamp(c.x, (wide * fit) / 2 + 8, v.w - (wide * fit) / 2 - 8), py = p.fixed ? c.y : clamp(c.y, H / 2 + 10, v.h - H / 2 - 10);
      x.save(); x.translate(px, py); x.rotate(p.tilt); x.scale(sc * fit, sc * fit); x.globalAlpha = Math.min(1, a * 2) * (1 - out); let y = -H / 2; for (const [cv, s] of W) { const w = cv.width / dpr, h = cv.height / dpr; x.drawImage(cv, -w / 2, y + (s * u * 1.06) / 2 - h / 2, w, h); y += s * u * 1.06; } x.restore(); return true;
    });
    if (this.flashA > 0.004) { x.fillStyle = `rgba(${this.flashC},${this.flashA})`; x.fillRect(-60, -60, v.w + 120, v.h + 120); this.flashA *= Math.exp(-real * 5.5); }
  }

  /** The pen stroke that follows the finger, and a small loop round the fingertip. */
  trail(b) {
    const { x, view: v } = this, u = v.unit(), now = performance.now(), bow = b.wild ? b.wild() : this.rainbow, pts = b.pts.filter((p) => now - p.at < 210);
    if (pts.length > 1) {
      const q = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < 6; k++) { const t = k / 6, t2 = t * t, t3 = t2 * t, f = (a, b2, c, d) => 0.5 * (2 * b2 + (c - a) * t + (2 * a - 5 * b2 + 4 * c - d) * t2 + (3 * b2 - a - 3 * c + d) * t3); q.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y), k: mix(p1.at, p2.at, t), c: mix(p1.c, p2.c, t) }); } }
      const L = pts[pts.length - 1]; q.push({ x: L.x, y: L.y, k: L.at, c: L.c }); const n = q.length;
      const side = []; for (let i = 0; i < n; i++) { const a = q[Math.max(0, i - 1)], c = q[Math.min(n - 1, i + 1)], dx = c.x - a.x, dy = c.y - a.y, l = Math.hypot(dx, dy) || 1, age = clamp((now - q[i].k) / 210), head = i / (n - 1), many = !bow && this.blade.length > 1, w = (bow ? 0.3 : many ? 0.2 : 0.125) * (1 - age) ** 0.7 * smooth(0, 0.5, head) * (1 + 0.14 * Math.sin(q[i].x * 2.1 + q[i].y * 1.7)) * q[i].c; side.push([(-dy / l) * w, (dx / l) * w]); }
      /** One band of the stroke, from side a to side b (-1..1). */
      const band = (a, b, c) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < n; i++) { const p = v.toPx(q[i].x + side[i][0] * a, q[i].y + side[i][1] * a); i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y); } for (let i = n - 1; i >= 0; i--) { const p = v.toPx(q[i].x + side[i][0] * b, q[i].y + side[i][1] * b); x.lineTo(p.x, p.y); } x.closePath(); x.fill(); };
      const cols = bow ? RAINBOW : this.blade, m = cols.length; if (m > 1) cols.forEach((c, i) => band(-1 + (i * 2) / m, -1 + ((i + 1) * 2) / m + 0.03, c)); else { band(-1, 1, cols[0]); const e = v.toPx(q[n - 1].x, q[n - 1].y); x.beginPath(); x.arc(e.x, e.y, u * 0.125 * q[n - 1].c, 0, TAU); x.fill(); }
    }
    if (b.tip && now - b.tip.at < 260 && !b.mouse) { const p = v.toPx(b.tip.x, b.tip.y); lasso(x, p.x, p.y, u * 0.24, b.color || WHITE, u * 0.065, 3 + boil.value * 4, u * 0.012); }
  }
}
export function cross(x, cx, cy, s, c, w, seed = 1) { x.save(); x.translate(cx, cy); const k = s / 16; x.scale(k, k); stroke(x, [[-15, -16], [0, 1], [16, 15]], c, w / k, seed); stroke(x, [[15, -15], [-1, 0], [-16, 17]], c, w / k, seed + 5); x.restore(); }
export { pick, rand, texture, trace };
