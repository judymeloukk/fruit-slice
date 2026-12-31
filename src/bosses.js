// Boss Rush: four bosses, one after the other. Each has its own way of moving and its own attack; only the finger can beat them.
import * as THREE from 'three';
import { freeGroup } from './fruits.js';
import { SMOKE, STAR, pick, rand, texture } from './fx.js';
import { bossCrown } from './crowns.js';
import { bounce } from './king.js';
import { TAU, clamp, mix } from './paint.js';
import { confetti, gash } from './stickers.js';
import { bossFace, target, thorns, wings } from './boss-art.js';

const HOME = -0.35, // where they hang; `y` moves the tall ones down a little
  DROP = 0.8, PAUSE = 1.7, GRACE = 1.1;
/** face and hat: width, height, and where they sit from his middle. */
export const BOSSES = [
  { id: 'king', kind: 'king', name: 'king watermelon', hp: 18, scale: 1.7, worth: 50, face: [3.5, 2.73, 0, -0.1], hat: [3.1, 2.67, 0.12, 2.98], R: 2.05, y: 0, inside: '#f53b4c', act: 'spit', tip: 'slice his seeds before they land' },
  { id: 'megaPine', kind: 'megaPine', name: 'mega pineapple', hp: 20, scale: 1.62, worth: 75, face: [2.9, 2.3, 0, -0.5], R: 1.7, y: -0.75, inside: '#fff0a8', act: 'hop', tip: 'leave the bombs alone' },
  { id: 'durian', kind: 'durian', name: 'dragon durian', hp: 24, scale: 1.6, worth: 100, face: [3.0, 2.4, 0, 0.05], R: 2.0, y: -0.35, inside: '#fff3bf', act: 'dragon', tip: 'stop when his thorns are out', wings: true },
  { id: 'goldApple', kind: 'goldApple', name: 'golden apple', hp: 18, scale: 1.35, worth: 125, face: [2.1, 1.68, 0, -0.05], hat: [1.7, 1.46, 0.3, 1.95], R: 1.3, y: 0, inside: '#fff3bf', act: 'dart', tip: 'only the real one can be hurt' },
];
const EASY = 25, FAST = 120; // points for each life left, and the seconds under which speed pays

export class BossRush {
  constructor(game) { this.g = game; this.f = null; this.list = []; this.fakes = []; this.shots = []; }
  get here() { return !!this.f; }
  reset() { this.clear(); this.i = 0; this.wait = 0.4; this.safe = 0; this.on = false; }
  begin() { this.reset(); this.on = true; }
  side(tex, w, h, z, order) { const m = this.g.fx.sprite(texture(tex), '#ffffff', z, order); m.scale.set(w, h, 1); return m; }

