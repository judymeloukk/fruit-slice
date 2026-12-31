// Three challenges a day, the same for everybody on that day, and what counts as winning one.
import { dice } from './battle-rules.js';

const FRUIT = { strawberry: 'strawberries', orange: 'oranges', banana: 'bananas', kiwi: 'kiwis', lemon: 'lemons', watermelon: 'watermelons', pineapple: 'pineapples', plum: 'plums' };
/** Each kind: `make(roll)` sets its numbers, `text` says what to do, `goal` is what the line at the top shows while playing. */
export const KINDS = {
  clean: { fruit: 'watermelon', make: (roll) => ({ n: [30, 40, 50][Math.floor(roll() * 3)] }), text: (c) => `Slice ${c.n} fruit without missing one`, goal: (c, g) => `${Math.min(c.n, g.streak)} of ${c.n}, no misses` },
  combo: { fruit: 'kiwi', secs: 60, make: (roll) => ({ n: [8, 9, 10][Math.floor(roll() * 3)] }), text: (c) => `Get ${c.n === 8 ? 'an' : 'a'} ${c.n} fruit combo`, goal: (c, g) => `best combo ${g.topCombo} of ${c.n}` },
  score: { fruit: 'pineapple', secs: 60, make: (roll) => ({ n: 100 + 25 * Math.floor(roll() * 5) }), text: (c) => `Score ${c.n} in 60 seconds`, goal: (c, g) => `${Math.min(c.n, g.score)} of ${c.n} points` },
  only: { fruit: 'strawberry', secs: 60, lives: 3, make: (roll) => ({ kind: Object.keys(FRUIT)[Math.floor(roll() * 8)], n: 15 + 5 * Math.floor(roll() * 3) }), text: (c) => `Slice ${c.n} ${FRUIT[c.kind]} and nothing else`, goal: (c, g) => `only ${FRUIT[c.kind]}: ${Math.min(c.n, g.dare.hits)} of ${c.n}` },
  bombs: { fruit: 'coconut', secs: 45, make: (roll) => ({ n: 25 + 5 * Math.floor(roll() * 3) }), text: (c) => `Dodge every bomb for 45 seconds, slice ${c.n} fruit`, goal: (c, g) => `${Math.min(c.n, g.cuts)} of ${c.n} fruit, no bombs` },
};
export const PAY = [40, 60, 80], ALL = 50; // coins for the first, second and third one of a day, and for finishing all three

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The three of a day. The date alone decides, so a reload or another computer shows the same ones. */
export function daily(date = today()) {
  const roll = dice([...date].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7)), left = Object.keys(KINDS), list = [];
  for (let i = 0; i < 3; i++) { const kind = left.splice(Math.floor(roll() * left.length), 1)[0], K = KINDS[kind], c = { id: i, type: kind, ...K.make(roll), pay: PAY[i] }; list.push({ ...c, fruit: c.kind || K.fruit, secs: K.secs || 0, lives: K.lives || 0, text: K.text(c) }); } return list;
}
/** What was already done today; a new day starts empty. */
export function doneToday(save, date = today()) { if (save.day.date !== date) save.day = { date, done: [] }; return save.day.done; }

/** One attempt. The game tells it what happens; `state` turns to 'won' or 'lost'. */
export class Dare {
  constructor(c) { this.c = c; this.state = 'on'; this.hits = 0; this.why = ''; }
  goal(g) { return KINDS[this.c.type].goal(this.c, g); }
  end(state, why = '') { if (this.state === 'on') { this.state = state; this.why = why; } }
  /** A fruit was sliced. Says 'wrong' when it was one to leave alone. */
  cut(f, g) {
    const { c } = this; if (c.type === 'only') { if (f.kind !== c.kind) return 'wrong'; if (++this.hits >= c.n) this.end('won'); }
    if (c.type === 'clean' && g.streak >= c.n) this.end('won'); if (c.type === 'score' && g.score >= c.n) this.end('won'); return '';
  }
  combo(n, g) { const { c } = this; if (c.type === 'combo' && n >= c.n) this.end('won'); if (c.type === 'score' && g.score >= c.n) this.end('won'); }
  miss() { if (this.c.type === 'clean') this.end('lost', 'one got away'); }
  bomb() { this.end('lost', 'you hit a bomb'); }
  /** The clock ran out. */
  time(g) { if (this.c.type === 'bombs' && g.cuts >= this.c.n) this.end('won'); else this.end('lost', this.c.type === 'bombs' ? 'not enough fruit' : 'time ran out'); }
}
/** Write a win down. Returns the coins it pays: nothing the second time. */
export function reward(save, c, date = today()) { const done = doneToday(save, date); if (done.includes(c.id)) return 0; done.push(c.id); save.dares++; return c.pay + (done.length === 3 ? ALL : 0); }
