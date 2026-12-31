// Two players at one laptop: the screen is split down the middle, each player has a half, a hand and a score of their own.
// Points are counted by the same rules as online (battle-rules.js), and both halves throw exactly the same fruit at the same moment.
import { FRUITS } from './fruits.js';
import { STAR, pick, rand } from './fx.js';
import { TAU } from './paint.js';
import { RAINBOW, TIMED } from './theme.js';
import { RARE } from './rare.js';
import { RECORD, TIERS, tierOf } from './crowns.js';
import { confetti } from './stickers.js';
import { LENGTH, SECONDS, Tally } from './battle-rules.js';
import { DuoUi } from './duo-ui.js';

export const COLORS = ['#ff5a6b', '#b98af5'];
const SMALL = 0.8, LEAD_IN = 3600, EDGE = 0.2; // size of the fruit, ms from "both ready" to GO!, and how far over the line a fingertip may be
const SLOW = 0.42; // Freeze, the same as in the other modes

export class Duo {
  constructor(game) { this.g = game; this.heads = [null, null]; this.seen = [-1e9, -1e9]; this.sides = []; this.ready = [false, false]; this.view = ''; this.ui = new DuoUi(this); }
  get save() { return this.g.save.data.duo; }

  /* ---------- whose is it ---------- */
  /** 1 = the left player, 2 = the right one. The tracker gives each half its own hand (0.x and 1.x). */
  zoneOf(hand) { return { 0: 1, 1: 2 }[String(hand)[0]] || 0; }
  colorOf(hand) { return COLORS[this.zoneOf(hand) - 1] || null; }
  wild(hand) { const s = this.sides[this.zoneOf(hand) - 1]; return !!s && this.g.state === 'play' && s.tally.until.rainbow > this.t; }
  /** A finger only counts on its own side of the line. */
  own(tips) { return tips.filter((p) => { const z = this.zoneOf(p.hand); if (!z) return true; const inside = z === 1 ? p.x < EDGE : p.x > -EDGE; if (inside) this.seen[z - 1] = performance.now(); return inside; }); }
  slow(zone) { const s = this.sides[zone - 1]; return s && this.g.state === 'play' && s.tally.until.freeze > this.t ? SLOW : 1; }

  /* ---------- screens ---------- */
  stage(view) { const { g } = this; g.reset(); g.mode = 'duo'; g.state = 'duo'; this.view = view; this.sides = view === 'end' ? this.sides : []; g.ui.playing(false); g.ui.screen('duo'); this.ui.show(view); }
  open() {
    this.ready = [false, false]; this.stage('setup'); const { g } = this;
    for (const i of [0, 1]) g.ring('ready!', this.ui.fruit(i), (hw) => (i ? 1 : -1) * hw * 0.5, -2.55, Math.min(0.72, g.view.hw * 0.1), () => { this.ready[i] = true; this.ui.waiting(); g.sound.combo(3 + i); if (this.ready.every(Boolean)) g.after(0.5, () => this.begin()); }, 0.7, '', true, { zone: i + 1 }); g.ui.buttons();
  }
  begin() { this.wins = [0, 0]; this.sum = [0, 0]; this.round = 0; this.next(); }
  next() {
    const { g } = this, seed = (Math.random() * 2 ** 32) >>> 0; g.reset(); this.round++; this.t = -LEAD_IN; this.count = null; this.second = SECONDS; this.passes = new Map(); this.view = 'match';
    this.sides = [0, 1].map((i) => { const tally = new Tally(seed); return { i, zone: i + 1, dir: i ? 1 : -1, tally, waiting: [...tally.list].sort((a, b) => a.at - b.at), worn: 0, wornT: 0, tier: 0 }; });
    Object.assign(g, { mode: 'duo', state: 'intro', score: 0, old: 0, time: 0, cuts: 0 }); g.save.begin('duo'); g.ui.screen('game'); g.ui.start('duo', 0, { lives: 0, clock: SECONDS, heat: false }); g.ui.playing(true); this.ui.show('match'); this.sides.forEach((s) => this.ui.points(s));
    if (this.save.best > 1) g.fx.pop([[`round ${this.round}`, 1.1]], 0, 2.2, { life: 2.2 });
  }

