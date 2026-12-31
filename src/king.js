// King Watermelon, the boss of Classic mode. He hangs in the picture until enough slashes finish him, or he gets bored and leaves.
import * as THREE from 'three';
import { freeGroup } from './fruits.js';
import { STAR, pick, rand, texture } from './fx.js';
import { bossCrown } from './crowns.js';
import { TAU, clamp, mix } from './paint.js';
import { confetti, gash, kingFace } from './stickers.js';

const SCALE = 1.7, HOME = -0.35, DROP = 0.8, STAY = 20, FIRST = [38, 46], AGAIN = [44, 56];
export const bounce = (k) => { if (k < 0.45) return (k / 0.45) ** 2; if (k < 0.8) return 1 - 0.16 * (1 - ((k - 0.625) / 0.175) ** 2); return 1 - 0.035 * (1 - ((k - 0.9) / 0.1) ** 2); };

export class King {
  constructor(game) { this.g = game; this.f = null; }
  reset() { this.beaten = 0; this.nextAt = rand(...FIRST); this.g.ui.king(null); }
  get here() { return !!this.f; }
  /** It is his turn: no new fruit until the picture is clear for him. */
  get due() { return !this.f && !!this.g.M.king && this.g.time >= this.nextAt; }
  tick(clear) { if (this.due && clear) this.enter(); }

  enter() {
    const { g } = this, side = (tex, w, h, z, order) => { const m = g.fx.sprite(texture(tex), '#ffffff', z, order); m.scale.set(w, h, 1); return m; };
    this.max = this.hp = 10 + 3 * Math.min(4, this.beaten); this.stage = 'drop'; this.t = 0; this.stay = STAY; this.ouch = 0; this.seen = new Map(); this.last = 0; this.landed = false; this.cuts = [];
    const f = (this.f = g.spawn('king', { x: 0, y: 9, gravity: 0, scale: SCALE, boss: true, w: new THREE.Vector3(), q: new THREE.Quaternion(), steer: (dt, real) => this.move(dt, real), gone: () => this.cleanUp() }));
    f.p.z = -46; this.face = side(kingFace(0), 3.5, 2.73, -42, 0); this.hat = side(bossCrown(), 3.1, 2.67, -41, 0); this.move(0, 0); g.ui.king({ hp: this.hp, max: this.max, name: 'king watermelon' }); g.sound.kingComes(); g.fx.banner('KING WATERMELON!', 1.15, 'yellow', 1.7);
  }
  move(dt, real) {
    const { g, f } = this, T = (this.t += dt), sway = this.stage === 'drop' ? 0 : T - DROP; this.ouch = Math.max(0, this.ouch - real);
    if (this.stage === 'drop') { const k = clamp(T / DROP); f.p.x = 0; f.p.y = mix(9, HOME, bounce(k)); if (!this.landed && k >= 0.45) { this.landed = true; g.shake = 0.7; g.sound.stomp(); } if (k >= 1) this.stage = 'fight'; }
    else { f.p.x = Math.sin(sway * 0.75) * g.view.hw * 0.27; if (this.stage === 'fight') { f.p.y = HOME + Math.sin(sway * 1.7) * 0.22; if ((this.stay -= dt) <= 0) this.leave(); } else { f.p.y += dt * (this.rise += dt * 22); if (f.p.y > 9) { g.remove(f); return; } } }
    const lean = Math.sin(sway * 1.5) * 0.07 + (this.ouch > 0 ? Math.sin(real ? g.now * 60 : 0) * 0.06 : 0); f.q.setFromEuler(new THREE.Euler(0, 0, lean));
    const { x, y } = f.p, mood = this.ouch > 0 ? 3 : this.hp > this.max * 0.66 ? 0 : this.hp > this.max * 0.3 ? 1 : 2; if (this.mood !== mood) { this.mood = mood; this.face.material.map = texture(kingFace(mood)); }
    this.face.position.set(x, y - 0.1, -42); this.face.rotation.z = lean; this.hat.position.set(x - Math.sin(lean) * 2.9 + 0.12, y + 2.98 + this.ouch * 1.6, -41); this.hat.rotation.z = lean - 0.1; for (const c of this.cuts) { c.m.position.x = x + c.x; c.m.position.y = y + c.y; }
  }
  /** One swipe is one hit, however long it stays on him; scrubbing without letting go counts about three times a second. Each hand is counted by itself. */
  hit(dx, dy, off, blade) {
    const t = performance.now(), { g, f } = this; if (this.stage !== 'fight' || t - this.last < 150 || (this.seen.get(blade.palm)?.pass === blade.pass && t - this.seen.get(blade.palm).t < 340)) return; this.last = t; this.seen.set(blade.palm, { t, pass: blade.pass });
    this.hp--; g.add(1, 0); g.fever.charge(0.7); this.ouch = 0.2; f.punch = 1; g.shake = 0.24; g.sound.kingHit(1 - this.hp / this.max); g.ui.king({ hp: this.hp, max: this.max }); const { x, y } = f.p, R = 2.05;
    g.fx.slash(x, y, dx, dy, 9); for (let i = 0; i < 14; i++) g.fx.dots.add({ x: x + dx * rand(-1.6, 1.6), y: y + dy * rand(-1.6, 1.6), vx: dx * rand(-4, 9) + rand(-3, 3), vy: dy * rand(-4, 9) + rand(-1, 5), size: rand(0.16, 0.36), color: '#f53b4c', life: rand(0.35, 0.7), drag: 1 });
    // the cut stays where the finger went
    const o = clamp(off, -R * 0.8, R * 0.8), m = g.fx.sprite(texture(gash()), '#ffffff', -42.6, 0), len = Math.sqrt(R * R - o * o) * rand(0.9, 1.35), slip = rand(-0.5, 0.5); m.scale.set(len, 0.3, 1); m.rotation.z = Math.atan2(dy, dx); this.cuts.push({ m, x: -dy * o + dx * slip, y: dx * o + dy * slip }); if (this.cuts.length > 8) g.fx.drop(this.cuts.shift().m);
    if (this.hp <= 0) this.fall(blade);
  }
  /** Time is up: he hops away. Nothing is lost. */
  leave(quiet = false) { if (!this.f || this.stage === 'leave') return; this.stage = 'leave'; this.rise = -5; const { g } = this; g.ui.king(null); this.nextAt = g.time + rand(...AGAIN); if (!quiet) { g.fx.banner('THE KING GOT AWAY', 0.95, 'white', 1.3); g.sound.uncrown(); } }

