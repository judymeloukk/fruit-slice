// What a player keeps between rounds: level, coins, figures, awards, and what they own. It all stays in this browser (localStorage); nothing is sent anywhere.
import { GOODS } from './goods.js';

const KEY = 'fs.save', LAST = 100;
/** Experience it takes to go from level `l` to the next one. */
export const need = (l) => 40 + 12 * l;
/** Experience -> { level, into, need }. */
export function levelOf(xp) { let level = 1; while (level < LAST && xp >= need(level)) { xp -= need(level); level++; } return level === LAST ? { level, into: 1, need: 1 } : { level, into: xp, need: need(level) }; }
export const xpFor = (level) => { let n = 0; for (let l = 1; l < level; l++) n += need(l); return n; };

/** What people call you, from this level on. */
export const RANKS = [[1, 'Beginner Slicer'], [5, 'Smoothie Helper'], [10, 'Juice Apprentice'], [15, 'Fruit Wrangler'], [20, 'Market Legend'], [30, 'Diamond Slicer'], [50, 'Legendary Fruit Stand'], [75, 'Fruit Royalty'], [100, 'Ultimate Fruit Master']];
export const rankOf = (level) => RANKS.filter(([l]) => level >= l).at(-1)[1];
export const LEVEL_COINS = 20;

/** `now` reads how far you are: t = everything so far, r = the round being played, s = the whole save. */
export const AWARDS = [
  { id: 'first', name: 'First Slice', how: 'Slice your first fruit', goal: 1, now: (t, r) => t.cuts + r.cuts },
  { id: 'combo', name: 'Combo Master', how: 'Slice 7 fruit in one combo', goal: 7, now: (t, r) => Math.max(t.combo, r.combo) },
  { id: 'dodger', name: 'Bomb Dodger', how: 'Let 50 bombs fall past you', goal: 50, now: (t, r) => t.dodged + r.dodged },
  { id: 'crown', name: 'Crown Keeper', how: 'Keep a crown on for 60 seconds', goal: 60, now: (t, r) => Math.floor(Math.max(t.crownSecs, r.crownBest)) },
  { id: 'destroyer', name: 'Fruit Destroyer', how: 'Slice 1000 fruit', goal: 1000, now: (t, r) => t.cuts + r.cuts },
  { id: 'golden', name: 'Golden Collector', how: 'Slice 10 golden fruit', goal: 10, now: (t, r) => t.golden + r.rares.golden },
  { id: 'frenzy', name: 'Frenzy Champion', how: 'Start 10 Fruit Frenzies', goal: 10, now: (t, r) => t.frenzies + r.frenzies },
  { id: 'boss', name: 'Boss Slayer', how: 'Defeat 10 bosses', goal: 10, now: (t, r) => t.bosses + r.bosses },
  { id: 'legend', name: 'Market Legend', how: 'Reach level 20', goal: 20, now: (t, r, s) => levelOf(s.xp).level },
  { id: 'perfect', name: 'Perfect Round', how: 'Finish a round: 40 fruit, no misses, no bombs', goal: 1, now: (t) => t.perfect },
  { id: 'duel', name: 'Duelist', how: 'Win an online battle', goal: 1, now: (t, r, s) => s.duels.won },
  { id: 'dare', name: 'Challenge Accepted', how: 'Complete 10 challenges', goal: 10, now: (t, r, s) => s.dares },
];
export const AWARD_COINS = 25;

/** The figures of one round, filled in while it is played. */
export const newRound = (mode) => ({ mode, cuts: 0, score: 0, secs: 0, combo: 0, longest: 0, crits: 0, dodged: 0, hits: 0, missed: 0, frenzies: 0, bosses: 0, crownSecs: 0, crownBest: 0, tier: 0, rares: { golden: 0, rainbow: 0, diamond: 0 }, kinds: {} });
const fresh = () => ({
  v: 1, name: '', xp: 0, coins: 0, dares: 0, awards: {}, own: {}, wear: {}, day: { date: '', done: [] }, kinds: {}, modes: {}, duels: { won: 0, lost: 0, tied: 0 }, duo: { names: ['', ''], faces: [0, 1], best: 1 },
  total: { rounds: 0, secs: 0, score: 0, best: 0, bestMode: '', cuts: 0, combo: 0, longest: 0, dodged: 0, golden: 0, rainbow: 0, diamond: 0, frenzies: 0, bosses: 0, crownSecs: 0, perfect: 0 },
});
/** Fill the gaps of an older or damaged save, and never let a wrong kind of value in. */
function merge(base, old) { if (!old || typeof old !== 'object') return base; for (const k in base) { const b = base[k], o = old[k]; if (o === undefined || o === null) continue; if (Array.isArray(b)) { if (Array.isArray(o)) base[k] = o; } else if (typeof b === 'object') base[k] = Object.keys(b).length ? merge(b, o) : typeof o === 'object' ? { ...o } : b; else if (typeof b === typeof o && (typeof o !== 'number' || (Number.isFinite(o) && o >= 0))) base[k] = o; } return base; }

