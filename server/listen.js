// Joins the rooms to real WebSockets. Used by api/battle.js on Vercel and by dev.mjs on any other computer.
//
// Vercel may run several copies of this server and sends every new line to any of them, so two friends can end up in different copies.
// A copy that doesn't know a room therefore looks for it: it knocks at the front door again and again (about 30 ms each time) until the
// copy with the room answers, and from then on passes everything between that copy and the player. No database needed.
import http from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';
import WebSocket, { WebSocketServer } from 'ws';
import { Rooms } from './rooms.js';
import { cleanCode } from '../src/battle-rules.js';

const ROUNDS = 12, DOORS = 4, PATIENCE = 1500, BUSY = 6; // knocks: rounds, how many at once, how long to wait for one, and searches at the same time

/** Look for the copy of the server that has this room. Returns an open line to it, or null. */
async function find(door, code, self) {
  for (let i = 0; i < ROUNDS; i++) {
    const all = [], found = await Promise.any(Array.from({ length: DOORS }, () => new Promise((ok, no) => {
      const w = new WebSocket(`${door}?find=${code}&from=${self}`, { handshakeTimeout: PATIENCE, perMessageDeflate: false }), stop = setTimeout(() => { w.terminate(); no(); }, PATIENCE);
      all.push(w); w.once('message', (d) => { clearTimeout(stop); if (d.toString() === 'here') ok(w); else { w.close(); no(); } }); w.on('error', () => { clearTimeout(stop); no(); }); w.once('close', () => { clearTimeout(stop); no(); });
    }))).catch(() => null); for (const w of all) if (w !== found) w.terminate(); if (found) return found;
  }
  return null;
}

/** `door`: the public address of this server when there may be more than one copy of it, given the request. */
export function battleServer({ page = null, door = null } = {}) {
  const name = randomBytes(3).toString('hex'), rooms = new Rooms({ name, random: () => randomInt(2 ** 47) / 2 ** 47 }); let clock = null, searching = 0;
  const server = http.createServer((q, a) => { if (page && page(q, a)) return; a.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); a.end(JSON.stringify({ game: 'fruit battle', on: name, region: process.env.VERCEL_REGION, up: Math.round(process.uptime()), rooms: rooms.rooms.size })); });
  const wss = new WebSocketServer({ server, maxPayload: 16384, perMessageDeflate: false }), shut = (ws) => { try { ws.close(); } catch { /* it is gone already */ } setTimeout(() => ws.terminate(), 1500).unref(); };
  wss.on('connection', (ws, req) => {
    const ask = new URL(req.url, 'http://x').searchParams.get('find'); let there = null, line = null, waiting = null; ws.on('error', () => ws.terminate());
    if (ask !== null) { if (!rooms.rooms.has(cleanCode(ask))) { ws.send('none'); shut(ws); return; } ws.send('here'); }
    const here = () => { line = rooms.connect((text) => { if (ws.readyState === 1) ws.send(text); }, () => shut(ws)); clock ||= setInterval(() => { rooms.tick(); if (!rooms.lines.size && !rooms.rooms.size) { clearInterval(clock); clock = null; } }, 200); };
    /** The room is not in this copy: hand the player on to the one that has it. */
    const pass = async (text, code) => {
      waiting = [text]; searching++; const w = await find(door(req), code, name).finally(() => { searching--; }); const held = waiting; waiting = null; if (ws.readyState !== 1) { w?.close(); return; } if (!w) { for (const q of held) line.message(q); return; }
      line.quiet(); there = w; w.on('message', (d) => { if (ws.readyState === 1) ws.send(d.toString()); }); w.on('close', () => shut(ws)); w.on('error', () => w.terminate()); for (const q of held) w.send(q);
    };
    here(); ws.on('message', (data, binary) => {
      if (binary) return; const text = data.toString(); if (there) { if (there.readyState === 1) there.send(text); return; } if (waiting) { if (waiting.length < 50) waiting.push(text); return; }
      if (door && ask === null && searching < BUSY && text.length < 300) { let m = null; try { m = JSON.parse(text); } catch { /* not ours */ } const code = m && (m.k === 'join' || m.k === 'back') && cleanCode(m.code); if (code && code.length === 5 && !line.player && !rooms.rooms.has(code)) { pass(text, code); return; } }
      line.message(text);
    }); ws.on('close', () => { line.end(); there?.close(); });
  });
  return Object.assign(server, { rooms });
}
