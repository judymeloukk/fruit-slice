// Fruit Battle inside the game: from "create room" to "you win". The rules are in battle-rules.js, the line in battle-link.js, the page in battle-ui.js.
import { UPRIGHT } from './view.js';
import { FRUITS } from './fruits.js';
import { DASH, DROP, SMOKE, STAR, pick, rand } from './fx.js';
import { TAU, clamp, mix } from './paint.js';
import { C, RAINBOW } from './theme.js';
import { RECORD } from './crowns.js';
import { confetti } from './stickers.js';
import { AWAY, LENGTH, SECONDS, Tally } from './battle-rules.js';
import { Link } from './battle-link.js';
import { BattleUi } from './battle-ui.js';

const LATE = 900; // a fruit this late (the page was asleep) is not thrown any more

export class Battle {
  constructor(game) { this.g = game; this.ui = new BattleUi(this); this.link = new Link((kind, m) => this[`on_${kind}`]?.(m)); this.won = false; this.room = null; }
  get me() { return this.link.seat?.me ?? 0; }
  /** Milliseconds since GO, by the server's clock. */
  get t() { return this.link.now() - this.at; }

  /* ---------- screens ---------- */
  /** An empty stage for the rooms: the camera, and whatever choices go with `view`. */
  stage(view) { const { g } = this; g.reset(); g.mode = 'battle'; g.state = 'battle'; g.ui.playing(false); this.view = view; g.ui.screen('battle'); this.ui.show(view); }
  /** Choices to slice or click. */
  choices(...list) { const { g } = this; for (const [label, fruit, at, y, size, act, stay] of list) g.ring(label, fruit, at, y, size, act, 0.7, size > 0.84 ? 'slice or click' : '', stay); g.ui.buttons(); }
  /** A phone held upright: everything in one column. */
  get tall() { return this.g.view.hw < UPRIGHT; }
  open() {
    const { g } = this; this.won = false; this.over = null; this.room = null; const d = (hw) => Math.min(4.6, hw * 0.52); this.stage('door'); g.upright = this.tall;
    if (this.tall) this.choices(['create room', 'watermelon', () => 0, 1.5, 0.5, () => this.create()], ['join room', 'orange', () => 0, -1.2, 0.5, () => this.type()], ['menu', 'lime', () => 0, -3.6, 0.3, () => this.g.menu()]);
    else this.choices(['create room', 'watermelon', (hw) => -d(hw), -0.75, 0.86, () => this.create()], ['join room', 'orange', d, -0.75, 0.86, () => this.type()], ['menu', 'lime', () => 0, -3.2, 0.5, () => this.g.menu()]);
  }
  create() { this.stage('wait'); this.link.make(); }
  type(code = '') { this.stage('type'); this.ui.ask(code); }
  join(code) { this.stage('wait'); this.ui.busy('Joining the room…'); this.link.join(code); }
  /** After a reload: back into the room this game was in, if it is still there. */
  resume(last) { this.quiet = true; this.stage('wait'); this.ui.busy('Going back into your room…'); this.link.rejoin(last); }
  leave() { this.link.leave(); this.g.ui.pause(false); this.open(); }
  /** Both are here: slice the fruit in the middle when you are ready. */
  ready() { this.stage('versus'); this.choices(['ready!', 'pineapple', () => 0, this.tall ? -2.8 : -2.3, this.tall ? 0.55 : 0.8, () => this.link.say({ k: 'ready' }), true]); this.ui.seats(); }

