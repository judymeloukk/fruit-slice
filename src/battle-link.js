// The line to the battle server. It carries what was sliced and when, never a picture, and it mends itself: slices wait here until the server has them.
import { cleanCode } from './battle-rules.js';

export const SITE = 'https://fruit-slice-seven.vercel.app';
const home = /^https?:$/.test(location.protocol) ? location.origin : SITE;
export const serverUrl = () => (__DEBUG__ && window.__battle) || home.replace(/^http/, 'ws') + '/api/battle';
export const inviteUrl = (code) => `${home}/#${code}`;
const DEAD = 7000, SLOW = 4000, OPENING = 25000, OLD = 120000; // no answer for so long: the line is dead. A line this old is swapped for a new one between matches, because the server's lines live five minutes
const KEY = 'fs.room', store = { get: () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }, set: (v) => { try { if (v) sessionStorage.setItem(KEY, JSON.stringify(v)); else sessionStorage.removeItem(KEY); } catch { /* private window */ } } };

export class Link {
  /** hear(kind, message) gets everything the server says, and 'line' when the state of the line changes. */
  constructor(hear) { this.hear = hear; this.state = 'off'; this.seat = null; this.offset = 0; this.ms = 0; this.list = []; this.got = 0; this.sent = 0; this.q = 0; this.round = 0; this.base = 0; this.playing = false; }
  /** The server's clock, as well as we know it. */
  now() { return Date.now() + this.offset; }
  /** The seat this game had before the page was reloaded, if any. */
  static last() { return store.get(); }
  set(state) { if (this.state === state) return; this.state = state; this.hear('line', { state }); }

  make() { this.enter({ k: 'make' }); } join(code) { this.enter({ k: 'join', code: cleanCode(code) }); } rejoin({ code, token }) { this.enter({ k: 'back', code, token, have: 0 }); }
  enter(first) { this.drop(); this.first = first; this.tries = 0; this.samples = []; this.list = []; this.got = this.sent = this.round = 0; this.playing = false; this.set('opening'); this.open(first); clearInterval(this.beat); this.beat = setInterval(() => this.tick(), 1000); }
  /** Forget everything: no room, no line. */
  drop() { clearInterval(this.beat); clearTimeout(this.again); const w = this.ws; this.ws = null; this.seat = null; this.first = null; w?.close(); this.spare?.close(); this.spare = null; store.set(null); this.set('off'); }
  leave() { this.say({ k: 'leave' }); const w = this.ws; this.ws = null; setTimeout(() => w?.close(), 300); this.drop(); }

  open(first, spare = false) {
    let w; try { w = new WebSocket(serverUrl()); } catch (e) { this.fail(e); return; } w.since = w.heard = performance.now(); w.asked = 0; if (spare) this.spare = w; else this.ws = w;
    w.onopen = () => { w.heard = performance.now(); w.send(JSON.stringify(first)); this.ping(w); };
    w.onmessage = ({ data }) => { w.heard = performance.now(); if (w !== this.ws && w !== this.spare) return; let m; try { m = JSON.parse(data); } catch { return; } this.take(m, w); };
    w.onclose = () => { if (w === this.spare) { this.spare = null; return; } if (w === this.ws) this.fail(); }; w.onerror = () => {};
  }
  /** The line broke. With a seat we go on trying; the game plays on meanwhile. */
  fail() {
    this.ws = null; if (!this.first) return; this.tries++; if (!this.seat && this.tries > 5) { this.drop(); this.hear('no', { why: 'line' }); return; } this.set(this.seat ? 'lost' : 'opening');
    clearTimeout(this.again); this.again = setTimeout(() => { if (!this.ws) this.open(this.seat ? this.backNote() : this.first); }, Math.min(3000, 250 * 2 ** Math.min(5, this.tries)));
  }
  backNote() { return { k: 'back', code: this.seat.code, token: this.seat.token, have: 1 }; }

