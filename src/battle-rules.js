// The rules of a Fruit Battle. The game and the server both run exactly this file: the game to show points at once,
// the server to count them for real. Nothing here touches the page, the camera or the network.
import { RARE, RareDeck } from './rare.js';
import { TIMED } from './theme.js';

export const SECONDS = 90, LENGTH = SECONDS * 1000;
export const COUNTDOWN = 4000; // from "both ready" to GO!: 3, 2, 1 and a moment to look up
export const SETTLE = 1500; // after the bell, slices that were already on their way still count
export const AWAY = 20000; // how long a player may be gone before the other one wins
export const BOMB = 10; // points a bomb costs
const COMBO = 380, TOGETHER = 50; // ms between two slices of one swipe, and of two hands at the same moment
const FLIGHT = 3100, SLACK = 1500, FREEZE = TIMED.freeze.secs * 1000 * 0.6; // how long a fruit can be in the air; Freeze makes it longer
const RAIN = 1000; // ids from here on belong to Fruit Rain
const TIERS = [10, 20, 30, 50]; // the same streaks as in crowns.js

/** The same seed always gives the same numbers, on every computer. */
export function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const shuffle = (list, roll) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };

/**
 * Everything that will fly in one match, the same for both players: { id, at, what, rare, k, x, to, peak }.
 * at = ms after GO, what = 'fruit' | 'bomb' | 'freeze' | 'frenzy' | 'double', k picks the kind of fruit,
 * x and to = where it starts and lands (-1..1 of the screen), peak = how high it goes.
 */
export function plan(seed) {
  const roll = dice(seed), rand = (a, b) => a + (b - a) * roll(), rares = new RareDeck(roll), list = []; let id = 0;
  const fly = (at, what, more = {}) => { const x = rand(-0.72, 0.72); list.push({ id: id++, at: Math.round(at), what, rare: null, k: 0, x, to: Math.min(0.8, Math.max(-0.8, -x * rand(0, 0.7) + rand(-0.3, 0.3))), peak: rand(0.6, 0.9), ...more }); };
  const gifts = [...shuffle(['freeze', 'frenzy', 'double'], roll), ['freeze', 'frenzy', 'double'][Math.floor(roll() * 3)]].map((what, i) => ({ what, at: 13000 + i * 18500 + rand(-1500, 1500) }));
  for (let at = 500; at < LENGTH - 1400;) {
    const late = at / LENGTH, n = 2 + Math.floor(roll() * (2.6 + late * 2)), step = roll() < 0.45 ? rand(120, 300) : 40, same = roll() < 0.16 ? Math.floor(roll() * 1e6) : null; let rare = false;
    for (let i = 0; i < n; i++) { const r = rares.draw(); rare ||= !!r; fly(at + i * step, 'fruit', { rare: r, k: same ?? Math.floor(roll() * 1e6) }); }
    if (!rare && at > 9000 && roll() < 0.3 + late * 0.25) fly(at + rand(0, 700), 'bomb');
    if (gifts.length && at >= gifts[0].at) fly(at + rand(200, 600), gifts.shift().what);
    at += (n - 1) * step + rand(1600, 2050) - late * 350;
  }
  return list.filter((f) => f.at < LENGTH - 900);
}
/** The extra fruit of a Fruit Rain, thrown in from the sides. It belongs to the player who sliced the power-up. */
export function rain(seed, gift, at) {
  const roll = dice(seed ^ Math.imul(gift + 1, 0x9e3779b1)), list = [];
  for (let i = 0; i < 28; i++) list.push({ id: RAIN + gift * 100 + i, at: at + 250 + i * 170, what: 'fruit', rare: null, k: Math.floor(roll() * 1e6), free: true, side: roll() < 0.5 ? -1 : 1, y: -3.6 + roll() * 2.6, vx: 0.35 + roll() * 0.5, vy: 6.4 + roll() * 3 });
  return list.filter((f) => f.at < LENGTH - 700);
}

