// How much work this device gets. A weak laptop or a phone that is asked for everything at once has no time left for the camera: the picture stutters, or stops.
// 0: everything, for a normal computer. 1: lighter, the hand models rest half of the time. 2: only what the game needs.
const { userAgent: UA = '', maxTouchPoints = 0, hardwareConcurrency: CORES = 4, deviceMemory: MEMORY = 8 } = navigator;
export const IPHONE = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && maxTouchPoints > 1); // an iPad says it is a Mac
export const PHONE = IPHONE || /Android|Mobi/.test(UA);
/** Opened inside another app (from a chat or a story), where the camera is often blocked. */
export const INSIDE = /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Bytedance|Snapchat|Line\/|Twitter|LinkedInApp|; wv\)/.test(UA);

const WINDOW = 2000, CALM = 3500; // judge every two seconds, and not while something big is loading
const SLOW = [220, 450]; // ms for one look at an empty picture, measured while the game loads (a normal computer: 40 to 130)

export class Pace {
  /** `soft`: no graphics card. onChange(level) when the device turns out to be slower than it looked. */
  constructor(soft, onChange) { this.onChange = onChange; this.level = !IPHONE && (CORES <= 2 || MEMORY <= 2) ? 2 : soft || PHONE || CORES <= 4 || MEMORY < 4 ? 1 : 0; this.guess = this.level; this.good = 0; this.verdicts = []; this.from = Infinity; this.clear(); }
  clear() { this.screens = this.shots = this.stalls = this.gaps = 0; }
  set(level) { level = Math.min(2, level); if (this.fixed || level <= this.level) return; this.move(level); }
  move(level) { this.level = level; this.verdicts = []; this.good = 0; this.rest(); this.onChange(level); }
  /** It was only busy with something else for a while: back up, one time, and not in the middle of a round. */
  better() { this.back = true; this.move(this.level - 1); }
  /** The speed test that the hand model takes right after loading. */
  probe(ms) { this.speed = ms; if (ms > SLOW[0]) this.set(ms > SLOW[1] ? 2 : 1); }
  /** Do not judge for a while. */
  rest(ms = CALM) { this.from = Math.max(this.from === Infinity ? 0 : this.from, performance.now() + ms); this.clear(); }
  /** One camera picture arrived. */
  shot(now) { if (this.lastShot && now - this.lastShot > 260) this.gaps++; this.lastShot = now; this.shots++; }
  /** One turn of the screen. `ms`: how long the hand model takes now. */
  turn(now, ms) {
    if (this.last && now - this.last > 130) this.stalls++; this.last = now; this.screens++; if (now < this.from) { this.clear(); this.end = now + WINDOW; return; } if (now < this.end) return;
    const fps = this.screens / ((WINDOW + now - this.end) / 1000), bad = this.gaps > 1 || this.stalls > 2 || fps < 24 || ms > (this.level ? 450 : 330); this.end = now + WINDOW; this.clear();
    this.verdicts = [...this.verdicts.slice(-2), bad]; if (this.verdicts.filter(Boolean).length > 1) { this.set(this.level + 1); return; }
    this.good = !bad && fps > 45 && ms > 0 && ms < 150 ? this.good + 1 : 0; if (this.level > this.guess && !this.fixed && !this.back && this.good > 3 && this.idle?.()) this.better();
  }
}
