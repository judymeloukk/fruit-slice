// Physics, slicing and flow: menu -> a round -> results. What makes each mode different is in modes.js; the two battles bring their own rules.
import * as THREE from 'three';
import { UPRIGHT } from './view.js';
import { FRUITS, freeGroup } from './fruits.js';
import { DASH, DROP, SMOKE, SPARK, STAR, pick, rand, texture } from './fx.js';
import { TAU, clamp, mix, smooth } from './paint.js';
import { POWERS, TIMED, badge, halo, powerSticker } from './theme.js';
import { RECORD, TIERS, tierOf, toNext } from './crowns.js';
import { RARE, RareDeck } from './rare.js';
import { glow, priceTag } from './stickers.js';
import { Fever } from './fever.js';
import { boil } from './flat.js';
import { King } from './king.js';
import { Battle } from './battle.js';
import { BossRush } from './bosses.js';
import { Dare, reward } from './challenges.js';
import { Duo } from './duo.js';
import { MODES } from './modes.js';

const G = 9.6, FLOOR = -5, Z = new THREE.Vector3(0, 0, 1);
const START = 8, KEEP = 4.2; // finger speed (screen heights x10 per second) that turns the blade on / keeps it on
const noPowers = () => ({ freeze: 0, frenzy: 0, double: 0, rainbow: 0 }); // frenzy = the Fruit Rain power-up; the Fruit Frenzy meter lives in fever.js
const NONE = {}; // the settings between rounds, and during the battles
export const best = (m) => +(localStorage.getItem('fs.best.' + m) || 0);

export class Game {
  constructor(view, kit, fx, sound, ui, photos, save) {
    Object.assign(this, { view, kit, fx, sound, ui, photos, save }); this.powers = noPowers(); this.head = null; this.worn = 0; this.wornT = 0; this.streak = 0; this.grand = false; this.blades = []; this.passes = 0; this.chains = []; this.fruits = []; this.halves = []; this.rings = []; this.timers = [];
    this.state = 'idle'; this.mode = null; this.score = 0; this.time = 0; this.speed = 1; this.zoom = { k: 0, x: 0, y: 0 }; this.shake = 0; this.depth = 0; this.paused = false; this.slowmo = 0; this.rares = new RareDeck(); this.fever = new Fever(this); this.king = new King(this); this.boss = new BossRush(this); this.dare = null; this.stageNo = 1; this.battle = new Battle(this); this.duo = new Duo(this); fx.face = () => (this.seesHead ? this.head.x : 0); fx.busy = () => Object.values(this.powers).some((s) => s > 0);
  }