  /** Every frame of a Boss Rush round. */
  tick(real) {
    this.safe = Math.max(0, this.safe - real); if (!this.on || this.f || (this.wait -= real) > 0) return;
    if (this.i < BOSSES.length) this.enter(BOSSES[this.i]); else this.won();
  }
  enter(B) {
    const { g } = this; this.B = B; this.hp = this.max = B.hp; this.stage = 'drop'; this.t = 0; this.ouch = 0; this.seen = new Map(); this.last = 0; this.landed = false; this.cuts = []; this.spiky = false; this.sly = false; this.next = 2.2; this.count = 0; this.spot = 0; this.home = HOME + B.y; this.from = this.to = { x: 0, y: this.home }; this.move = 1; this.mood = null;
    const f = (this.f = g.spawn(B.kind, { x: 0, y: 9, gravity: 0, scale: B.scale, w: new THREE.Vector3(), q: new THREE.Quaternion(), steer: (dt, real) => this.steer(dt, real), struck: (...a) => this.hit(...a), gone: () => this.tidy() })); f.p.z = -46;
    if (B.wings) this.wings = this.side(wings(), 9.4, 4.45, -48, -3); this.thorns = this.side(thorns(), 0.01, 0.01, -47, -2); this.face = this.side(bossFace(B.id, 0), B.face[0], B.face[1], -42, 0); this.hat = B.hat && this.side(bossCrown(), B.hat[0], B.hat[1], -41, 0);
    this.steer(0, 0); g.ui.goal(`${this.i + 1} of ${BOSSES.length} · ${B.tip}`); g.ui.king({ hp: this.hp, max: this.max, name: B.name }); g.sound.kingComes(); g.fx.banner(B.name.toUpperCase() + '!', 1.15, 'yellow', 1.7);
  }
  steer(dt, real) {
    const { g, f, B } = this; this.t += dt; this.ouch = Math.max(0, this.ouch - real); let lean = Math.sin(this.t * 1.5) * 0.06;
    if (this.stage === 'drop') { const k = clamp(this.t / DROP); f.p.x = 0; f.p.y = mix(9, this.home, bounce(k)); if (!this.landed && k >= 0.45) { this.landed = true; g.shake = 0.7; g.sound.stomp(); } if (k >= 1) { this.stage = 'fight'; this.t = 0; } } else lean += this[B.act](dt) || 0;
    if (!this.f) return; if (this.ouch > 0) lean += Math.sin(g.now * 60) * 0.06; f.q.setFromEuler(new THREE.Euler(0, 0, lean)); const { x, y } = f.p, mood = this.ouch > 0 ? 3 : this.sly ? 4 : this.hp > this.max * 0.6 ? 0 : this.hp > this.max * 0.28 ? 1 : 2; if (this.mood !== mood) { this.mood = mood; this.face.material.map = texture(bossFace(B.id, mood)); }
    this.face.position.set(x + B.face[2], y + B.face[3], -42); this.face.rotation.z = lean; if (this.hat) { this.hat.position.set(x - Math.sin(lean) * B.hat[3] + B.hat[2], y + B.hat[3] + this.ouch * 1.6, -41); this.hat.rotation.z = lean - 0.1; } if (this.wings) { this.wings.position.set(x, y + 0.7, -48); this.wings.scale.y = 4.45 * (1 + 0.14 * Math.sin(this.t * 7)); }
    const s = this.thorns.scale.x + ((this.spiky ? B.R * 3.5 : 0.01) - this.thorns.scale.x) * (1 - Math.exp(-real * 16)); this.thorns.position.set(x, y, -47); this.thorns.scale.set(s, s, 1); this.thorns.visible = s > B.R * 1.9; for (const c of this.cuts) { c.m.position.x = x + c.x; c.m.position.y = y + c.y; }
  }

