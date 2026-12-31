// The Fruit Frenzy meter: fills as you slice, speeds the round up on the way, and pays out in five wild seconds.
import { STAR, pick, rand } from './fx.js';
import { FRUITS } from './fruits.js';
import { RAINBOW } from './theme.js';

const FULL = 60, SECONDS = 5, BONUS = 2, EVERY = 0.19;

export class Fever {
  constructor(game) { this.g = game; this.heat = 0; this.left = 0; }
  reset() { this.heat = 0; this.left = 0; this.won = 0; this.tossIn = 0; this.g.fx.rainbow = false; this.g.ui.heat(0, false); }
  get on() { return this.left > 0; }
  /** From half full, fruit flies a little faster (same path, less time). */
  get speed() { return this.heat >= 0.5 && !this.on ? 1.12 : 1; }
  /** From three quarters, the next fruit comes sooner. */
  get rush() { return this.heat >= 0.75 && !this.on; }

  charge(n) { if (this.on || !this.g.M.fever || this.g.state !== 'play') return; const was = this.heat; this.heat = Math.min(1, this.heat + n / FULL); this.g.ui.heat(this.heat, false); for (const s of [0.5, 0.75]) if (was < s && this.heat >= s) this.g.sound.heat(s); }
  /** Every sliced fruit comes through here: it fills the meter, or earns the bonus while the frenzy is on. */
  slice(x, y) {
    if (!this.on) { this.charge(1); return; } this.won += this.g.add(BONUS, 0);
    for (let i = 0; i < 5; i++) this.g.fx.dots.add({ kind: STAR, x, y, vx: rand(-6, 6), vy: rand(-3, 8), size: rand(0.3, 0.7), color: pick(RAINBOW), life: rand(0.3, 0.6), g: 0.7 });
  }
  /** Never on top of another big moment: a full meter waits for its turn. */
  tick(real, clear) {
    const { g } = this; if (!this.on) { if (this.heat >= 1 && clear) this.start(); return; }
    this.left = Math.max(0, this.left - real); g.ui.heat(this.left / this.span, true); if (!this.left) { this.stop(); return; }
    if ((this.tossIn -= real) <= 0 && this.left > 0.5) { this.tossIn = g.M.toss || EVERY; if (g.M.frenzy) this.storm(); else g.launch(pick(FRUITS), 0, { free: true }); g.sound.toss(); }
  }
  /** Fruit Rush is one long frenzy: fruit from below and from both sides, rare ones too. */
  storm() { const { g } = this, hw = g.view.hw; if (Math.random() < 0.3) { const s = pick([-1, 1]); g.spawn(pick(FRUITS), { x: s * (hw + 1.2), y: rand(-3.6, -1), vx: -s * rand(0.35, 0.85) * hw, vy: rand(6.4, 9.4), live: true, free: true }); } else g.fruit(0, undefined, { free: true, rate: 1.12 }); }
  start(secs = SECONDS) {
    const { g } = this; this.left = this.span = secs; if (!g.M.frenzy) g.save.round.frenzies++; this.won = 0; this.tossIn = 0.35; g.fx.rainbow = true; g.sound.fever(); g.shake = 0.45; g.fx.flash('255,213,43', 0.55); g.fx.banner('FRUIT FRENZY!', 1.4, 'yellow', 1.5); g.photos.want(55, 'FRUIT FRENZY', 1.4);
    for (const f of [...g.fruits]) if (f.kind === 'bomb') g.puff(f); else f.free = true; // nothing can go wrong while it lasts
    g.ui.heat(1, true);
  }
  stop() { const { g } = this; this.heat = 0; this.left = 0; g.fx.rainbow = false; g.ui.heat(0, false); g.sound.feverEnd(); g.waveIn = 0.9; if (this.won) g.fx.tag(`+${this.won}`, 'frenzy bonus', 0, 0.6, { size: 4.6, life: 1.4 }); }
}
