// The pages of Fruit Battle: room code, who is here, the other player's score, the state of the line, and the winner.
import { drawFruit } from './art.js';
import { WHITE, blob, box, scribble, stroke, write } from './doodle.js';
import { drawCrownIcon, putCrown, RECORD } from './crowns.js';
import { lump, paint, rough } from './hud.js';
import { CODE, cleanCode } from './battle-rules.js';
import { inviteUrl } from './battle-link.js';

const $ = (id) => document.getElementById(id), WHO = [{ fruit: 'strawberry', color: '#f53b4c' }, { fruit: 'plum', color: '#8f43c4' }], LEAD = ['#f53b4c', '#b06bea'];
const again = (e, name) => { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); };

export class BattleUi {
  constructor(battle) {
    this.b = battle; this.typed = ''; this.wants = false; this.count = 0; const seats = document.querySelectorAll('#battle .seat');
    this.seat = [...seats].map((e, i) => { rough(e, { amp: 8, seed: 5 + i }); return { e, face: e.querySelector('canvas'), you: e.querySelector('em'), points: e.querySelector('strong'), state: e.querySelector('span'), more: e.querySelector('small') }; }); this.seat.forEach((s, i) => this.face(i));
    rough($('b-room'), { amp: 9, seed: 3 }); rough($('b-type'), { amp: 9, seed: 8 }); lump($('b-share'), 4); lump($('b-join'), 6);
    $('b-share').onclick = $('b-more').onclick = () => this.share(); $('b-leave').onclick = () => (this.view === 'type' ? this.b.open() : this.b.leave());
    $('b-type').onsubmit = (e) => { e.preventDefault(); const code = cleanCode($('b-input').value); if (code.length < CODE) { this.say(`A room code has ${CODE} letters and numbers.`); again($('b-type'), 'no'); return; } this.typed = code; this.b.join(code); };
    $('b-input').oninput = (e) => { e.target.value = cleanCode(e.target.value); this.say(''); };
  }
  show(view) {
    this.view = view; $('battle').dataset.view = view; this.wants = false; this.say(''); $('b-title').textContent = { door: 'fruit battle', versus: 'ready to battle?' }[view] || ''; $('b-title').className = ''; $('b-leave').textContent = view === 'type' ? 'Back' : 'Leave room';
    if (view === 'wait') this.code(null); if (view === 'versus' || view === 'wait') this.seat.forEach((s, i) => { s.points.textContent = s.more.textContent = s.state.textContent = ''; s.you.hidden = true; s.e.className = 'seat p' + (i + 1); this.face(i); }); this.line();
  }
  say(text) { $('b-say').textContent = text; }