  fall() {
    const { g, f } = this, { x, y } = f.p, q = f.q.clone(); g.remove(f); this.beaten++; g.save.round.bosses++; this.nextAt = g.time + rand(...AGAIN); g.kings++; const won = g.add(50 + 25 * Math.min(4, this.beaten - 1), 0); g.fever.charge(12);
    g.slowmo = 0.7; g.shake = 1; g.sound.kingFalls(); g.fx.flash('255,255,255', 0.75); g.fx.shine(x, y, 1.9); g.fx.tag(`+${won}`, 'KING DEFEATED!', x * 0.4, 0.5, { size: 5.4, life: 2 }); g.photos.want(112, 'KING DEFEATED', 0.35); g.ui.king('sold'); g.after(1.6, () => { if (!this.f) g.ui.king(null); });
    g.fx.explode(x, y, confetti(), 30); g.fx.explode(x, y + 2.6, [bossCrown()], 1); for (let i = 0; i < 40; i++) { const a = rand(TAU), s = rand(4, 17); g.fx.dots.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 2, size: rand(0.16, 0.42), color: pick(['#f53b4c', '#ff8590', '#d8213f']), life: rand(0.4, 0.85), drag: 1.2 }); } for (let i = 0; i < 26; i++) { const a = rand(TAU), s = rand(3, 12); g.fx.dots.add({ kind: STAR, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: rand(0.4, 0.9), color: '#ffd52b', life: rand(0.5, 1), g: 0.4 }); }
    // the melon itself breaks into real pieces
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, n = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), [piece, rest] = g.kit.split('king', n, q, 0.45); if (rest) freeGroup(rest.group); if (!piece) continue; piece.group.scale.setScalar(SCALE); g.view.scene.add(piece.group); const c = piece.center.multiplyScalar(SCALE).applyQuaternion(q); g.halves.push({ g: piece.group, p: new THREE.Vector3(x, y, -20 + i * 5).add(c), v: new THREE.Vector3(n.x * rand(6, 9), n.y * rand(6, 9) + 3, 0), q: q.clone(), open: new THREE.Vector3(0, 0, 1), turn: rand(-3, 3), spin: new THREE.Vector3(0, 0, rand(-4, 4)) }); }
  }
  cleanUp() { const { fx } = this.g; fx.drop(this.face); fx.drop(this.hat); for (const c of this.cuts) fx.drop(c.m); this.cuts = []; this.f = null; this.mood = null; this.g.ui.king(null); }
}