  /* ---------- what the server says ---------- */
  on_line() { this.ui.line(); }
  on_seat(m) { this.quiet = false; this.ui.code(m.code); this.ui.line(); }
  on_no({ why }) {
    if (this.quiet) { this.quiet = false; this.g.menu(); return; } const say = { missing: 'No room has that code. Check it with your friend.', full: 'That room already has two players.', busy: 'All rooms are taken right now. Try again in a minute.', gone: 'That room is closed.', line: 'Can’t reach the battle server. Check your internet and try again.' }[why] || 'That didn’t work. Try again.';
    if (this.g.duel) { if (['missing', 'full'].includes(why)) this.type(this.ui.typed); else this.open(); this.ui.say(say); }
  }
  on_bye() { if (this.g.duel) { this.open(); this.ui.say('The room was closed because nothing happened for a while.'); } }
  on_room(m) {
    const was = this.room; this.room = m; const both = m.seats.every(Boolean), { state } = this.g; if (m.phase === 'play' || state !== 'battle') { this.ui.rival(); return; }
    if (this.over) { if (both) { this.ui.seats(); return; } if (m.news === 'left') { this.ui.seats(); this.ui.say('Your friend left the room.'); } return; }
    if (!both) { if (this.view !== 'wait') { this.stage('wait'); this.ui.code(this.link.seat?.code); } if (m.news === 'left') this.ui.say('Your friend left the room.'); } else if (this.view !== 'versus') { this.g.sound.combo(3); this.ready(); } else { this.ui.seats(); const mine = m.seats[this.me]; if (was && was.seats[this.me]?.ready && !mine.ready) this.ready(); }
  }
  on_start(m) {
    this.at = m.at; if (this.tally && this.round === m.round && !m.log) return; // only the line was new, the match goes on
    const { g } = this; this.round = m.round; this.over = null; this.won = false; this.tally = new Tally(m.seed); this.g.save.begin('battle'); this.them = { score: 0, tier: 0, streak: 0 }; this.ended = false; this.count = null; this.spots = new Map(); this.hands = new Map(); this.second = SECONDS; this.lastPay = 0;
    for (const e of m.log || []) this.tally.event(...e);
    g.reset(); g.photos.reset(); Object.assign(g, { mode: 'battle', state: 'intro', score: this.tally.score, old: 0, cuts: 0, longest: 0, topCombo: 0, crits: 0, kings: 0, topTier: 0, found: { golden: 0, rainbow: 0, diamond: 0 }, time: 0, streak: this.tally.streak });
    this.waiting = [...this.tally.byId.values()].filter((f) => !this.tally.gone.has(f.id)).sort((a, b) => a.at - b.at); g.ui.screen('game'); g.ui.start('battle', 0); g.ui.score(g.score); g.ui.streak(0, 0); g.crowned(); g.ui.playing(true); this.view = 'match'; this.ui.show('match'); this.ui.rival(); this.ui.lead();
  }
  on_s(m) {
    if (m.them) { const was = this.them; this.them = m.them; this.ui.rival(was); } if (!this.tally) return;
    if (m.fresh && !this.tally.chains.length && m.you.score !== this.tally.score) { this.tally.score = m.you.score; this.g.score = m.you.score; this.g.ui.score(m.you.score); } this.ui.lead(); // the server's count is the one that counts
  }
  on_over(m) {
    if (this.over && this.over.round === m.round) { this.room && this.ui.seats(); return; } this.over = m; const { g } = this; if (!this.tally) { this.finale(m); return; }
    if (g.state === 'play' || g.state === 'intro') this.bell(m.why === 'left' ? 'YOUR FRIEND LEFT' : 'TIME UP'); g.after(Math.max(0.1, 1.7 - (g.now - this.bellAt)), () => this.finale(m));
  }

