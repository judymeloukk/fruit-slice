// Rooms for two: who is in, are both ready, the one clock, and the score that counts.
// Players only send what they sliced and when. The server checks that against the match plan and adds up the points itself.
// It never sees a camera picture, a name or an address, and it keeps nothing once a room is empty.
import { AWAY, CODE, COUNTDOWN, LENGTH, LETTERS, SETTLE, Tally, cleanCode } from '../src/battle-rules.js';

const SILENT = 9000; // nothing heard for so long: the line is dead even if nobody said so
const EMPTY = 60000, IDLE = 15 * 60000; // a seat in the lobby is kept this long; a room where nothing happens is closed after this
const EARLY = 1000; // how far a player's clock may run ahead of ours; on a bad line it can't be read any better
const MOST = 400, TRIES = 12, BURST = 80; // rooms in one server, wrong codes on one line, messages a second

export class Rooms {
  constructor({ now = Date.now, random = Math.random, name = '' } = {}) { Object.assign(this, { now, random, name }); this.rooms = new Map(); this.lines = new Set(); }
  /** A new line to a player's game. send(text) and hang(up) belong to the socket. */
  connect(send, hang) { const l = new Line(this, send, hang); this.lines.add(l); return l; }
  code() { for (;;) { const c = Array.from({ length: CODE }, () => LETTERS[Math.floor(this.random() * LETTERS.length)]).join(''); if (!this.rooms.has(c)) return c; } }
  token() { return Array.from({ length: 4 }, () => Math.floor(this.random() * 2 ** 32).toString(36)).join(''); }
  /** Call this a few times a second. */
  tick() { const t = this.now(); for (const l of [...this.lines]) if (t - l.heard > SILENT) l.end(); for (const r of [...this.rooms.values()]) r.tick(t); }
}

class Line {
  constructor(all, send, hang) { Object.assign(this, { all, send, hang }); this.heard = all.now(); this.wrong = 0; this.count = 0; this.second = 0; this.player = null; }
  say(m) { this.send(JSON.stringify(m)); }
  message(text) {
    const t = this.all.now(), sec = Math.floor(t / 1000); this.heard = t; if (sec !== this.second) { this.second = sec; this.count = 0; } if (++this.count > BURST) return;
    let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return; const p = this.player, r = p?.room;
    if (m.k === 'ping') { if (p && Number.isFinite(m.ms)) p.ms = Math.max(0, Math.min(9999, Math.round(m.ms))); this.say({ k: 'pong', c: m.c, s: t }); }
    else if (m.k === 'make') this.make(m); else if (m.k === 'join') this.join(m); else if (m.k === 'back') this.back(m);
    else if (!p) return; else if (m.k === 'ready') r.ready(p, m.on !== false); else if (m.k === 'e') r.events(p, m); else if (m.k === 'done') { p.done = Math.min(1e4, m.n | 0); r.tick(t); } else if (m.k === 'leave') { r.leave(p); this.player = null; }
  }
  /** This player went on to another copy of the server; nothing to clean up here. */
  quiet() { this.all.lines.delete(this); }
  no(why) { this.say({ k: 'no', why, on: this.all.name }); if (++this.wrong >= TRIES) this.end(); }
  make(m) {
    if (this.player) return; const { all } = this; if (all.rooms.size >= MOST) { this.no('busy'); return; }
    const want = cleanCode(m.want), code = want.length === CODE && !all.rooms.has(want) ? want : all.code(), r = new Room(all, code); all.rooms.set(code, r); r.sit(this);
  }
  join(m) { if (this.player) return; const r = this.all.rooms.get(cleanCode(m.code)); if (!r) this.no('missing'); else if (r.free < 0) this.no('full'); else r.sit(this); }
  /** The same player again, on a new line. `have` = how many of our answers it still knows about; a game that was reloaded has none and gets everything back. */
  back(m) { const r = this.all.rooms.get(cleanCode(m.code)), p = r?.seats.find((q) => q && q.token === m.token); if (!p) { this.no('gone'); return; } r.back(p, this, m); }
  /** The line is gone; the seat stays for a while. */
  end() { if (!this.all.lines.delete(this)) return; const p = this.player; this.player = null; if (p && p.line === this) { p.line = null; p.away = this.all.now(); p.room.tell(); } this.hang(); }
}

class Room {
  constructor(all, code) { Object.assign(this, { all, code }); this.seats = [null, null]; this.phase = 'lobby'; this.round = 0; this.touched = all.now(); this.last = null; }
  get free() { return this.phase === 'play' ? -1 : this.seats.indexOf(null); }
  get here() { return this.seats.filter(Boolean); }
  other(p) { return this.seats[1 - p.seat]; }
  say(m) { for (const p of this.here) p.line?.say(m); }