  /* ---------- the match ---------- */
  tick(real) {
    const { g } = this; if (!['intro', 'play'].includes(g.state)) return; this.t += real * 1000; const { t } = this;
    if (g.state === 'intro') { const n = t >= 0 ? 0 : Math.ceil(-t / 1000); if (n !== this.count && n <= 3) { this.count = n; g.fx.pop([[n ? String(n) : 'GO!', n ? 3 : 2.4, 'yellow']], 0, -0.6, { life: n ? 0.95 : 0.8, from: 2.2 }); if (n) g.sound.tick(false); else g.sound.go(); } if (t < 0) return; g.state = 'play'; }
    g.time = Math.min(SECONDS, t / 1000);
    for (const s of this.sides) { while (s.waiting.length && s.waiting[0].at <= t) this.toss(s, s.waiting.shift()); this.pay(s, s.tally.advance(t)); this.ui.buffs(s, t); }
    const left = Math.max(0, Math.ceil((LENGTH - t) / 1000)); if (left !== this.second) { this.second = left; g.ui.clock(left); if (left <= 10 && left) g.sound.tick(left <= 3); } if (t >= LENGTH) this.bell();
  }
  /** The middle of a player's half, and how far from it fruit may go. */
  half(s) { const { hw } = this.g.view; return { x: (s.dir * hw) / 2, r: hw / 2 - 0.35 }; }
  toss(s, f) {
    const { g } = this, { hw } = g.view, { x, r } = this.half(s), kind = f.what === 'fruit' ? FRUITS[f.k % FRUITS.length] : f.what, more = { scale: SMALL, zone: s.zone, id: f.id };
    if (f.side) g.spawn(kind, { x: s.dir * (hw + 1), y: f.y, vx: (-s.dir * f.vx * hw) / 2, vy: f.vy, live: true, free: true, ...more }); // Fruit Rain comes in from the player's own edge
    else g.launch(kind, f.rare ? 0.02 : 0, { x: x + f.x * r, to: x + f.to * r, peak: f.peak * 0.97, rare: f.rare, ...more }); if (!f.rare) g.sound.toss();
  }
  happened(type, f, pass) {
    const s = this.sides[f.zone - 1], r = s?.tally.event(type, f.id, Math.max(s.tally.t, this.t), pass, 0); if (!r) return null; this.pay(s, r.combos); if (r.more) s.waiting = [...s.waiting, ...r.more].sort((a, b) => a.at - b.at); this.ui.points(s, !!r.won); this.crown(s); return { ...r, s };
  }
  cut(f, blade) {
    const { g } = this, { x, y } = f.p, r = this.happened('cut', f, blade.pass); if (!r) return; const { s } = r;
    if (f.rare) { g.sound.rareHit(f.rare); this.say(s, `+${r.won}`, RARE[f.rare].name || 'rainbow!', 3.6); this.sparkle(x, y, f.rare === 'rainbow' ? RAINBOW : ['#ffd52b', '#ffffff']); }
    if (r.power && r.power !== 'rainbow') { g.sound.power(r.power); this.say(s, TIMED[r.power].name, { freeze: 'your fruit slows down', frenzy: 'catch it all', double: 'double points' }[r.power], 3.8); }
  }
  bomb(f) { const { g } = this, { x, y } = f.p; g.remove(f); g.sound.fuse(false); g.bang(x, y, '#23232b', false); const r = this.happened('cut', f, 0); if (r) this.say(r.s, r.won ? String(r.won).replace('-', '−') : '−0', 'bomb!', 4); }
  miss(f) { this.happened('miss', f, 0); }
  pay(s, combos) { for (const c of combos) { this.g.sound.combo(c.n); this.say(s, `${c.n} combo!`, `+${c.won}`, Math.min(4.4, 3.5 + c.n * 0.12)); } if (combos.length) this.ui.points(s, true); }
  /** News for one player, on their own side. */
  say(s, big, small, size) { this.g.fx.tag(big, small, this.half(s).x, 0, { size, life: 1.15 }); }
  sparkle(x, y, colors) { for (let i = 0; i < 18; i++) { const a = rand(TAU), v = rand(2, 9); this.g.fx.dots.add({ kind: STAR, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rand(0.25, 0.65), color: pick(colors), life: rand(0.3, 0.7), g: 0.4 }); } }
  /** The streak brings each player a crown of their own, and a miss or a bomb takes it away. */
  crown(s) {
    const { g } = this, { streak } = s.tally, tier = tierOf(streak); if (tier > s.worn) { s.worn = tier; s.wornT = 0; g.sound.crown(tier); this.say(s, `${TIERS[tier - 1].at} in a row`, TIERS[tier - 1].name, 3.7); this.ui.crown(s); }
    else if (!streak && s.worn) { if (this.sees(s.i)) g.fx.dropCrown(this.heads[s.i], s.worn); g.sound.uncrown(); s.worn = 0; this.ui.crown(s); }
  }
  sees(i) { const h = this.heads[i]; return !!h && performance.now() - h.at < 900; }
  crowns(real) { const { g } = this; g.fx.wears = []; for (const s of this.sides) { s.wornT += real; if (s.worn && this.sees(s.i)) g.fx.wears.push([this.heads[s.i], s.worn, s.wornT]); } }