  /* ---------- how each one fights ---------- */
  /** King Watermelon sways about and spits seeds at the player: slice them before they land. */
  spit(dt) { const { g, f } = this, T = this.t; f.p.x = Math.sin(T * 0.75) * g.view.hw * 0.27; f.p.y = this.home + Math.sin(T * 1.7) * 0.22; this.next -= dt; this.sly = this.next < 0.6; if (this.next <= 0) { const n = this.hp < this.max / 2 ? 2 : 1; for (let i = 0; i < n; i++) this.shoot('seed', (i ? -1 : 1) * pick([-1, 1]), 2.5, i * 0.6); this.next = 3.8; } return this.sly ? Math.sin(T * 34) * 0.05 : 0; }
  /** Mega Pineapple jumps from place to place. The ground shakes and throws bombs up: leave those alone. */
  hop(dt) {
    const { g, f } = this, hw = g.view.hw; this.move += dt / 1.15; if (this.move >= 1.25) { this.move = 0; this.from = { x: f.p.x }; let s; do s = Math.floor(rand(3)) - 1; while (s === this.spot); this.spot = s; this.to = { x: s * hw * 0.4 }; this.air = true; }
    const k = clamp(this.move); f.p.x = mix(this.from.x, this.to.x, k); f.p.y = this.home + (this.air ? 6 * k * (1 - k) : 0);
    if (this.air && k >= 1) { this.air = false; f.punch = 1; g.shake = 0.45; g.sound.stomp(); if (this.hp < this.max / 2 || ++this.count % 2) for (const e of this.hp < this.max / 2 ? [-1, 1] : [pick([-1, 1])]) g.launch('bomb', rand(0.05, 0.25), { x: e * rand(0.72, 0.86) * hw, to: e * rand(0.5, 0.8) * hw, peak: rand(0.55, 0.8) }); } return Math.sin(k * TAU) * 0.12;
  }
  /** Dragon Durian: hit him while he is calm. He warns you, puts his thorns out, and breathes fire. */
  dragon(dt) {
    const { g, f } = this, T = this.t; f.p.x = Math.sin(T * 0.9) * g.view.hw * 0.2; f.p.y = this.home + 0.2 + Math.sin(T * 1.8) * 0.45; this.next -= dt; const n = this.next;
    if (this.spiky) { if (n <= 0) { this.spiky = this.sly = false; this.next = 3.4; g.sound.uncrown(); } } else if (n <= 0) { this.spiky = true; this.next = 2.3; g.sound.boom(); g.shake = 0.5; [0, 0.7, 1.4].slice(0, this.hp < this.max / 2 ? 3 : 2).forEach((d, i) => this.shoot('flame', i % 2 ? -1 : 1, 2.3, d)); } else if (n < 0.9 && !this.sly) { this.sly = true; g.sound.fuse(true); g.after(0.5, () => g.sound.fuse(false)); }
    return this.sly && !this.spiky ? Math.sin(T * 44) * 0.07 : 0;
  }
  /** The Golden Apple darts about. Then two copies join in: only the real one can be hurt, the copies stick their tongue out, and slicing one feeds him. */
  dart(dt) {
    const { g, f } = this, hw = g.view.hw, places = [-0.42, 0, 0.42].map((k) => ({ x: k * hw, y: this.home + (k ? 0.5 : -0.3) })); this.next -= dt; this.move = Math.min(1, this.move + dt / 0.24); const k = 1 - (1 - this.move) ** 3; f.p.x = mix(this.from.x, this.to.x, k); f.p.y = mix(this.from.y, this.to.y, k) + Math.sin(this.t * 3) * 0.12;
    const go = (s) => { this.spot = s; this.from = { x: f.p.x, y: f.p.y }; this.to = places[s]; this.move = 0; g.sound.swoosh(20); };
    if (this.fakes.length) { if (this.next <= 0) { if (++this.count > 7) { this.unmask(); this.next = 0.9; this.count = 0; } else if (this.count < 4) { const a = Math.floor(rand(2)), all = [this, ...this.fakes], [p, q] = [all.find((o) => o.spot === a), all.find((o) => o.spot === a + 1)]; for (const [o, s] of [[p, a + 1], [q, a]]) if (o === this) go(s); else if (o) Object.assign(o, { from: { x: o.f.p.x, y: o.f.p.y }, to: places[s], spot: s, move: 0 }); this.next = 0.42; } else this.next = 0.62; } return 0; }
    if (this.next <= 0) { if (++this.count > 4) { this.count = 0; this.next = 0.7; const free = [0, 1, 2].filter((s) => s !== this.spot).slice(0, 2); for (const s of free) this.fake(s, places[s]); g.fx.flash('255,194,28', 0.3); g.sound.rareHit('golden'); g.fx.banner('WHICH ONE IS REAL?', 0.95, 'white', 1.4); } else { let s; do s = Math.floor(rand(3)); while (s === this.spot); go(s); this.next = 1.05; } } return 0;
  }
  fake(spot, to) {
    const { g, B } = this, o = { spot, from: { x: this.f.p.x, y: this.f.p.y }, to, move: 0, t: rand(9) }; o.face = this.side(bossFace(B.id, 4), B.face[0], B.face[1], -42, 0); o.hat = this.side(bossCrown(), B.hat[0], B.hat[1], -41, 0);
    o.f = g.spawn(B.kind, { x: o.from.x, y: o.from.y, gravity: 0, scale: B.scale, w: new THREE.Vector3(), q: new THREE.Quaternion(), gone: () => { g.fx.drop(o.face); g.fx.drop(o.hat); }, steer: (dt) => { o.t += dt; o.move = Math.min(1, o.move + dt / 0.24); const k = 1 - (1 - o.move) ** 3, x = mix(o.from.x, o.to.x, k), y = mix(o.from.y, o.to.y, k) + Math.sin(o.t * 3) * 0.12; o.f?.p.set(x, y, -46); o.face.position.set(x + B.face[2], y + B.face[3], -42); o.hat.position.set(x + B.hat[2], y + B.hat[3], -41); }, struck: () => this.fooled(o) }); o.f.p.z = -46; this.fakes.push(o);
  }
  unmask() { for (const o of this.fakes) { this.smoke(o.f.p.x, o.f.p.y); this.g.remove(o.f); } this.fakes = []; }
  fooled(o) { if (performance.now() - this.last < 260) return; this.last = performance.now(); const { g } = this, { x, y } = o.f.p; this.fakes = this.fakes.filter((q) => q !== o); g.remove(o.f); this.smoke(x, y); this.hp = Math.min(this.max, this.hp + 2); g.sound.miss(); g.ui.king({ hp: this.hp, max: this.max, name: this.B.name }); g.fx.tag('fake!', 'he feels better', x, y, { size: 3.8, life: 1 }); }
  smoke(x, y) { for (let i = 0; i < 14; i++) this.g.fx.dots.add({ kind: SMOKE, x, y, vx: rand(-3, 3), vy: rand(-3, 3), size: rand(0.6, 1.1), grow: 1, color: pick(['#ffffff', '#ffe894']), life: rand(0.35, 0.6), g: -0.05 }); }