  /* ---------- input ---------- */
  /** tips: where the cutting finger of each hand is in the world, which finger it is and whose. */
  hands(tips, t) {
    if (this.mode === 'duo') tips = this.duo.own(tips);
    for (const p of tips) { const id = `${p.hand}:${p.finger}`; let b = this.blades.find((q) => q.id === id); if (!b) this.blades.push((b = this.blade(id, p.hand, p.finger))); this.move(b, p.x, p.y, t); }
    this.blades = this.blades.filter((b) => b.mouse || t - b.t < 320);
  }
  /** Each hand cuts with one finger. When it changes to another finger that is a new blade of the same hand, and not a slash. */
  blade(id, hand, finger) { const palm = this.blades.find((b) => b.hand === hand)?.palm || { pass: 0 }; const g = this; return { id, hand, finger, palm, get zone() { return g.mode === 'duo' ? g.duo.zoneOf(hand) : 0; }, get color() { return g.mode === 'duo' ? g.duo.colorOf(hand) : null; }, get wild() { return g.mode === 'duo' ? () => g.duo.wild(hand) : null; }, pts: [], tip: null, t: 0, v: 0, on: false, get pass() { return palm.pass; } }; }
  swipe(b) { b.palm.pass = ++this.passes; }
  mouse(x, y, down) {
    let b = this.blades.find((q) => q.mouse); if (!b) { b = this.blade('mouse', 'mouse', 8); b.mouse = true; this.blades.push(b); }
    if (!down) { b.tip = null; b.on = false; return; } this.move(b, x, y, performance.now());
  }
  move(b, x, y, t) {
    const now = performance.now(), prev = b.tip; const dt = (t - b.t) / 1000; b.t = t;
    if (!prev || dt > 0.3 || dt <= 0) { b.tip = { x, y, at: now }; b.pts = []; b.on = false; b.v = 0; return; }
    // steady when still, no lag when fast
    if (!b.mouse) { const raw = Math.hypot(x - prev.x, y - prev.y) / dt, a = 1 - Math.exp(-TAU * (2.2 + raw * 2.4) * dt); x = mix(prev.x, x, a); y = mix(prev.y, y, a); }
    const dx = x - prev.x, dy = y - prev.y, d = Math.hypot(dx, dy); b.v = d / dt; const was = b.on; b.on = b.mouse ? b.v > 3 : b.v > (was ? KEEP : START);
    b.tip = { x, y, at: now }; if (b.on && !was) { b.pts = [{ x: prev.x, y: prev.y, at: now - 16, c: 0.6 }]; this.swipe(b); }
    if (b.on && was && d > 0.05 && dx * b.dx + dy * b.dy < -0.2 * d) this.swipe(b); // turning back starts a new swipe
    if (d > 0.05) { b.dx = dx / d; b.dy = dy / d; }
    if (b.on) { b.pts.push({ x, y, at: now, c: 1 }); if (b.pts.length > 24) b.pts.shift(); if (b.v > 14) this.sound.swoosh(b.v); if (d > 1e-3) this.cutAlong(prev, b.tip, dx / d, dy / d, b); }
  }
  cutAlong(p, q, dx, dy, blade) {
    if (this.paused || this.frozen || (this.state !== 'play' && this.ui.card?.())) return; // a level-up card is in front: the slash puts it away and goes no further
    for (const f of [...this.fruits]) {
      if (f.dead || f.wait > 0 || f.armed > this.now || (f.zone && blade.zone && f.zone !== blade.zone)) continue; const def = this.kit.kinds[f.kind].def, r = f.reach || (def.hitR ? def.hitR * def.r : def.r * 0.88) * f.scale + 0.05;
      const spots = def.hits ? def.hits.map((h) => new THREE.Vector3(...h).multiplyScalar(def.r * f.scale).applyQuaternion(f.q).add(f.p)) : [f.p]; let off = null;
      for (const s of spots) { const t = clamp(((s.x - p.x) * (q.x - p.x) + (s.y - p.y) * (q.y - p.y)) / ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 || 1)); if (Math.hypot(p.x + (q.x - p.x) * t - s.x, p.y + (q.y - p.y) * t - s.y) < r) { off = (p.x - f.p.x) * -dy + (p.y - f.p.y) * dx; break; } }
      if (off === null) continue;
      if (f.struck) { f.struck(dx, dy, off, blade); continue; }
      if (f.boss) { this.king.hit(dx, dy, off, blade); continue; }
      if (f.kind === 'bomb') { this.bombHit(f, blade); return; } if (f.kind === 'pomegranate') { this.pomHit(f, dx, dy, blade); continue; }
      this.slice(f, dx, dy, off, blade);
    }
  }

  /* ---------- crown ---------- */
  /** Where a crown sits: x, y in the world, a = lean, s = world units per centimetre of real head. */
  face(h, slot = 0) { if (!h) return; if (this.mode === 'duo') this.duo.heads[slot] = this.settle(this.duo.heads[slot], h); else if (!slot) this.head = this.settle(this.head, h); }
  settle(o, h) {
    const now = performance.now(); if (!o || now - o.at > 700 || Math.hypot(h.x - o.x, h.y - o.y) > 4) return { ...h, at: now }; const k = 0.55; return { x: mix(o.x, h.x, k), y: mix(o.y, h.y, k), a: mix(o.a, h.a, k * 0.7), s: mix(o.s, h.s, k * 0.5), at: now };
  }
  /** Is a crown on, or close enough that we should already know where the head is? */
  get needsHead() { if (this.state === 'battle') return this.battle.won; if (this.mode === 'duo') return ['play', 'intro', 'over', 'duo'].includes(this.state); return this.state === 'play' && (this.level > 0 || this.streak >= TIERS[0].at - 5 || (this.old > 0 && this.score > this.old * 0.75)); }
  get level() { return this.grand ? RECORD : tierOf(this.streak); }
  hit() { this.streak++; this.longest = Math.max(this.longest, this.streak); this.crowned(); }
  crowned() {
    const l = this.level, tier = tierOf(this.streak), T = TIERS[tier - 1], up = tier > this.tier; this.tier = tier; this.topTier = Math.max(this.topTier, tier); this.ui.streak(toNext(this.streak), l);
    if (l > this.worn) { this.worn = l; this.wornT = 0; this.sound.crown(l); if (l === RECORD) { this.photos.want(120, 'RECORD CROWN', 0.75); this.fx.banner('NEW BEST!', 1.15, 'yellow'); } else { this.photos.want(T.worth, `${T.at} IN A ROW`, 0.75); this.fx.banner(T.shout, 0.95, 'yellow'); } }
    else if (up) { this.sound.crown(tier); this.fx.banner(`${T.at} IN A ROW!`, 0.9); } // the record crown stays on, but the streak still counts
  }
  /** A fruit got away: the streak is over. Only the record crown stays on. */
  missed() { this.streak = 0; this.tier = 0; if (this.worn !== RECORD) this.uncrown(); this.ui.streak(0, this.level); }
  uncrown() { if (this.worn && this.seesHead) this.fx.dropCrown(this.head, this.worn); if (this.worn) this.sound.uncrown(); this.worn = 0; this.save.round.crownSecs = 0; }
  get seesHead() { return !!this.head && performance.now() - this.head.at < 900; }

  /** Is this a round against somebody else? */
  get duel() { return this.mode === 'battle' || this.mode === 'duo'; }
  get match() { return this.mode === 'duo' ? this.duo : this.battle; }
  /** The settings of the mode being played. */
  get M() { return MODES[this.mode] || NONE; }
  get mult() { return (this.powers.double > 0 ? 2 : 1) * (this.powers.rainbow > 0 ? 3 : 1); }
  /** Every point goes through here. Returns what it was really worth. `pace` is what it counts toward the next pomegranate, so big bonuses don't bring it early. */
  add(n, pace = n) { const p = n * this.mult; this.score += p; this.pace += pace * (this.powers.double > 0 ? 2 : 1); this.ui.score(this.score); if (!this.grand && this.old > 0 && this.score > this.old) { this.grand = true; this.crowned(); } return p; }

  /* ---------- power-ups ---------- */
  power(kind) {
    const P = TIMED[kind], rainbow = kind === 'rainbow'; this.powers[kind] = P.secs; if (!rainbow) { this.powerIn = P.secs + rand(9, 15); this.sound.power(kind); } this.shake = 0.3; this.fx.flash({ freeze: '138,223,255', frenzy: '255,90,73', double: '185,138,245', rainbow: '255,255,255' }[kind], 0.4);
    this.fx.banner(P.name + '!', 1.1, 'white', 1.1); if (!rainbow) this.photos.want(25, P.photo, 0.3); this.ui.power(kind, P); this.ui.mult(this.mult);
    if (kind === 'frenzy' && !this.duel) { this.rainIn = 0.25; for (const b of this.fruits.filter((f) => f.kind === 'bomb')) this.puff(b); }
  }
  /** A bomb goes up in harmless smoke. */
  puff(b) { for (let i = 0; i < 12; i++) this.fx.dots.add({ kind: SMOKE, x: b.p.x, y: b.p.y, vx: rand(-2, 2), vy: rand(-2, 2), size: rand(0.5, 1), grow: 1, color: pick(['#ffffff', '#d9d3dc']), life: rand(0.35, 0.65), g: -0.05 }); this.remove(b); }
  powersTick(real) {
    const P = this.powers, wild = this.fever.on; // during a frenzy, freeze and rain wait so none of their time is lost
    for (const k in P) if (P[k] > 0 && !(wild && (k === 'freeze' || k === 'frenzy'))) { P[k] = Math.max(0, P[k] - real); this.ui.powerLeft(k, P[k] / TIMED[k].secs); if (!P[k]) this.ui.mult(this.mult); }
    if (this.duel || !this.M.powers) return; // in a battle the match plan throws everything
    if (P.frenzy > 0 && !wild && (this.rainIn -= real) <= 0) { this.rainIn = 0.17; const s = pick([-1, 1]), hw = this.view.hw; this.spawn(pick(FRUITS), { x: s * (hw + 1.2), y: rand(-3.6, -1), vx: -s * rand(0.35, 0.85) * hw, vy: rand(6.4, 9.4), live: true, free: true }); this.sound.toss(); }
    if (wild || this.king.here || this.king.due) return;
    if ((this.powerIn -= real) <= 0 && !Object.keys(POWERS).some((k) => P[k] > 0)) { this.powerIn = rand(12, 17); const k = pick(Object.keys(POWERS).filter((q) => q !== this.lastPower)); this.lastPower = k; this.launch(k); }
  }

  /* ---------- objects ---------- */
  spawn(kind, o) {
    const g = this.kit.mesh(kind, o.rare); this.depth = (this.depth + 1) % 12; const f = { kind, g, p: new THREE.Vector3(o.x, o.y, -30 + this.depth * 4), v: new THREE.Vector3(o.vx || 0, o.vy || 0, 0), q: new THREE.Quaternion().setFromAxisAngle(Z, rand(-0.5, 0.5)), w: new THREE.Vector3(0, 0, rand(-1.9, 1.9)), scale: 1, wait: 0, gravity: 1, ...o };
    if (o.q) f.q = o.q; if (o.w) f.w = o.w; if (this.kit.kinds[kind].def.power) { f.halo = this.fx.sprite(texture(halo(kind)), '#ffffff', -55, -2); f.icon = this.fx.sprite(texture(powerSticker(kind)), '#ffffff', 40, 25); f.badge = [3.6, 1, 1, 0.95]; }
    if (f.rare) { const r = this.kit.kinds[kind].def.r; f.halo = this.fx.sprite(texture(glow(f.rare)), '#ffffff', -55, -2); f.icon = this.fx.sprite(texture(priceTag(f.rare, RARE[f.rare].tag)), '#ffffff', 40, 25); f.badge = [r * 2.05 + 1.5, 1.5, 0.83, r * 0.55 + 0.45]; } g.scale.setScalar(f.scale); this.view.scene.add(g); this.fruits.push(f); this.place(f); return f;
  }
  place(f) { f.g.position.copy(f.p); f.g.quaternion.copy(f.q); f.g.visible = f.wait <= 0;
    if (f.halo) { f.halo.visible = f.icon.visible = f.g.visible; const [size, iw, ih, at] = f.badge, t = this.now || 0, s = size + 0.1 * Math.sin(t * 9); f.halo.position.x = f.p.x; f.halo.position.y = f.p.y; f.halo.scale.set(s, s, 1); f.icon.position.x = f.p.x + at; f.icon.position.y = f.p.y - at; f.icon.scale.set(iw, ih, 1); } }
  remove(f) { if (f.dead) return; f.dead = true; f.gone?.(); this.view.scene.remove(f.g); if (f.halo) { this.fx.drop(f.halo); this.fx.drop(f.icon); } this.fruits = this.fruits.filter((q) => q !== f); }
  /** An ordinary fruit for a wave. Now and then it is a rare one; those cost nothing when missed and fly at the normal speed. */
  fruit(wait, kind = pick(FRUITS), o = {}) { const rare = this.rares.draw(); this.launch(kind, rare ? Math.max(0.02, wait) : wait, { rare, rate: rare ? 1 : this.fever.speed * (this.M.rate?.(this) ?? 1), ...o }); return rare; }
  /** `rate` flies the same path, only faster. */
  launch(kind, wait = 0, { x: at, to: aim, rate = 1, peak: high = rand(0.6, 0.9), ...o } = {}) {
    const hw = this.view.hw, r = this.kit.kinds[kind].def.r, x = at ?? rand(-0.72, 0.72) * hw, y = FLOOR - r - 0.3, peak = FLOOR + 10 * high, vy = Math.sqrt(2 * G * (peak - y)), T = (2 * vy) / G, to = aim ?? clamp(-x * rand(0, 0.7) + rand(-0.3, 0.3) * hw, -0.8 * hw, 0.8 * hw);
    return this.spawn(kind, { x, y, vx: ((to - x) / T) * 0.8 * rate, vy: vy * rate, gravity: rate * rate, wait, live: true, ...o });
  }
  slice(f, dx, dy, off, blade) {
    const def = this.kit.kinds[f.kind].def, n = new THREE.Vector3(-dy, dx, 0), x = f.p.x, y = f.p.y, r = def.r * f.scale;
    this.kit.split(f.kind, n, f.q, clamp(off, -0.28 * r, 0.28 * r) / f.scale, f.rare).forEach((h, i) => {
      if (!h) return; const s = i ? -1 : 1, open = new THREE.Vector3(0, 0, (dx < 0 ? -1 : 1) * s); h.group.scale.setScalar(f.scale); this.view.scene.add(h.group);
      this.halves.push({ g: h.group, p: f.p.clone().add(h.center.multiplyScalar(f.scale).applyQuaternion(f.q)).setZ(f.p.z + s), v: f.v.clone().multiplyScalar(0.55).add(n.clone().multiplyScalar(s * rand(1.9, 2.7))).add(new THREE.Vector3(dx * 0.7, dy * 0.7 + 0.9, 0)), q: f.q.clone(), open, turn: rand(1.4, 3.2), spin: new THREE.Vector3(0, 0, rand(-1.4, 1.4)) });
    });
    this.remove(f); this.fx.splash(x, y, r, def.juice, dx, dy); this.fx.slash(x, y, dx, dy, 5 + r * 2.4); this.sound.slice(r, f.kind === 'coconut' || f.kind === 'pineapple');
    if (f.pick) { this.shake = 0.12; f.pick(blade); return; } if (this.state !== 'play') return; if (this.duel) { this.match.cut(f, blade); return; } if (f.parry) { f.parry(); this.shake = 0.2; return; }
    if (this.dare?.cut(f, this) === 'wrong') { this.wrong(f); return; } const R = this.save.round; R.cuts++; R.kinds[f.kind] = (R.kinds[f.kind] || 0) + 1;
    const rare = RARE[f.rare], won = this.add(rare ? rare.points : 1, 1); this.cuts = (this.cuts || 0) + 1; this.hit(); this.fever.slice(x, y); if (rare) this.foundRare(f.rare, x, y, won); if (def.power) this.power(def.power); else if (this.cuts > 3 && !this.photos.list.length) this.photos.want(1, 'NICE SLICE'); const crit = !rare && this.M.crits && this.cuts > 6 && Math.random() < 0.065;
    if (crit) { this.crits++; this.fever.charge(2); this.fx.critical(x, y, dx, dy, this.add(10)); this.sound.critical(); this.shake = 0.35; }
    // one swipe = one combo. Two hands cutting at the very same moment build one together; otherwise each hand has its own
    const hand = blade.palm, c = this.chains.find((c) => this.now - c.t < (this.M.window || 0.38) && c.passes.has(blade.pass)) || this.chains.find((c) => this.now - c.t < 0.05);
    if (c) { c.passes.add(blade.pass); c.n++; c.t = this.now; c.x = mix(c.x, x, 0.5); c.y = mix(c.y, y, 0.5); } else { this.closeChains((c) => c.hand === hand); this.chains.push({ n: 1, t: this.now, x, y, passes: new Set([blade.pass]), hand }); }
  }
  foundRare(kind, x, y, won) {
    const R = RARE[kind]; this.found[kind]++; if (!this.duel) this.save.round.rares[kind]++; this.sound.rareHit(kind); this.fever.charge(3); this.photos.want(R.worth, R.photo, 0.2); this.shake = kind === 'diamond' ? 0.5 : 0.25;
    for (let i = 0; i < 22; i++) { const a = rand(TAU), s = rand(2, 11); this.fx.dots.add({ kind: STAR, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: rand(0.3, 0.8), color: pick(R.spark), life: rand(0.35, 0.8), g: 0.4 }); }
    if (kind === 'rainbow') this.power('rainbow'); else { this.fx.flash(kind === 'golden' ? '255,194,28' : '138,223,255', 0.35); this.fx.tag(`+${won}`, R.name, x, y, { size: kind === 'diamond' ? 4.6 : 3.7, life: kind === 'diamond' ? 1.5 : 1 }); }
  }
  closeChains(which = () => true) { const done = this.chains.filter(which); this.chains = this.chains.filter((c) => !done.includes(c)); for (const c of done) this.closeChain(c); }
  closeChain(c) { if (c.n < 3) return; const p = this.add(c.n * (this.M.combo || 1)); this.save.round.combo = Math.max(this.save.round.combo, c.n); this.dare?.combo(c.n, this); this.fever.charge(c.n); this.topCombo = Math.max(this.topCombo, c.n); this.sound.combo(c.n); this.fx.tag(`${c.n} combo!`, `+${p}`, c.x, c.y + 0.3, { life: 1.35, size: Math.min(4.8, 3.6 + c.n * 0.14) }); this.photos.want(c.n * 10, `${c.n}× COMBO`, 0.2); }

  /* ---------- pomegranate: many hits in slow motion ---------- */
  pomHit(f, dx, dy, blade) {
    const t = performance.now(), last = (f.cut ||= new Map()), was = last.get(blade.palm); if (was && t - was.t < 75 && was.pass === blade.pass) return; last.set(blade.palm, { t, pass: blade.pass });
    if (!this.pom) { this.pom = { f, t: 0, hits: 0, word: null }; f.v.multiplyScalar(0.05); this.sound.gong(150, 0.2); for (const o of this.fruits) if (o !== f) o.ghost = true; }
    const P = this.pom; P.hits++; P.won = (P.won || 0) + this.add(1); this.sound.pomHit(P.hits); this.shake = Math.min(0.4, 0.14 + P.hits * 0.012);
    f.w.set(0, 0, rand(-3, 3)); f.punch = 1; f.v.x = clamp(f.v.x + dx * 0.25, -0.5, 0.5); f.v.y = clamp(f.v.y + dy * 0.2, -0.3, 0.4);
    this.fx.slash(f.p.x, f.p.y, dx, dy, 8); this.fx.ray(f.p.x, f.p.y, '255,255,255', 0.5); if (P.hits % 2) this.fx.stain(f.p.x + rand(-2, 2), f.p.y + rand(-2, 2), rand(2, 3.4), '#e4103a', 0, { life: 0.35 });
    for (let i = 0; i < 9; i++) this.fx.dots.add({ x: f.p.x + dx * rand(-1, 1), y: f.p.y + dy * rand(-1, 1), vx: dx * rand(-6, 9) + rand(-3, 3), vy: dy * rand(-6, 9) + rand(-2, 5), size: rand(0.14, 0.34), color: '#e4103a', life: rand(0.4, 0.9), drag: 0.8 });
    if (P.word) P.word.life = 0; P.word = this.fx.pop([[`${P.hits} hit${P.hits > 1 ? 's' : ''}`, 1, P.hits < 12 ? 'white' : 'yellow']], f.p.x, Math.min(f.p.y - 2.3, -1.7), { life: 2, from: 1.25 });
  }
  pomEnd() {
    const { f, hits, word, won } = this.pom, { x, y } = f.p; this.pom = null; if (word) word.life = 0; this.remove(f); this.sound.burst(); this.fx.flash('255,255,255', 0.7); this.shake = 0.7;
    this.fx.tag(`+${won}`, `${hits} HITS`, x, y + 0.4, { life: 1.7, size: 5 }); this.photos.want(20 + hits * 2, `${hits} HITS`, 0.25); for (let i = 0; i < 12; i++) this.fx.ray(x, y, '255,255,255', 0.6);
    this.fx.stain(x, y, 8, '#e4103a', 0, { life: 0.5 }); for (let i = 0; i < 6; i++) { const a = rand(TAU), d = rand(2.4, 5); this.fx.stain(x + Math.cos(a) * d, y + Math.sin(a) * d, rand(2.2, 3.8), '#e4103a', a, { life: rand(0.3, 0.55) }); }
    for (let i = 0; i < 80; i++) { const a = rand(TAU), s = rand(3, 19); this.fx.dots.add({ kind: i % 4 ? DROP : DASH, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 2, size: rand(0.16, 0.44), color: pick(['#e4103a', '#b8042a', '#ff4a63']), life: rand(0.5, 1.2), drag: 1.1 }); }
    // break it into real pieces by cutting it again and again
    const kick = (g, c, q) => this.halves.push({ g, p: f.p.clone().add(c), v: new THREE.Vector3(c.x * 7 + rand(-2, 2), c.y * 7 + rand(1, 5), 0), q, open: Z, turn: rand(-5, 5), spin: new THREE.Vector3(0, 0, rand(-4, 4)) });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI + 0.3, n = new THREE.Vector3(Math.cos(a), Math.sin(a), 0); this.kit.split('pomegranate', n, f.q, i % 2 ? 0.75 : -0.75).forEach((h, k) => { if (!h) return; const small = (k === 0) === !!(i % 2); if (!small) { freeGroup(h.group); return; } this.view.scene.add(h.group); kick(h.group, h.center.applyQuaternion(f.q), f.q.clone()); }); this.kit.split('pomegranate', n, f.q, i % 2 ? -0.75 : 0.75).forEach((h, k) => { if (!h) return; const small = (k === 1) === !!(i % 2); if (!small) { freeGroup(h.group); return; } this.view.scene.add(h.group); kick(h.group, h.center.applyQuaternion(f.q), f.q.clone()); }); }
    for (const o of this.fruits) o.ghost = false; this.waveIn = 1.4;
  }

  /* ---------- bomb ---------- */
  bombHit(f, blade) {
    if (this.state !== 'play') return; if (this.duel) { this.match.bomb(f, blade); return; } this.save.round.hits++; this.dare?.bomb(); const cost = this.M.bomb?.(this) ?? Infinity;
    if (cost < this.lives) { const { x, y } = f.p; this.remove(f); this.sound.fuse(false); this.bang(x, y); this.fx.tag(cost > 1 ? `-${cost}`.replace('-', '−') : '−1', cost > 1 ? 'lives' : 'life', x, y, { size: 4.2, life: 1.1 }); this.missed(); this.hurt(cost, x); return; }
    this.lives = 0; if (this.M.lives) this.ui.lives(3); this.closeChains(); this.uncrown(); this.state = 'bomb'; this.frozen = true; this.sound.fuse(false); this.sound.rumble(); this.ui.playing(false);
    for (let i = 0; i < 11; i++) this.after(0.12 + i * 0.1, () => { this.fx.ray(f.p.x, f.p.y); this.shake = 0.12 + i * 0.05; });
    this.after(1.3, () => { this.sound.boom(); this.fx.clear(); this.white = 1; for (const o of [...this.fruits]) this.remove(o); this.clearHalves(); });
    this.after(2.1, () => { this.frozen = false; this.fadeWhite = true; this.finish('GAME OVER', 'red'); });
  }

  /** A bomb that does not end the round: one loud puff. */
  bang(x, y, color = '#23232b', all = true) { // all = the whole picture jumps
    this.sound.boom(); this.shake = all ? 1 : 0.3; if (all) { this.fx.flash('255,255,255', 0.85); for (let i = 0; i < 9; i++) this.fx.ray(x, y, '255,255,255', 0.4); }
    for (let i = 0; i < 26; i++) { const a = rand(TAU), s = rand(2, 12); this.fx.dots.add({ kind: i % 3 ? SMOKE : DASH, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: rand(0.4, 1), grow: 0.6, color: pick(['#ffffff', color, '#ff5a49']), life: rand(0.4, 0.9), g: 0.2, drag: 2 }); }
  }
  /** Lose lives. The last one ends the round. */
  hurt(n, x) { this.lives = Math.max(0, this.lives - n); this.fx.miss(x); this.sound.miss(); this.shake = Math.max(this.shake, 0.22); this.ui.lives(3 - this.lives); if (this.lives <= 0) this.finish('GAME OVER', 'red'); }
  /** A challenge asked to leave this fruit alone. */
  wrong(f) { this.fx.tag('oops!', 'not that one', f.p.x, f.p.y, { size: 3.6, life: 0.9 }); this.missed(); this.hurt(1, f.p.x); }

  /* ---------- flow ---------- */
  after(s, fn) { this.timers.push({ s, fn }); }
  clearHalves() { for (const h of this.halves) { this.view.scene.remove(h.g); freeGroup(h.g); } this.halves = []; }
  reset() { this.powers = noPowers(); this.ui.powersOff(); this.worn = 0; this.streak = 0; this.grand = false; this.tier = 0; this.slowmo = 0; this.fx.wear = null; this.timers = []; for (const f of [...this.fruits]) this.remove(f); for (const r of this.rings) this.fx.drop(r.m); this.rings = []; this.pom = null; this.chains = []; this.frozen = false; this.white = 0; this.fadeWhite = false; this.sound.fuse(false); this.fever.reset(); this.king.reset(); this.boss.reset(); this.fx.wears = []; this.ui.goal(''); this.ui.mult(1); }
  /** A choice: slicing anywhere across its sticker picks it. `hold` = seconds before it can be picked. `at(hw)` = where it sits for this window width. */
  ring(label, kind, at, y, size, act, hold = 0.5, foot, stay = false, { reach = 2.25, zone = 0, px } = {}) {
    const x = at(this.view.hw);
    const scale = (size * 1.28) / this.kit.kinds[kind].def.r; // the fruit always fits inside its loop
    const f = this.spawn(kind, { x, y, gravity: 0, scale, q: new THREE.Quaternion(), w: new THREE.Vector3(), wait: 0.25, reach: reach * size, zone, armed: (this.now || 0) + hold, float: { x, y, s: rand(TAU) } }), m = this.fx.sprite(texture(badge(label, foot, px)), '#ffffff', -55, -1); m.position.x = x; m.position.y = y; const R = { m, f, at, t: 0, x, y, size: 7.4 * size, gone: 0, d: 4 * size, label }; this.rings.push(R);
    f.pick = (blade) => { this.sound.go(); R.gone = 0.001; R.button?.remove(); if (stay) { this.after(0.35, () => act(blade)); return; } for (const o of [...this.fruits]) if (o !== f) { o.float = null; o.gravity = 1; o.pick = null; o.wait = 0; o.scrap = true; o.reach = 0; } for (const q of this.rings) if (q !== R) q.gone = 0.001; this.state = 'leaving'; this.after(0.75, act); };
  }
  get endY() { return this.view.hw < UPRIGHT ? -1.85 : -2.45; }
  /** Pick a choice without the finger (the clickable buttons on the results). Same cut, same result. */
  choose(i) { const R = this.rings[i]; if (['menu', 'results', 'battle', 'duo'].includes(this.state) && R && !R.f.dead) this.slice(R.f, 0.9, 0.43, 0, { pass: -1 }); }
  /** The window changed size: put the choices back in place. */
  layout() {
    const shape = this.view.hw < UPRIGHT; if (shape !== this.upright && this.state === 'battle' && this.battle.view === 'door') { this.upright = shape; this.battle.open(); return; } if (shape !== this.upright && ['menu', 'results'].includes(this.state)) { this.upright = shape; if (this.state === 'menu') { this.menu(); return; } for (const R of this.rings) R.y = R.m.position.y = R.f.float.y = this.endY; } this.upright = shape;
    for (const R of this.rings) { R.x = R.m.position.x = R.at(this.view.hw); if (R.f.float) R.f.float.x = R.x; }
  }
  menu() {
    this.upright = this.view.hw < UPRIGHT; this.reset(); this.state = 'menu'; this.mode = null; this.dare = null; this.save.round = this.save.idle; this.ui.screen('menu');
    const { upright } = this, size = upright ? clamp(this.view.hw * 0.12, 0.24, 0.5) : clamp(this.view.hw / 17.6, 0.3, 0.5), row = (n, i) => (hw) => (i - (n - 1) / 2) * (upright ? hw * 0.64 : Math.min(3.5, (hw * 2 - 0.6) / 5));
    // a small reach, so a short slash takes the fruit under it and not its neighbour
    const put = (list, y) => list.forEach(([label, kind, act], i) => this.ring(label, kind, row(list.length, i), y, size, act, 0.6, '', false, { reach: 1.75, px: 400 }));
    const all = [...['classic', 'zen', 'time', 'survival', 'rush'].map((m) => [MODES[m].name, MODES[m].fruit, () => this.begin(m)]), ['Boss Rush', 'cub', () => this.begin('boss')], ['Challenges', 'plum', () => this.ui.page('challenges')], ['2 Players', 'greenApple', () => this.duo.open()], ['Online Battle', 'pineapple', () => this.battle.open()]];
    if (upright) [1.75, -0.45, -2.65].forEach((y, i) => put(all.slice(i * 3, i * 3 + 3), y)); else { put(all.slice(0, 5), 1.15); put(all.slice(5), -1.75); } // a phone held upright has room for three in a row
    this.ui.buttons();
  }
  /** `dare` is the challenge to play, for the challenge mode only. */
  begin(mode, dare = null) {
    this.reset(); this.state = 'intro'; this.mode = mode; const { M } = this; this.dare = dare && new Dare(dare); this.save.begin(mode); this.cleared = false; this.stageNo = 1; this.limit = dare ? dare.secs : M.secs || 0; this.hearts = dare ? dare.lives : M.lives || 0;
    this.score = 0; this.old = M.best ? best(mode) : 0; this.cuts = 0; this.topCombo = 0; this.longest = 0; this.crits = 0; this.kings = 0; this.topTier = 0; this.found = { golden: 0, rainbow: 0, diamond: 0 }; this.pace = 0; this.rares.newRound(); this.powerIn = rand(8, 12); this.photos.reset(); this.ui.streak(0, 0); this.time = 0; this.lives = this.hearts || 3; this.left = this.limit; this.waveIn = 0; this.nextPom = 38 + rand(18); this.lastSec = this.limit; this.checkIn = 0.5;
    this.ui.screen('game'); this.ui.start(mode, this.old, { lives: this.hearts, clock: this.limit || (M.up ? 0 : null), heat: !!M.fever }); this.ui.playing(true); if (mode === 'survival') this.ui.goal('level 1'); if (this.dare) this.ui.goal(this.dare.goal(this));
    this.fx.pop(this.dare ? [[dare.text, 0.85]] : [[M.ready, 1.5]], 0, -2.7, { life: this.dare ? 2.3 : 1.15 });
    this.after(this.dare ? 2.4 : 1.25, () => { this.fx.pop([['go!!', 2, 'yellow']], 0, -2.7, { life: 0.8 }); this.sound.go(); this.state = 'play'; if (M.frenzy) this.fever.start(M.secs + 1); if (M.boss) this.boss.begin(); });
  }
  finish(text, style) {
    if (this.pom) { if (this.pom.word) this.pom.word.life = 0; this.remove(this.pom.f); this.pom = null; }
    this.closeChains(); this.king.leave(true); this.boss.clear(); this.fever.reset(); this.powers = noPowers(); this.ui.powersOff(); this.ui.mult(1); this.state = 'over'; this.ui.playing(false); this.sound.fuse(false); this.sound.gong(style === 'red' ? 82 : 131); for (const f of this.fruits) f.live = false; this.fx.pop([[text, 1.9]], 0, -2.6, { life: 2 });
    this.after(2.2, () => { const { M } = this, old = M.best ? best(this.mode) : 0, top = !!M.best && this.score > old; if (top) localStorage.setItem('fs.best.' + this.mode, this.score); this.results(top, Math.max(old, this.score)); });
  }
  results(top, high) {
    const { mode, dare, save, M } = this, r = Object.assign(save.round, { score: this.score, secs: this.time, longest: this.longest, tier: this.topTier, crits: this.crits }); if (dare || M.frenzy || M.boss) r.missed++; // a perfect round is one where fruit can be missed
    const won = dare?.state === 'won', pay = won ? reward(save.data, dare.c) : 0, info = { cut: this.cuts, combo: this.topCombo, longest: this.longest, grand: this.grand, crits: this.crits, tier: this.topTier, kings: this.kings, bosses: r.bosses, kinds: { ...r.kinds }, rares: this.found, photos: this.photos.list, time: this.time, stage: this.stageNo, cleared: this.cleared, dare: dare && { ...dare.c, won, why: dare.why, pay } }, gain = save.finish(pay);
    this.upright = this.view.hw < UPRIGHT; this.reset(); this.state = 'results'; this.ui.screen('results'); const { upright } = this, size = upright ? clamp(this.view.hw * 0.17, 0.3, 0.42) : clamp(this.view.hw * 0.08, 0.5, 0.66), foot = 'slice or click', y = this.endY;
    this.ring(dare && !won ? 'try again' : 'play again', M.fruit, (w) => w * (w < UPRIGHT ? -0.48 : 0.18), y, size, () => this.begin(mode, dare?.c), 1.5, foot); this.ring('menu', 'orange', (w) => w * (w < UPRIGHT ? 0.48 : 0.7), y, size, () => this.menu(), 1.5, foot); this.ui.results({ mode, score: this.score, best: high, top, ...info }); this.ui.gain(gain);
  }
  setPaused(v) { if (this.mode === 'battle') { if (!v || ['play', 'intro'].includes(this.state)) this.ui.pause(v); return; } if (v && !['play', 'intro'].includes(this.state)) return; this.paused = v; this.sound.fuse(false); this.ui.pause(v); }

  /** Throws the next fruit; returns how long to wait before the one after, if that differs from normal. */
  wave() {
    if (this.king.here) { const x = pick([-1, 1]) * rand(0.62, 0.8) * this.view.hw; this.fruit(0.05, undefined, { x, to: x }); return 1.5; } // one at a time, at the sides
    return this.M.wave(this);
  }
  /** The clock, the challenge and the awards of a round. */
  watch(real) {
    const { M, save } = this; if (this.worn) { save.round.crownSecs += real; save.round.crownBest = Math.max(save.round.crownBest, save.round.crownSecs); } if ((this.checkIn -= real) <= 0) { this.checkIn = 0.5; save.check(); }
    if (this.limit) { if (!(this.powers.freeze > 0)) this.left -= real; const s = Math.max(0, Math.ceil(this.left)); if (s !== this.lastSec) { this.lastSec = s; this.ui.clock(s); if (s <= 10 && s) this.sound.tick(s <= 3); } if (this.left <= 0) { this.ui.clock(0); this.closeChains(); if (this.dare) this.dare.time(this); else this.finish('TIME UP', 'green'); } }
    else if (M.up) { const s = Math.floor(this.time); if (s !== this.lastSec) { this.lastSec = s; this.ui.clock(s, true); } }
    if (this.dare && this.state === 'play') { this.ui.goal(this.dare.goal(this)); if (this.dare.state !== 'on') this.finish(this.dare.state === 'won' ? 'CHALLENGE DONE!' : 'NOT THIS TIME', this.dare.state === 'won' ? 'green' : 'red'); }
  }

  /* ---------- every frame ---------- */
  update(real) {
    if (this.paused) return; let slow = 1; if (this.pom) slow = 0.16; else if (this.slowmo > 0) slow = 0.3; else if (this.powers.freeze > 0 && !this.fever.on) slow = 0.42; const dt = real * slow * (this.state === 'play' && this.M.pace ? this.M.pace(this) : 1); this.now = (this.now || 0) + real; this.slowmo = Math.max(0, this.slowmo - real); boil.value = Math.floor(this.now * 5.5) % 3;
    for (const t of [...this.timers]) { t.s -= real; if (t.s <= 0) { this.timers.splice(this.timers.indexOf(t), 1); t.fn(); } }
    if (this.white) this.fx.flashA = Math.max(this.fx.flashA, this.white); if (this.fadeWhite) { this.white -= real * 1.4; if (this.white <= 0) { this.white = 0; this.fadeWhite = false; } }

    if (this.duel && !['battle', 'duo'].includes(this.state)) this.match.tick(real);
    if (this.state === 'play' && this.duel) { if (this.mode === 'battle') this.powersTick(real); } else if (this.state === 'play') {
      if (!this.pom) this.time += real; this.closeChains((c) => this.now - c.t > (this.M.window || 0.38)); this.M.tick?.(this, real);
      if (!this.pom) {
        this.powersTick(real); const P = this.powers, pomUp = this.fruits.some((f) => f.kind === 'pomegranate');
        this.fever.tick(real, !this.king.here && !pomUp && !(P.freeze > 0) && !(P.frenzy > 0)); this.king.tick(!this.fever.on && !(P.frenzy > 0) && !this.fruits.some((f) => f.kind === 'bomb' || this.kit.kinds[f.kind].def.special));
      }
      if (this.state === 'play') this.watch(real);
      if (this.pom) { const P = this.pom; P.t += real; if (P.t > 3.4 || P.hits >= 40) this.pomEnd(); }
      else if (this.state === 'play') { const calm = this.fever.rush ? 1.5 : -2, busy = this.fruits.some((f) => f.live && (f.wait > 0 || f.v.y > calm)); this.waveIn -= real; if (!busy && this.M.wave && this.waveIn <= 0 && !(this.powers.frenzy > 0) && !this.fever.on && !this.king.due && !this.fruits.some((f) => f.special)) this.waveIn = this.wave() || (this.M.gap(this) + 0.5) * (this.fever.rush ? 0.6 : 1); }
    }

    if (!this.frozen) {
      let bomb = false;
      for (const f of [...this.fruits]) {
        if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0 && f.live) { this.sound.toss(); if (f.rare) this.sound.rare(f.rare); } this.place(f); continue; }
        if (f.steer) { f.steer(dt, real); if (f.dead) continue; } else if (f.float) { const s = this.now * 1.3 + f.float.s; f.p.x = f.float.x + Math.sin(s) * 0.05; f.p.y = f.float.y + Math.sin(s * 1.3) * 0.09; } else { const d = f.zone ? dt * this.duo.slow(f.zone) : dt; f.v.y -= G * f.gravity * d; f.p.addScaledVector(f.v, d); }
        if (f.float && !f.boss) f.q.setFromAxisAngle(Z, Math.sin(this.now * 1.1 + f.float.s) * 0.09); else turn(f.q, f.w, f.zone ? dt * this.duo.slow(f.zone) : dt); if (f.punch) { f.punch = Math.max(0, f.punch - real * 6); f.g.scale.setScalar(f.scale * (1 + 0.14 * f.punch)); } this.place(f);
        if (f.kind === 'bomb') { bomb = true; const tip = new THREE.Vector3(0.6, 1.27, 0).applyQuaternion(f.q).add(f.p); this.fx.dots.add({ kind: Math.random() < 0.5 ? STAR : SPARK, x: tip.x, y: tip.y, vx: rand(-3, 3), vy: rand(-2, 4), size: rand(0.2, 0.6), color: pick(['#ffd52b', '#ff921c', '#ffffff']), life: rand(0.1, 0.26), g: 0.6 }); }
        if (f.rare && Math.random() < 0.4) this.fx.dots.add({ kind: STAR, x: f.p.x + rand(-1.2, 1.2), y: f.p.y + rand(-1.2, 1.2), vx: rand(-0.6, 0.6), vy: rand(-0.6, 0.6), size: rand(0.25, 0.6), color: pick(RARE[f.rare].spark), life: rand(0.3, 0.6), g: 0.05 });
        if (f.kind === 'pomegranate' && !this.pom) if (Math.random() < 0.6) this.fx.dots.add({ kind: STAR, x: f.p.x + rand(-1.4, 1.4), y: f.p.y + rand(-1, 1), vx: rand(-0.8, 0.8), vy: rand(-0.8, 0.8), size: rand(0.2, 0.55), color: pick(['#ff8590', '#ffffff', '#ffd52b']), life: rand(0.4, 0.9), g: 0.1 });
        const r = this.kit.kinds[f.kind].def.r; if (f.p.y < FLOOR - r - 0.4 && f.v.y < 0) { this.remove(f); if (f.kind === 'bomb' && f.live && this.state === 'play') this.save.round.dodged++; if (f.live && !f.special && !f.free && !f.halo && f.kind !== 'bomb' && this.state === 'play') { if (this.duel) this.match.miss(f); if (this.mode !== 'duo') this.missed(); this.save.round.missed++; this.dare?.miss(); if (this.hearts && !this.duel) this.dropFruit(f.p.x); } }
      }
      this.sound.fuse(bomb && this.state === 'play' && !this.pom);
      this.halves = this.halves.filter((h) => { h.v.y -= G * 1.12 * dt; h.p.addScaledVector(h.v, dt); h.turn *= Math.exp(-5.2 * dt); turn(h.q, h.open.clone().multiplyScalar(h.turn).add(h.spin), dt); h.g.position.copy(h.p); h.g.quaternion.copy(h.q); if (h.p.y > FLOOR - 2.2) return true; this.view.scene.remove(h.g); freeGroup(h.g); return false; });
    }
    for (const r of [...this.rings]) { r.t += real; if (r.gone) r.gone += real; const k = r.gone ? 1 - smooth(0, 0.45, r.gone) : 1 - (1 - clamp(r.t / 0.45)) ** 3; r.m.scale.setScalar(Math.max(0.001, r.size * k)); r.m.rotation.z = Math.sin(r.t * 1.5 + r.x) * 0.025; r.m.material.opacity = Math.min(1, k * 2); if (r.gone > 0.5) { this.fx.drop(r.m); this.rings = this.rings.filter((q) => q !== r); } }
    this.wornT += real; this.fx.wear = this.worn && this.seesHead && ['play', 'over', 'battle'].includes(this.state) ? [this.head, this.worn, this.wornT] : null; if (this.mode === 'duo') this.duo.crowns(real);
    this.fx.update(this.frozen ? 0 : dt, real, G);
    // camera: zoom on the pomegranate, shake on big hits
    const z = this.zoom, P = this.pom; z.k += ((P ? 1 : 0) - z.k) * (1 - Math.exp(-real * 5)); if (P) { z.x += (P.f.p.x - z.x) * (1 - Math.exp(-real * 6)); z.y += (P.f.p.y - z.y) * (1 - Math.exp(-real * 6)); } this.shake *= Math.exp(-real * 7);
  }
  dropFruit(x) { this.hurt(1, x); }
  /** Move the zoomed picture toward the pomegranate without ever showing its edges. */
  stage() { const z = this.zoom, hw = this.view.hw, u = this.view.unit(), s = 1 + 0.36 * z.k + this.shake * 0.02, q = this.shake * u * 0.32, mx = Math.max(0, hw * 0.36 - 0.6), tx = clamp(-z.x * 1.36, -mx, mx) * z.k, ty = clamp(z.y * 1.36, -1.05, 1.05) * z.k; return `translate(${(tx * u + rand(-q, q)).toFixed(2)}px,${(ty * u + rand(-q, q)).toFixed(2)}px) rotate(${(z.k * -4).toFixed(3)}deg) scale(${s.toFixed(4)})`; }
}

const tmp = new THREE.Quaternion();
function turn(q, w, dt) { const a = w.length() * dt; if (a > 1e-6) q.premultiply(tmp.setFromAxisAngle(w.clone().normalize(), a)); }