  /* ---------- who won ---------- */
  bell() {
    const { g } = this; for (const s of this.sides) { this.pay(s, s.tally.finish()); s.worn = 0; this.ui.crown(s); this.ui.buffs(s, Infinity); } g.state = 'over'; g.ui.playing(false); g.sound.fuse(false); g.sound.gong(131); for (const f of g.fruits) f.live = false; g.fx.pop([['TIME UP', 1.9]], 0, -0.6, { life: 1.8 });
    const [a, b] = this.sides.map((s) => s.tally.summary()), half = (k) => Math.round((a[k] + b[k]) / 2); this.wins[a.score > b.score ? 0 : 1] += a.score === b.score ? 0 : 1; this.sum[0] += a.score; this.sum[1] += b.score;
    // nobody can tell whose save this is, so a round brings what the two of them did on average
    Object.assign(g.save.round, { cuts: half('cuts'), score: half('score'), secs: SECONDS, missed: 1 }); const gain = g.save.finish(); g.after(2, () => this.finale(gain));
  }
  /** Is the match over, and who has it? Two wins do it; after three rounds the points decide. */
  verdict() { const { wins, sum, round } = this, { best } = this.save, lead = (p) => (p[0] === p[1] ? null : p[0] > p[1] ? 0 : 1); if (best === 1) return { done: true, winner: lead(sum) }; if (Math.max(...wins) >= 2) return { done: true, winner: lead(wins) }; return round < best ? { done: false, winner: null } : { done: true, winner: lead(wins) ?? lead(sum) }; }
  finale(gain) {
    const { g } = this, { done, winner } = this.verdict(), scores = this.sides.map((s) => s.tally.summary()), took = scores[0].score === scores[1].score ? null : scores[0].score > scores[1].score ? 0 : 1; this.stage('end'); const now = (this.over = {}); this.ui.end({ done, winner, took, scores, wins: this.wins, round: this.round }); g.ui.gain(gain);
    const champion = done ? winner : null; if (champion !== null) { const s = this.sides[champion]; s.worn = RECORD; s.wornT = 0; g.sound.crown(RECORD); g.sound.kingFalls(); g.shake = 0.8; g.fx.flash('255,213,43', 0.6); const { hw } = g.view, X = this.half(s).x, party = (n) => { if (this.over !== now || this.view !== 'end' || g.mode !== 'duo') return; g.fx.explode(X + rand(-0.3, 0.3) * hw, rand(0, 3.5), confetti(), 14); this.sparkle(X + rand(-2, 2), rand(0, 4), RAINBOW); if (n) g.after(0.5, () => party(n - 1)); }; party(9); } else g.sound.combo(5);
    // leaving is a button and not a fruit: after a match the hands are still waving about
    g.after(1.3, () => { if (this.over !== now || this.view !== 'end' || g.mode !== 'duo') return; g.ring(done ? 'rematch' : `round ${this.round + 1}`, 'watermelon', () => 0, -0.95, 0.68, () => (done ? this.begin() : this.next()), 0.7, 'slice or click'); g.ui.buttons(); });
  }
}