  /** Something flies out of him, straight at the player: it grows as it comes. Slice it in time. */
  shoot(kind, side, secs, wait) {
    const { g, f } = this, hw = g.view.hw, to = { x: side * rand(0.3, 0.62) * hw, y: rand(-1.6, 1.4) }; let t = -wait, ring = null, from = null;
    const s = g.spawn(kind, { x: f.p.x, y: f.p.y, gravity: 0, scale: 0.01, w: new THREE.Vector3(0, 0, side * 3), q: new THREE.Quaternion(), gone: () => { if (ring) g.fx.drop(ring); this.shots = this.shots.filter((o) => o !== s); }, parry: () => { g.add(3, 0); g.save.round.parried = (g.save.round.parried || 0) + 1; g.fx.tag('+' + 3 * g.mult, 'nice block', s.p.x, s.p.y, { size: 3.4, life: 0.8 }); }, steer: (dt) => {
      t += dt; if (t < 0) { s.g.visible = false; s.p.set(0, 20, s.p.z); return; } if (!ring) { from = { x: this.f?.p.x ?? 0, y: (this.f?.p.y ?? 0) - 0.4 }; ring = this.side(target(), 0.01, 0.01, -50, -4); g.sound.toss(); }
      const k = clamp(t / secs), e = k * k * 0.5 + k * 0.5; s.p.x = mix(from.x, to.x, e); s.p.y = mix(from.y, to.y, e) + 3.4 * k * (1 - k); s.scale = 0.45 + 1.5 * k * k; s.g.scale.setScalar(s.scale); const R = mix(5.2, 3.2, k); ring.scale.set(R, R, 1); ring.position.set(to.x, to.y, -50); if (k >= 1) { const { x, y } = s.p; g.remove(s); g.bang(x, y, kind === 'flame' ? '#ff5a1f' : '#3b0d16'); this.hurt(x); }
    } }); this.shots.push(s);
  }
  /** The player got hit. A short moment of peace follows, so one mistake costs one life. */
  hurt(x) { if (this.safe > 0 || this.g.state !== 'play') return; this.safe = GRACE; this.g.fx.flash('245,59,76', 0.6); this.g.missed(); this.g.hurt(1, x); }