  /* ---------- the room ---------- */
  code(code) { const e = $('b-code'); e.textContent = code || '· · · · ·'; e.setAttribute('aria-label', code ? 'Room code ' + [...code].join(' ') : ''); $('b-share').disabled = !code; $('b-share').textContent = 'Share room code'; $('b-wait').textContent = code ? 'Waiting for your friend…' : 'Opening the room…'; this.shown = code;
    this.seat.forEach((s, i) => { const mine = !!code && i === this.b.me; s.you.hidden = !mine; this.face(i, 0, !mine); s.e.classList.toggle('empty', !mine); }); }
  /** Something is on its way: say what. */
  busy(text) { $('b-wait').textContent = text; }
  ask(code) { const e = $('b-input'); e.value = code || ''; setTimeout(() => e.focus(), 60); }
  /** Send the code to a friend: the computer's own share window if there is one, otherwise it is copied. */
  async share() {
    const code = this.shown || this.b.link.seat?.code; if (!code) return; const url = inviteUrl(code), text = `Play Fruit Battle with me! Room code: ${code}`, both = (t) => { $('b-share').textContent = $('b-more').textContent = t; }, done = (t) => { both(t); setTimeout(() => both('Share room code'), 2200); };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: 'Fruit Slice', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); done('Copied! Send it'); } catch { const a = document.createElement('textarea'); a.value = `${text}\n${url}`; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (ok) done('Copied! Send it'); else this.say(url); }
  }

  /* ---------- the two players ---------- */
  /** mood: 0 as always, 1 won, -1 lost. */
  face(i, mood = 0, nobody = false) { paint(this.seat[i].face, 190, 200, (x) => { x.translate(95, 122); if (nobody) { for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI * 2; stroke(x, [[Math.cos(a) * 58, Math.sin(a) * 58 - 6], [Math.cos(a + 0.33) * 58, Math.sin(a + 0.33) * 58 - 6]], WHITE, 7, k, { amp: 0.6 }); } write(x, '?', 0, -8, 92, WHITE, { seed: 2 }); return; } if (mood > 0) x.rotate(-0.08); if (mood < 0) x.rotate(0.2); x.save(); x.scale(1.15, 1.15); drawFruit(x, WHO[i].fruit, 0); x.restore(); if (mood > 0) { x.save(); x.translate(2, -56); x.scale(0.62, 0.62); putCrown(x, RECORD); x.restore(); } if (mood < 0) { for (const [a, b] of [[-14, 22], [24, 26]]) blob(x, [[a, b - 13], [a, b - 13], [a + 7, b + 4], [a, b + 12], [a - 7, b + 4]], '#5cc6f2', a, 0.6); stroke(x, [[-6, 34], [6, 26], [20, 36]], '#17131a', 5, 3); } }); }
  seats() {
    const r = this.b.room, me = this.b.me; if (!r) return; this.seat.forEach((s, i) => {
      const p = r.seats[i]; s.you.hidden = i !== me; if (this.view === 'versus') { s.state.textContent = !p?.on ? 'connecting…' : p.ready ? 'ready!' : i === me ? 'slice the fruit when you are ready' : 'getting ready…'; s.e.classList.toggle('ready', !!p?.ready); }
      if (this.view === 'end') s.state.textContent = !p ? 'left the room' : !p.on ? 'connecting…' : p.ready ? (i === me ? 'waiting for your friend…' : 'wants a rematch!') : '';
    });
  }
  /** The other player, up in the corner. */
  rival(was) {
    const { them, room, me } = this.b, i = 1 - me, e = $('rival'); if (!them) return; e.querySelector('em').textContent = `player ${i + 1}`; $('me').textContent = `you · player ${me + 1}`; const n = e.querySelector('b'); if (n.textContent !== String(them.score)) { n.textContent = them.score; if (was) again(n, 'bump'); }
    const key = `${them.tier}`; if (this.crown !== key) { this.crown = key; const c = $('r-hat'); c.hidden = !them.tier; if (them.tier) drawCrownIcon(c, them.tier, 1); } const p = room?.seats[i], away = !!room && (!p || !p.on); if (away && !this.away) this.b.awaySince = performance.now(); this.away = away; e.classList.toggle('away', away); this.line();
  }
  /** Who is ahead: two colours pushing against each other. */
  lead() {
    const { tally, them, me, g } = this.b, mine = tally ? tally.score : g.score, all = mine + them.score, k = all ? Math.min(0.94, Math.max(0.06, 0.5 + ((mine - them.score) / Math.max(24, all)) * 0.9)) : 0.5, key = Math.round(k * 40) + '|' + me; if (key === this.was) return; this.was = key;
    paint($('m-lead'), 360, 34, (x) => { const W = 344, cut = W * k; scribble(x, 8, 6, cut - 3, 22, 1, LEAD[me], 8, 3); x.save(); x.translate(8 + cut + 3, 0); scribble(x, 0, 6, W - cut - 6, 22, 1, LEAD[1 - me], 8, 5); x.restore(); stroke(x, [[8 + cut, 3], [8 + cut - 1, 31]], WHITE, 5, 2); box(x, 4, 4, 352, 26, WHITE, 3, 7, 0.9); });
  }
  /** The state of the line, always in sight. */
  line() {
    const e = $('wire'), { link, g } = this.b; if (!link) return; const { state, ms } = link, on = g.duel && state !== 'off' && !['door', 'type'].includes(this.view); e.hidden = !on; if (!on) return;
    const away = this.view === 'match' && this.away && state === 'on', left = this.b.patience, slow = ms > 700; e.className = state === 'on' ? (away || slow ? 'slow' : 'on') : 'off';
    e.lastChild.textContent = state === 'lost' ? 'reconnecting… keep slicing' : state === 'opening' ? 'connecting…' : away ? `player ${2 - link.seat.me} lost the line · ${Math.max(0, left)}` : slow ? `slow line · ${ms} ms` : ms ? `connected · ${ms} ms` : 'connected';
  }

  /* ---------- the end ---------- */
  end(m) {
    const { me } = this.b, [p, q] = m.scores.map((s) => s?.score ?? 0), near = Math.abs(p - q) <= Math.max(10, Math.max(p, q) * 0.15), tie = m.winner === null, won = m.winner === me, t = $('b-title'); t.textContent = tie ? 'it’s a tie!' : won ? 'you win!' : m.why === 'left' ? 'match over' : near ? 'so close!' : 'next time!'; t.className = tie ? 'tie' : won ? 'won' : 'lost'; if (m.why === 'left') this.say(won ? 'Your friend left, so this one is yours.' : 'You were away too long.');
    this.seat.forEach((s, i) => { const q = m.scores[i], w = m.winner === i, mood = tie ? 0 : w ? 1 : -1; this.face(i, mood); s.e.className = `seat p${i + 1} ${tie ? 'tie' : w ? 'winner' : 'loser'}`; s.more.textContent = q ? `${q.cuts} fruit · ${q.combo ? `best combo ${q.combo}` : 'no combos'}\n${q.bombs ? `${q.bombs} bomb${q.bombs > 1 ? 's' : ''}, −${q.bombs * 10}` : 'no bombs'}` : ''; this.roll(s.points, q ? q.score : 0); });
  }
  /** Count up to the final score. */
  roll(e, n) { const from = performance.now(), id = ++this.count, step = () => { if (id + 1 < this.count) return; const k = Math.min(1, (performance.now() - from) / 1100); e.textContent = Math.round(n * (1 - (1 - k) ** 3)); if (k < 1) setTimeout(step, 33); }; step(); }
}