export class Progress {
  constructor(box = localStorage) { this.box = box; this.onAward = this.onWear = null; let old = null; try { old = JSON.parse(box.getItem(KEY)); } catch { /* start again */ } this.data = merge(fresh(), old); this.idle = newRound(''); this.round = this.idle; }
  /** A browser that keeps nothing (a private window) still plays; it only forgets. */
  save() { try { this.box.setItem(KEY, JSON.stringify(this.data)); } catch { /* full or blocked */ } }
  get level() { return levelOf(this.data.xp).level; }

  /* ---------- a round ---------- */
  begin(mode) { this.round = newRound(mode); }
  /** Anything new to be proud of? Cheap enough to ask after every slice. */
  check() {
    const { data: s } = this, won = []; for (const a of AWARDS) if (!s.awards[a.id] && a.now(s.total, this.round, s) >= a.goal) { s.awards[a.id] = Date.now(); s.coins += AWARD_COINS; won.push(a); }
    if (won.length) { this.save(); for (const a of won) this.onAward?.(a); } return won;
  }
  /** The round is over: add it up. Returns what it brought. */
  finish(extra = 0) {
    const { data: s, round: r } = this, t = s.total, before = levelOf(s.xp), start = s.xp; if (r === this.idle) return null;
    t.rounds++; t.secs += Math.round(r.secs); t.score += r.score; if (r.score > t.best && r.mode !== 'duo') { // two people made that one
      t.best = r.score; t.bestMode = r.mode; } t.cuts += r.cuts; t.combo = Math.max(t.combo, r.combo); t.longest = Math.max(t.longest, r.longest); t.dodged += r.dodged; for (const k in r.rares) t[k] += r.rares[k];
    t.frenzies += r.frenzies; t.bosses += r.bosses; t.crownSecs = Math.max(t.crownSecs, Math.floor(r.crownBest)); if (r.cuts >= 40 && !r.missed && !r.hits) t.perfect++; for (const k in r.kinds) s.kinds[k] = (s.kinds[k] || 0) + r.kinds[k]; s.modes[r.mode] = (s.modes[r.mode] || 0) + 1;
    const xp = Math.min(500, Math.round(10 + r.cuts + Math.min(r.score, r.cuts * 4 + r.bosses * 60) * 0.4)) , // the big bonuses of Fruit Rush don't race through the levels
      coins = Math.min(60, Math.floor(r.score / 8)) + r.rares.golden + r.rares.diamond * 3 + extra; s.xp += xp; s.coins += coins; this.round = this.idle;
    const after = levelOf(s.xp), ups = []; for (let l = before.level + 1; l <= after.level; l++) { s.coins += LEVEL_COINS; ups.push({ level: l, goods: this.unlock(l), rank: RANKS.find(([q]) => q === l)?.[1] }); }
    const awards = this.check(); this.save(); return { xp, coins, start, before, after, ups, awards };
  }
  duel(result) { this.data.duels[result]++; this.check(); this.save(); }

  /* ---------- the shop ---------- */
  /** Things that come with a level, or with a number of finished challenges. */
  unlock(level) { const got = []; for (const slot in GOODS) for (const g of GOODS[slot]) if (g.level === level) { this.own(slot, g.id); got.push({ slot, ...g }); } return got; }
  own(slot, id) { const o = (this.data.own[slot] ||= []); if (!o.includes(id)) o.push(id); }
  owns(slot, g) { return !!g.free || (g.level && this.level >= g.level) || (g.dares && this.data.dares >= g.dares) || !!this.data.own[slot]?.includes(g.id); }
  /** 'on', 'own', 'buy', 'poor' (not enough coins yet) or 'locked'. */
  state(slot, g) { if (this.owns(slot, g)) return this.worn(slot).id === g.id ? 'on' : 'own'; if (!g.price) return 'locked'; return this.data.coins >= g.price ? 'buy' : 'poor'; }
  worn(slot) { const g = GOODS[slot].find((q) => q.id === this.data.wear[slot]); return g && this.owns(slot, g) ? g : GOODS[slot][0]; }
  wear(slot, id) { const g = GOODS[slot].find((q) => q.id === id); if (!g || !this.owns(slot, g)) return false; this.data.wear[slot] = id; this.save(); this.onWear?.(slot, g); return true; }
  buy(slot, id) { const g = GOODS[slot].find((q) => q.id === id); if (!g || this.state(slot, g) !== 'buy') return false; this.data.coins -= g.price; this.own(slot, id); this.save(); return true; }

  /* ---------- figures for the pages ---------- */
  get favourite() { return Object.entries(this.data.modes).sort((a, b) => b[1] - a[1])[0]?.[0] || ''; }
  get topKind() { return Object.entries(this.data.kinds).sort((a, b) => b[1] - a[1])[0] || null; }
  get winRate() { const { won, lost, tied } = this.data.duels, n = won + lost + tied; return n ? Math.round((won / n) * 100) : null; }
}