  sit(line) {
    const seat = this.free, p = { room: this, seat, token: this.all.token(), line, away: 0, ready: false, ms: 0, tally: null, got: 0, q: 0, log: [], done: -1 }; this.seats[seat] = p; line.player = p; this.touched = this.all.now(); this.last = null; if (this.phase === 'over') this.phase = 'lobby';
    line.say({ k: 'seat', code: this.code, token: p.token, me: seat, on: this.all.name }); this.tell();
  }
  back(p, line, { have = 0 }) {
    const old = p.line; if (line.player && line.player !== p) return; p.line = line; line.player = p; p.away = 0; if (old && old !== line) { old.player = null; old.end(); }
    line.say({ k: 'seat', code: this.code, token: p.token, me: p.seat, on: this.all.name, back: true }); if (this.phase === 'play') { line.say(this.startNote(p, !have)); this.score(p); } else if (this.last) line.say(this.last); this.tell();
  }
  leave(p) { this.seats[p.seat] = null; if (p.line) p.line.player = null; p.line = null; this.touched = this.all.now(); if (this.phase === 'play') this.over('left', p); else if (!this.here.length) this.close(); else { for (const q of this.here) q.ready = false; this.tell('left'); } }
  close(why) { if (why) this.say({ k: 'bye', why }); for (const p of this.here) { if (p.line) p.line.player = null; p.line = null; } this.seats = [null, null]; this.all.rooms.delete(this.code); }

  /** Who is here, for the waiting screen and the connection light. */
  tell(news) { this.say({ k: 'room', phase: this.phase, round: this.round, news, seats: this.seats.map((p) => p && { on: !!p.line, ready: p.ready, ms: p.ms }) }); }
  ready(p, on) { if (this.phase === 'play') return; p.ready = on; this.touched = this.all.now(); this.tell(); if (this.seats.every((q) => q?.ready && q.line)) this.start(); }

  start() {
    this.phase = 'play'; this.round++; this.seed = Math.floor(this.all.random() * 2 ** 32); this.at = this.all.now() + COUNTDOWN; this.last = null;
    for (const p of this.here) { Object.assign(p, { ready: false, tally: new Tally(this.seed), got: 0, q: 0, log: [], done: -1, told: '' }); p.line?.say(this.startNote(p)); } this.tell();
  }
  /** `at` is GO in the server's time; every game turns that into its own. `log` brings a reloaded game back to where it was. */
  startNote(p, log = false) { return { k: 'start', seed: this.seed, at: this.at, round: this.round, got: p.got, ...(log && { log: p.log }) }; }

  /** What a player says it sliced. from = number of the first one, so nothing counts twice after a bad line.
   *  `t` = the player has told us everything up to then, so combos that ended before it can be paid. Our own clock never does that: slices may be stuck in a bad line. */
  events(p, { from, round, list, t: upTo, q: number }) {
    if (Number.isInteger(number)) p.q = number;
    if (this.phase !== 'play' || round !== this.round || !Array.isArray(list) || !Number.isInteger(from) || from > p.got) { if (this.phase === 'play') this.score(p, true, from > p.got); return; }
    const t = this.all.now() - this.at; for (const q of list.slice(p.got - from, p.got - from + 200)) {
      p.got++; if (!Array.isArray(q)) continue; const [type, id, when, pass, hand] = q; if ((type !== 'cut' && type !== 'miss') || !Number.isInteger(id) || when > t + EARLY || when < t - AWAY) continue;
      if (p.tally.event(type, id, when, pass | 0, hand | 0)) p.log.push([type, id, Math.round(when), pass | 0, hand | 0]);
    }
    if (Number.isFinite(upTo) && from + list.length === p.got) p.tally.advance(Math.min(upTo, t + EARLY, LENGTH)); this.score(p);
  }
  /** Both players hear about both scores. */
  score(p, always = false, again = false) { const o = this.other(p), a = p.tally.summary(), b = o?.tally.summary(); if (p.line) p.line.say({ k: 's', got: p.got, q: p.q, ...(again && { again }), you: a, ...(b && { them: b }) }); if (!always && o?.line) this.news(o, a); }
  news(o, them) { const s = `${them.score}|${them.tier}|${them.streak}`; if (o.told === s) return; o.told = s; o.line.say({ k: 's', got: o.got, q: o.q, you: o.tally.summary(), them }); }

  tick(t) {
    if (this.phase === 'play') {
      const now = t - this.at;
      const lost = this.here.filter((p) => p.away && t - p.away > AWAY); if (lost.length === this.here.length && lost.length) { this.close(); return; } if (lost.length) { this.seats[lost[0].seat] = null; this.over('left', lost[0]); return; }
      if (now >= LENGTH && (now > LENGTH + SETTLE * (this.here.every((p) => p.line) ? 4 : 9) || this.here.every((p) => p.done >= 0 && p.got >= p.done))) this.over('time'); return;
    }
    for (const p of this.here) if (p.away && t - p.away > EMPTY) this.leave(p); if (this.here.length && t - this.touched > IDLE) this.close('idle');
  }
  over(why, gone = null) {
    this.phase = 'over'; this.touched = this.all.now(); const all = [0, 1].map((i) => { const p = this.seats[i] || (gone?.seat === i ? gone : null); if (!p) return null; p.tally.finish(); return p.tally.summary(); });
    const winner = gone ? 1 - gone.seat : all[0].score === all[1].score ? null : all[0].score > all[1].score ? 0 : 1; this.last = { k: 'over', why, winner, round: this.round, scores: all }; for (const p of this.here) p.ready = false; this.say(this.last); this.tell();
  }
}