/** One player's match: takes what happened, in order, and keeps the score. The game and the server feed it the same events, so they always agree. */
export class Tally {
  constructor(seed) {
    this.seed = seed; this.list = plan(seed); this.byId = new Map(this.list.map((f) => [f.id, f])); this.gone = new Set(); this.chains = []; this.until = { freeze: 0, frenzy: 0, double: 0, rainbow: 0 };
    this.t = 0; this.score = 0; this.cuts = 0; this.bombs = 0; this.streak = 0; this.longest = 0; this.topCombo = 0; this.n = 0; this.freezes = [];
  }
  get tier() { return TIERS.filter((n) => this.streak >= n).length; }
  mult(t) { return (t < this.until.double ? 2 : 1) * (t < this.until.rainbow ? 3 : 1); }
  add(n, t) { const p = n * this.mult(t); this.score += p; return p; }

  /** Time goes by: combos that are over are paid out. Returns them. */
  advance(t) { t = Math.max(this.t, Math.round(t)); const done = []; for (const c of [...this.chains].sort((a, b) => a.t - b.t)) if (t - c.t > COMBO) done.push(this.close(c, c.t + COMBO)); this.t = t; return done.filter(Boolean); }
  close(c, t) { this.chains = this.chains.filter((q) => q !== c); if (c.n < 3) return null; this.topCombo = Math.max(this.topCombo, c.n); return { n: c.n, won: this.add(c.n, t), ids: c.ids }; }
  /** The bell. */
  finish() { return [...this.advance(LENGTH), ...this.chains.map((c) => this.close(c, LENGTH)).filter(Boolean)]; }

  /** Could this fruit be in the air at time t? Freeze keeps it up longer. */
  flying(f, t) { return t >= f.at + 60 && t <= f.at + FLIGHT + SLACK + this.freezes.filter((s) => s < f.at + FLIGHT + FREEZE && s + FREEZE > f.at - FREEZE).length * FREEZE; }

  /**
   * Something happened at time t (ms after GO). Returns what it was worth, or null when it can't have happened.
   * type: 'cut' = sliced (a fruit, a power-up or a bomb), 'miss' = a fruit got away. pass = which swipe, hand = whose.
   */
  event(type, id, t, pass = 0, hand = 0) {
    const f = this.byId.get(id); if (!f || this.gone.has(id) || !Number.isFinite(t) || t < 0 || t > LENGTH) return null; t = Math.max(this.t, Math.round(t)); if (!this.flying(f, t)) return null;
    const combos = this.advance(t); this.gone.add(id); this.n++;
    if (type === 'miss') { if (f.what === 'fruit' && !f.rare && !f.free) this.streak = 0; return { f, combos, won: 0 }; }
    if (f.what === 'bomb') { this.bombs++; this.streak = 0; const was = this.score; this.score = Math.max(0, this.score - BOMB); return { f, combos, won: this.score - was }; }
    const won = this.add(f.rare ? RARE[f.rare].points : 1, t); this.cuts++; this.streak++; this.longest = Math.max(this.longest, this.streak);
    const power = f.what !== 'fruit' ? f.what : f.rare === 'rainbow' ? 'rainbow' : null; let more = null;
    if (power) this.until[power] = t + TIMED[power].secs * 1000; if (power === 'freeze') this.freezes.push(t);
    if (power === 'frenzy') { more = rain(this.seed, id, t); for (const r of more) this.byId.set(r.id, r); }
    // one swipe = one combo; two hands at the very same moment build one together
    const c = this.chains.find((q) => t - q.t < COMBO && q.passes.has(pass)) || this.chains.find((q) => t - q.t < TOGETHER);
    if (c) { c.passes.add(pass); c.n++; c.t = t; c.ids.push(id); } else { for (const q of this.chains.filter((q) => q.hand === hand)) { const paid = this.close(q, t); if (paid) combos.push(paid); } this.chains.push({ n: 1, t, passes: new Set([pass]), hand, ids: [id] }); }
    return { f, combos, won, power, more };
  }
  /** What the other player, the results and a player who comes back need to know. */
  summary() { return { score: this.score, cuts: this.cuts, combo: this.topCombo, longest: this.longest, bombs: this.bombs, streak: this.streak, tier: this.tier }; }
}

/** Room codes: no letters or digits that look or sound alike, and no vowels, so no words. */
export const LETTERS = 'BCDFGHJKMNPRTVWXZ2346789', CODE = 5;
export const cleanCode = (s) => String(s ?? '').toUpperCase().split('').filter((c) => LETTERS.includes(c)).join('').slice(0, CODE);
