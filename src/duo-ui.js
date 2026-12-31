// The pages of the two-player battle: who plays, each half's score, and the winner.
import { drawFruit } from './art.js';
import { RECORD, drawCrownIcon, putCrown } from './crowns.js';
import { WHITE, blob, box, stroke, write } from './doodle.js';
import { paint, rough } from './hud.js';
import { TIMED } from './theme.js';

const $ = (id) => document.getElementById(id), again = (e, name) => { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); };
export const FACES = ['strawberry', 'plum', 'orange', 'kiwi', 'lemon', 'redApple', 'pineapple', 'coconut', 'peach', 'lime'];
/** A fruit with a face for a player. mood: 0 as always, 1 won, -1 lost. */
export const avatar = (c, kind, mood = 0) => paint(c, 190, 200, (x) => { x.translate(95, 122); x.rotate(mood > 0 ? -0.08 : mood < 0 ? 0.2 : 0); x.save(); x.scale(1.15, 1.15); drawFruit(x, kind, 0); x.restore(); if (mood > 0) { x.translate(2, -56); x.scale(0.62, 0.62); putCrown(x, RECORD); } if (mood < 0) for (const [a, b] of [[-14, 22], [24, 26]]) blob(x, [[a, b - 13], [a, b - 13], [a + 7, b + 4], [a, b + 12], [a - 7, b + 4]], '#5cc6f2', a, 0.6); });

export class DuoUi {
  constructor(duo) {
    this.d = duo; this.seat = [...document.querySelectorAll('#duo .seat')].map((e, i) => { rough(e, { amp: 8, seed: 15 + i }); const s = { e, who: e.querySelector('.who'), face: e.querySelector('canvas'), name: e.querySelector('input'), title: e.querySelector('b'), points: e.querySelector('strong'), state: e.querySelector('span'), more: e.querySelector('small') };
      s.who.onclick = () => this.change(i); s.name.oninput = () => { this.save.names[i] = s.name.value.trim(); this.d.g.save.save(); }; s.name.onkeydown = (k) => { if (k.key === 'Enter') s.name.blur(); }; return s; });
    this.side = [...document.querySelectorAll('#halves>div')].map((e) => ({ e, name: e.querySelector('em'), points: e.querySelector('b'), crown: e.querySelector('canvas'), buff: e.querySelector('i'), lost: e.querySelector('small') }));
    paint($('d-best').querySelector('canvas'), 300, 84, (x) => box(x, 6, 7, 286, 68, WHITE, 5, 4, 2.2)); $('d-best').onclick = () => { this.save.best = this.save.best === 1 ? 3 : 1; this.d.g.save.save(); this.best(); }; $('d-menu').onclick = () => this.d.g.menu(); $('d-who').onclick = () => this.d.open();
    paint($('d-line'), 60, 900, (x) => { for (let i = 0; i < 17; i++) { const y = 14 + i * 53; if (i === 9 || i === 10) continue; stroke(x, [[30 + (i % 3) - 1, y], [30 - (i % 2) * 2, y + 30]], WHITE, 7, i + 2); } write(x, 'vs', 30, 540, 58, '#ffd52b', { seed: 4 }); });
  }
  get save() { return this.d.save; }
  name(i) { return this.save.names[i] || `player ${i + 1}`; }
  fruit(i) { const f = this.save.faces; return FACES[(Number.isInteger(f[i]) ? f[i] : i) % FACES.length]; }
  /** The next fruit that the other player doesn't have. */
  change(i) { const f = this.save.faces; do f[i] = ((f[i] | 0) + 1) % FACES.length; while (this.fruit(0) === this.fruit(1)); this.d.g.save.save(); this.d.open(); }
  best() { const b = this.save.best > 1, e = $('d-best'); e.setAttribute('aria-pressed', b); e.querySelector('span').textContent = b ? 'best of 3' : '1 round'; }
  show(view) {
    $('duo').dataset.view = view; document.body.classList.toggle('split', true); $('d-title').className = ''; $('d-title').textContent = view === 'setup' ? '2 players, one screen' : ''; $('d-how').textContent = 'Sit side by side. Each player slices on their own half, 90 seconds, most points wins.'; this.best();
    this.seat.forEach((s, i) => { s.e.className = 'seat p' + (i + 1); s.name.value = this.save.names[i]; s.name.hidden = view !== 'setup'; s.title.hidden = view === 'setup'; s.title.textContent = this.name(i); s.points.textContent = s.more.textContent = ''; s.who.disabled = view !== 'setup'; avatar(s.face, this.fruit(i)); });
    this.side.forEach((s, i) => { s.name.textContent = this.name(i); s.was = null; s.buff.textContent = ''; s.points.textContent = 0; s.crown.hidden = true; s.lost.hidden = true; }); this.waiting();
  }
  waiting() { this.seat.forEach((s, i) => { const on = this.d.ready[i] && $('duo').dataset.view === 'setup'; s.e.classList.toggle('ready', on); s.state.textContent = $('duo').dataset.view !== 'setup' ? '' : on ? 'ready!' : 'slice the fruit to be ready'; }); }

  /* ---------- during the match ---------- */
  points(s, bump) { const o = this.side[s.i], n = s.tally.score; if (o.was === n) return; o.was = n; o.points.textContent = n; if (bump) again(o.points, 'bump'); }
  crown(s) { const c = this.side[s.i].crown; c.hidden = !s.worn; if (s.worn) drawCrownIcon(c, s.worn, 1); }
  buffs(s, t) { const o = this.side[s.i], text = Object.keys(TIMED).filter((k) => s.tally.until[k] > t).map((k) => `${TIMED[k].name.toLowerCase()} ${Math.ceil((s.tally.until[k] - t) / 1000)}`).join('  '); if (o.buff.textContent !== text) o.buff.textContent = text; }
  /** Tell a player that their finger is out of sight. */
  lost(now, on) { this.side.forEach((o, i) => { const gone = on && now - this.d.seen[i] > 1800; if (o.lost.hidden === gone) o.lost.hidden = !gone; }); }

  /* ---------- the end ---------- */
  end({ done, winner, took, scores, wins, round }) {
    const t = $('d-title'), many = this.save.best > 1, who = done ? winner : took, names = [this.name(0), this.name(1)]; t.textContent = who === null ? 'it’s a tie!' : done ? `${names[who]} wins!` : `${names[who]} takes round ${round}`; t.className = who === null ? 'tie' : done ? 'won' : 'part'; $('d-how').textContent = many ? `rounds  ${wins[0]} : ${wins[1]}` : '';
    this.seat.forEach((s, i) => { const q = scores[i], w = who === i, mood = who === null ? 0 : w ? 1 : -1; avatar(s.face, this.fruit(i), done || mood < 1 ? mood : 0); s.e.className = `seat p${i + 1} ${who === null ? 'tie' : w ? 'winner' : 'loser'}`; s.points.textContent = q.score; s.more.textContent = `${q.cuts} fruit · ${q.combo ? `best combo ${q.combo}` : 'no combos'}\n${q.bombs ? `${q.bombs} bomb${q.bombs > 1 ? 's' : ''}, −${q.bombs * 10}` : 'no bombs'}`; });
  }
}