  take(m, w) {
    if (m.k === 'pong') { this.clock(m); return; }
    if (m.k === 'seat') {
      if (w === this.spare) { const old = this.ws; this.ws = w; this.spare = null; clearTimeout(this.again); old?.close(); } this.tries = this.lost = 0; this.seat = { code: m.code, token: m.token, me: m.me }; store.set(this.seat); this.set('on');
      if (m.back) this.sent = Math.min(this.sent, this.got); this.hear('seat', m); return;
    }
    if (m.k === 'no') {
      if (w === this.spare) { this.spare = null; w.close(); return; }
      if (m.why === 'gone' && this.seat) { // the server may only have looked in the wrong place: ask again before giving the room up
        if (++this.lost < 4) { setTimeout(() => this.send(w, this.backNote()), 700 * this.lost); return; } if (this.alone) { this.seat = null; this.first = { k: 'make', want: store.get()?.code }; this.send(w, this.first); return; }
      }
      if (m.why === 'missing' && ++this.tries < 3) { this.send(w, this.first); return; }
      this.drop(); this.hear('no', m); return;
    }
    if (m.k === 'start') { if (m.round !== this.round) { this.round = m.round; this.list = m.log ? [...m.log] : []; this.q = 0; } this.got = m.got; if (m.log) this.base = m.got - m.log.length; else if (!m.got) this.base = 0; this.sent = Math.min(this.total, m.got); this.playing = true; this.hear('start', m); this.flush(); if (this.finished === m.round) this.done(); return; }
    if (m.k === 's') { this.got = Math.max(this.got, m.got); if (m.again) { this.sent = m.got; this.flush(); } m.fresh = m.q === this.q && m.got === this.total; this.hear('s', m); return; }
    if (m.k === 'room') this.alone = m.seats.filter(Boolean).length < 2; if (m.k === 'over') this.playing = false; if (m.k === 'bye') { this.drop(); } this.hear(m.k, m);
  }
  send(w, m) { if (w?.readyState === 1) { w.send(JSON.stringify(m)); return true; } return false; }
  say(m) { return this.send(this.ws, m); }

  /* ---------- clock and care ---------- */
  ping(w = this.ws) { this.send(w, { k: 'ping', c: performance.now(), ms: this.ms }); }
  /** The answer that travelled fastest tells the server's time best. */
  clock({ c, s }) { const t = performance.now(), trip = t - c; this.samples.push({ trip, offset: s + trip / 2 - Date.now() }); if (this.samples.length > 12) this.samples.shift(); this.offset = this.samples.reduce((a, b) => (b.trip < a.trip ? b : a)).offset; this.ms = Math.round(this.ms ? this.ms * 0.6 + trip * 0.4 : trip); this.hear('line', { state: this.state }); }
  tick() {
    const w = this.ws, t = performance.now(); if (!w) return; if (t - w.heard > (w.readyState === 0 ? OPENING : DEAD)) { this.ws = null; w.onclose = null; w.close(); this.fail(); return; } this.ping();
    // on a very slow line opening takes long and may get stuck, so a second try sets out beside the first; whichever arrives is the line
    if (this.spare && t - this.spare.heard > OPENING) { const q = this.spare; this.spare = null; q.close(); } if (this.seat && !this.spare && w.readyState === 0 && t - w.since > SLOW) this.open(this.backNote(), true);
    if (this.seat && !this.playing && !this.spare && w.readyState === 1 && t - w.since > OLD) this.open(this.backNote(), true); if (this.playing) this.flush();
  }

  /* ---------- slices ---------- */
  get total() { return this.base + this.list.length; }
  event(e) { this.list.push(e); this.flush(); }
  /** Send what the server doesn't have yet. t = nothing else happened up to then. */
  flush(t) { if (this.state !== 'on' || !this.playing || (this.sent >= this.total && t === undefined)) return; const from = this.sent; if (this.say({ k: 'e', from, round: this.round, q: ++this.q, list: this.list.slice(from - this.base), ...(t !== undefined && { t }) })) this.sent = this.total; }
  done() { this.finished = this.round; this.flush(); this.say({ k: 'done', n: this.total }); }
}
