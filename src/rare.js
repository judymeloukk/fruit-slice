// Rare market fruit: what each kind is worth, and when one turns up.
import { RAINBOW } from './theme.js';

export const RARE = {
  golden: { points: 5, tag: '5×', name: 'golden!', photo: 'GOLDEN SLICE', worth: 42, spark: ['#ffc21c', '#ffffff'] },
  rainbow: { points: 1, tag: '3×', photo: 'RAINBOW TIME', worth: 48, spark: RAINBOW },
  diamond: { points: 50, tag: '+50', name: 'diamond!', photo: 'DIAMOND SLICE', worth: 95, spark: ['#8adfff', '#ffffff'] },
};
const HAND = ['golden', 'golden', 'golden', 'golden', 'rainbow', 'rainbow', 'diamond'];
const REST = 8, SURE = 40; // never two close together, never a long dry spell

/** Deals rare fruit like shuffled cards: you can't tell when, but over time everybody gets the same share. */
export class RareDeck {
  constructor(random = Math.random) { this.random = random; this.cards = []; this.newRound(); }
  newRound() { this.since = 3; }
  /** Ask once for every ordinary fruit. Returns a kind of rare fruit, or null most of the time. */
  draw() {
    const n = ++this.since; if (n < REST || (n < SURE && this.random() > 0.02 + (n - REST) * 0.006)) return null; this.since = 0;
    if (!this.cards.length) { this.cards = [...HAND]; for (let i = this.cards.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]]; } }
    return this.cards.pop();
  }
}