  /* ---------- the match ---------- */
  tick() {
    const { g } = this, { t } = this; if (!this.tally) return;
    if (g.state === 'intro') { const n = t >= 0 ? 0 : Math.ceil(-t / 1000); if (n !== this.count && n <= 3) { this.count = n; g.fx.pop([[n ? String(n) : 'GO!', n ? 3 : 2.4, 'yellow']], 0, -0.6, { life: n ? 0.95 : 0.8, from: 2.2 }); if (n) g.sound.tick(false); else g.sound.go(); } if (t < 0) return; g.state = 'play'; }
    if (g.state !== 'play') return;
    while (this.waiting.length && this.waiting[0].at <= t) { const f = this.waiting.shift(); if (t - f.at < LATE) this.toss(f); else if (f.what === 'fruit' && !f.free && !f.rare) this.tally.streak = 0; }
    const paid = this.tally.advance(t); if (paid.length) { this.pay(paid); this.link.flush(this.tally.t); }
    const s = Math.max(0, Math.ceil((LENGTH - t) / 1000)); if (s !== this.second && s <= SECONDS) { this.second = s; g.ui.clock(s); if (s <= 10 && s) g.sound.tick(s <= 3); } if (t >= LENGTH) this.bell('TIME UP');
  }
  toss(f) {
    const { g } = this, hw = g.view.hw, kind = f.what === 'fruit' ? FRUITS[f.k % FRUITS.length] : f.what;
    if (f.side) { g.spawn(kind, { x: f.side * (hw + 1.2), y: f.y, vx: -f.side * f.vx * hw, vy: f.vy, live: true, free: true, id: f.id }); g.sound.toss(); return; }
    g.launch(kind, f.rare ? 0.02 : 0, { x: f.x * hw, to: f.to * hw, peak: f.peak, rare: f.rare, id: f.id }); if (!f.rare) g.sound.toss();
  }
  /** Tell the rules, and the server. */
  happened(type, f, blade) {
    const palm = blade?.palm; if (palm && !this.hands.has(palm)) this.hands.set(palm, this.hands.size); const t = Math.max(this.tally.t, Math.round(this.t)), e = [type, f.id, t, blade?.pass || 0, palm ? this.hands.get(palm) : 0], r = this.tally.event(...e); if (!r) return null;
    this.link.event(e); this.pay(r.combos); if (r.more) this.waiting = [...this.waiting, ...r.more].sort((a, b) => a.at - b.at); this.g.score = this.tally.score; if (r.won) this.g.ui.score(this.tally.score); this.ui.lead(); return r;
  }
  cut(f, blade) {
    const { g } = this, { x, y } = f.p, r = this.happened('cut', f, blade); if (!r) return; this.spots.set(f.id, { x, y }); g.cuts++; g.streak = this.tally.streak; g.longest = this.tally.longest; g.crowned();
    if (f.rare) g.foundRare(f.rare, x, y, r.won); if (r.power && r.power !== 'rainbow') g.power(r.power);
  }
  bomb(f) {
    const { g } = this, { x, y } = f.p; g.remove(f); const r = this.happened('cut', f, { pass: 0 }); g.missed(); g.sound.fuse(false); g.sound.boom(); g.shake = 1; g.fx.flash('255,255,255', 0.85); for (let i = 0; i < 9; i++) g.fx.ray(x, y, '255,255,255', 0.4);
    for (let i = 0; i < 26; i++) { const a = rand(TAU), s = rand(2, 12); g.fx.dots.add({ kind: i % 3 ? SMOKE : DASH, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: rand(0.4, 1), grow: 0.6, color: pick(['#ffffff', '#23232b', '#ff5a49']), life: rand(0.4, 0.9), g: 0.2, drag: 2 }); } if (r) g.fx.tag(r.won ? String(r.won).replace('-', '−') : '−0', 'bomb!', x, y, { size: 4.4, life: 1.2 });
  }
  miss(f) { this.happened('miss', f); }
  pay(combos) {
    const { g } = this; for (const c of combos) { const at = c.ids.map((id) => this.spots.get(id)).filter(Boolean), x = at.reduce((n, p) => n + p.x, 0) / (at.length || 1), y = at.reduce((n, p) => n + p.y, 0) / (at.length || 1); g.sound.combo(c.n); g.fx.tag(`${c.n} combo!`, `+${c.won}`, x, y + 0.3, { life: 1.35, size: Math.min(4.8, 3.6 + c.n * 0.14) }); }
    if (combos.length) { g.score = this.tally.score; g.topCombo = this.tally.topCombo; g.ui.score(g.score); this.ui.lead(); }
  }
  bell(text) {
    const { g } = this; if (this.ended) return; this.ended = true; this.bellAt = g.now; if (this.t >= LENGTH) { this.pay(this.tally.finish()); this.link.done(); }
    g.powers = { freeze: 0, frenzy: 0, double: 0, rainbow: 0 }; g.ui.powersOff(); g.ui.mult(1); g.state = 'over'; g.sound.fuse(false); g.sound.gong(131); g.uncrown(); for (const f of g.fruits) f.live = false; g.fx.pop([[text, 1.9]], 0, -2.6, { life: 1.8 }); g.ui.playing(false);
    const wait = () => { if (g.state !== 'over' || this.over) return; g.fx.pop([['counting the points…', 1]], 0, -2.6, { life: 1.7 }); g.after(1.8, wait); }; g.after(1.9, wait);
  }