  /* ---------- the player's side ---------- */
  hit(dx, dy, off, blade) {
    const t = performance.now(), { g, f, B } = this, was = this.seen.get(blade.palm); if (this.stage !== 'fight' || t - this.last < 150 || (was?.pass === blade.pass && t - was.t < 340)) return; this.last = t; this.seen.set(blade.palm, { t, pass: blade.pass });
    if (this.spiky) { g.fx.slash(f.p.x, f.p.y, dx, dy, 6); g.sound.boom(); if (!this.safe) g.fx.tag('ouch!', 'wait for the thorns', f.p.x, f.p.y, { size: 3.8, life: 1 }); this.hurt(f.p.x); return; }
    const n = this.fakes.length ? 2 : 1; if (this.fakes.length) { this.unmask(); this.count = 0; this.next = 0.9; } this.hp = Math.max(0, this.hp - n); g.add(n, 0); this.ouch = 0.2; f.punch = 1; g.shake = 0.24; g.sound.kingHit(1 - this.hp / this.max); g.ui.king({ hp: this.hp, max: this.max, name: B.name }); const { x, y } = f.p, { R } = B, juice = g.kit.kinds[B.kind].def.juice;
    g.fx.slash(x, y, dx, dy, 9); for (let i = 0; i < 14; i++) g.fx.dots.add({ x: x + dx * rand(-1.6, 1.6), y: y + dy * rand(-1.6, 1.6), vx: dx * rand(-4, 9) + rand(-3, 3), vy: dy * rand(-4, 9) + rand(-1, 5), size: rand(0.16, 0.36), color: juice, life: rand(0.35, 0.7), drag: 1 });
    const o = clamp(off, -R * 0.7, R * 0.7), m = g.fx.sprite(texture(gash(true)), B.inside, -42.6, 0), len = Math.sqrt(R * R - o * o) * rand(0.8, 1.2); m.scale.set(len, 0.3, 1); m.rotation.z = Math.atan2(dy, dx); this.cuts.push({ m, x: -dy * o, y: dx * o }); if (this.cuts.length > 8) g.fx.drop(this.cuts.shift().m);
    if (this.hp <= 0) this.fall();
  }
  fall() {
    const { g, f, B } = this, { x, y } = f.p, q = f.q.clone(), juice = g.kit.kinds[B.kind].def.juice; g.remove(f); for (const s of [...this.shots]) g.remove(s); for (const b of g.fruits.filter((o) => o.kind === 'bomb')) g.puff(b); this.i++; this.wait = PAUSE; g.save.round.bosses++; if (g.lives < 3) { g.lives++; g.ui.lives(3 - g.lives); } // every boss gives a life back
    const won = g.add(B.worth, 0);
    g.slowmo = 0.7; g.shake = 1; g.sound.kingFalls(); g.fx.flash('255,255,255', 0.75); g.fx.shine(x, y, 1.9); g.fx.tag(`+${won}`, 'BOSS DEFEATED!', x * 0.4, 0.5, { size: 5.4, life: 2 }); g.photos.want(112, `${B.name.toUpperCase()} DOWN`, 0.35); g.ui.king('sold'); g.after(1.4, () => { if (!this.f) g.ui.king(null); });
    g.fx.explode(x, y, confetti(), 30); if (B.hat) g.fx.explode(x, y + 2.2, [bossCrown()], 1); for (let i = 0; i < 40; i++) { const a = rand(TAU), s = rand(4, 17); g.fx.dots.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 2, size: rand(0.16, 0.42), color: juice, life: rand(0.4, 0.85), drag: 1.2 }); } for (let i = 0; i < 26; i++) { const a = rand(TAU), s = rand(3, 12); g.fx.dots.add({ kind: STAR, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: rand(0.4, 0.9), color: '#ffd52b', life: rand(0.5, 1), g: 0.4 }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, n = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), [piece, rest] = g.kit.split(B.kind, n, q, 0.45); if (rest) freeGroup(rest.group); if (!piece) continue; piece.group.scale.setScalar(B.scale); g.view.scene.add(piece.group); g.halves.push({ g: piece.group, p: new THREE.Vector3(x, y, -20 + i * 5).add(piece.center.multiplyScalar(B.scale).applyQuaternion(q)), v: new THREE.Vector3(n.x * rand(6, 9), n.y * rand(6, 9) + 3, 0), q: q.clone(), open: new THREE.Vector3(0, 0, 1), turn: rand(-3, 3), spin: new THREE.Vector3(0, 0, rand(-4, 4)) }); }
  }
  /** All four are down: pay for the lives that are left and for being quick, and party. */
  won() {
    const { g } = this, hw = g.view.hw, quick = Math.max(0, Math.round(FAST - g.time)), extra = quick + EASY * g.lives; this.on = false; g.cleared = true; g.score += extra; g.ui.score(g.score); g.finish('ALL BOSSES DOWN!', 'green'); g.fx.tag(`+${extra}`, `${g.lives} lives, ${quick} for speed`, 0, 0, { size: 5, life: 2 });
    const party = (n) => { if (g.state !== 'over') return; g.fx.explode(rand(-0.7, 0.7) * hw, rand(0, 3), confetti(), 14); if (n) g.after(0.4, () => party(n - 1)); }; party(4);
  }
  tidy() { const { fx, ui } = this.g; for (const m of [this.face, this.hat, this.wings, this.thorns, ...this.cuts.map((c) => c.m)]) if (m) fx.drop(m); this.face = this.hat = this.wings = this.thorns = null; this.cuts = []; for (const o of this.fakes) this.g.remove(o.f); this.fakes = []; this.f = null; ui.king(null); }
  clear() { if (this.f) this.g.remove(this.f); for (const s of [...this.shots]) this.g.remove(s); this.shots = []; this.on = false; }
}