  /* ---------- who won ---------- */
  finale(m) {
    const { g } = this, hw = g.view.hw, tie = m.winner === null, won = m.winner === this.me, { tally } = this; this.tally = null; this.stage('end'); this.won = won; if (tally) this.bank(g.save, tally, tie ? 'tied' : won ? 'won' : 'lost'); this.ui.end(m); this.ui.seats();
    if (won) {
      g.worn = RECORD; g.wornT = 0; g.sound.crown(RECORD); g.sound.kingFalls(); g.shake = 0.9; g.fx.flash('255,213,43', 0.6); const party = (n) => { if (g.state !== 'battle' || this.view !== 'end' || this.over !== m) return; g.fx.explode(rand(-0.7, 0.7) * hw, rand(0, 3.5), confetti(), 16); for (let i = 0; i < 24; i++) { const a = rand(TAU), s = rand(3, 12), x = rand(-hw, hw); g.fx.dots.add({ kind: STAR, x, y: rand(0, 4), vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: rand(0.3, 0.8), color: pick(RAINBOW), life: rand(0.5, 1.1), g: 0.6 }); } if (n > 6) for (let i = 0; i < 7; i++) g.fx.ray(0, 3.4, pick(['255,213,43', '255,255,255', '255,146,28']), 0.5); if (n) g.after(0.55, () => party(n - 1)); }; party(9); }
    else if (tie) { g.sound.combo(6); g.fx.explode(0, 1, confetti(), 26); }
    else { g.sound.uncrown(); const drip = (n) => { if (this.view !== 'end' || this.over !== m) return; for (let i = 0; i < 5; i++) g.fx.dots.add({ kind: DROP, x: rand(-hw, hw), y: 5.4, vx: 0, vy: rand(-9, -5), size: rand(0.16, 0.34), color: pick(['#8adfff', '#5cc6f2', '#bfeeff']), life: 1.6, g: 0.7 }); if (n) g.after(0.07, () => drip(n - 1)); }; drip(46); }
    const last = m.why === 'left'; this.g.after(1.3, () => { if (this.over !== m || this.view !== 'end') return; this.choices(last ? ['new match', 'watermelon', () => 0, this.tall ? -2.3 : -1.25, this.tall ? 0.55 : 0.76, () => { this.over = null; this.stage('wait'); this.ui.code(this.link.seat?.code); if (this.room?.seats.every(Boolean)) this.ready(); }] : ['rematch', 'watermelon', () => 0, this.tall ? -2.3 : -1.25, this.tall ? 0.55 : 0.76, () => { this.link.say({ k: 'ready' }); this.ui.wants = true; this.ui.seats(); }, true]); });
  }
  /** The match goes into the player's own figures. */
  /** The match counts for experience, coins and the statistics. */
  bank(save, tally, result) { const { g } = this; Object.assign(save.round, { cuts: tally.cuts, score: tally.score, secs: Math.min(SECONDS, Math.round(tally.t / 1000)), combo: tally.topCombo, longest: tally.longest, hits: tally.bombs, tier: g.topTier, rares: { ...g.found } }); const gain = save.finish(); save.duel(result); g.ui.gain(gain); }
  /** How long the other player still has to come back. */
  get patience() { return Math.ceil((AWAY - (performance.now() - (this.awaySince || performance.now()))) / 1000); }
}
export { C, clamp, mix };
