// The ways to play alone. Each mode is a small list of settings plus the function that throws its fruit; game.js does everything they have in common.
import { FRUITS } from './fruits.js';
import { clamp, mix, pick, rand } from './paint.js';

/**
 * lives, secs   a round ends when one of them runs out (0 = does not count)      up      the clock counts up instead
 * crits, king, pom, fever, powers   which extras can turn up                     best    keep a personal best
 * pace(g)       how fast time runs     rate(g)  how fast fruit flies on the same path     gap(g)  seconds between waves
 * wave(g)       throws the next fruit; may return how long to wait after it      tick(g, real)  every frame       bomb(g)  lives a bomb costs (left out = the round is over)
 */
export const MODES = {
  classic: { name: 'Classic', fruit: 'watermelon', ready: 'ready?', lives: 3, crits: true, king: true, pom: true, fever: true, powers: true, best: true, pace: (g) => 1 + 0.16 * clamp(g.time / 120), gap: (g) => mix(1, 0.4, clamp(g.time / 80)), wave: classicWave },
  zen: { name: 'Zen', fruit: 'redApple', ready: '90 seconds', secs: 90, fever: true, powers: true, best: true, gap: () => 0.35, wave: zenWave },
  time: { name: 'Time Attack', fruit: 'orange', ready: '60 seconds', secs: 60, crits: true, fever: true, powers: true, best: true, rate: (g) => 1 + 0.5 * clamp(g.time / 55), gap: (g) => mix(0.3, -0.35, clamp(g.time / 50)), wave: timeWave },
  survival: { name: 'Survival', fruit: 'coconut', ready: '3 lives', lives: 3, up: true, crits: true, fever: true, powers: true, best: true, rate: (g) => 1 + 0.075 * Math.min(9, g.stageNo - 1), gap: (g) => Math.max(-0.1, 1 - 0.13 * g.stageNo), wave: survivalWave, tick: survivalTick, bomb: (g) => bombCost(g.stageNo) },
  rush: { name: 'Fruit Rush', fruit: 'strawberry', ready: '30 seconds', secs: 30, best: true, frenzy: true, toss: 0.13, combo: 3, window: 0.6 },
  boss: { name: 'Boss Rush', fruit: 'cub', ready: '4 bosses', lives: 3, up: true, best: true, boss: true, gap: () => 0.8, wave: bossWave, tick: (g, real) => g.boss.tick(real), bomb: () => 1 },
  challenge: { name: 'Challenge', fruit: 'kiwi', gap: (g) => (g.dare.c.type === 'clean' ? 0.7 : 0.35), wave: (g) => DARES[g.dare.c.type](g) },
};
/** What a mode is called, also for the two modes that are played against somebody. */
export const modeName = (m) => MODES[m]?.name || { battle: 'Online Battle', duo: 'Local Battle' }[m] || m;

const several = (g, n, step, one) => { let rare = false; for (let i = 0; i < n; i++) if (g.fruit(i * step, one)) rare = true; return rare; };

function classicWave(g) {
  const lvl = clamp(g.time / 80); if (g.pace >= g.nextPom) { g.nextPom = g.pace + 70 + rand(40); const s = pick([-1, 1]); g.spawn('pomegranate', { x: s * (g.view.hw + 1.6), y: -0.6, vx: -s * g.view.hw * 0.62, vy: 6.2, gravity: 0.42, live: true, special: true }); g.sound.toss(); return; }
  const n = Math.min(5, 1 + Math.floor(rand() * (1.4 + lvl * 4.2))), step = Math.random() < 0.45 ? rand(0.18, 0.5) : 0.05; if (several(g, n, step)) return; // a rare fruit never flies next to a bomb
  if (g.time > 9 && Math.random() < 0.28 + lvl * 0.34) g.launch('bomb', rand(0, 0.7)); if (lvl > 0.75 && Math.random() < 0.3) g.launch('bomb', rand(0.4, 1.1));
}
function zenWave(g) { const n = 2 + Math.floor(rand() * 4.2), step = Math.random() < 0.4 ? rand(0.12, 0.3) : 0.04, one = Math.random() < 0.16 && pick(FRUITS); several(g, n, step, one || undefined); }
function timeWave(g) { const k = clamp(g.time / 55), n = 2 + Math.floor(rand() * (2.4 + k * 3)), step = Math.random() < 0.5 ? rand(0.08, 0.24) : 0.04; several(g, n, step); }

/* ---------- Survival ---------- */
const STAGE = 18; // seconds per level
export const bombCost = (stage) => (stage < 4 ? 1 : stage < 7 ? 2 : 3);
function survivalTick(g) {
  const n = 1 + Math.floor(g.time / STAGE); if (n === g.stageNo) return; const worse = bombCost(n) > bombCost(g.stageNo); g.stageNo = n; g.ui.goal(`level ${n}`, true); g.sound.heat(1); g.shake = 0.2;
  g.fx.banner(worse ? `BOMBS NOW COST ${bombCost(n)} LIVES` : `LEVEL ${n}`, worse ? 0.95 : 1.2, worse ? 'yellow' : 'white', 1.4);
}
function survivalWave(g) {
  const s = g.stageNo, n = Math.min(7, 1 + Math.floor(rand() * (1.7 + s * 0.6))), step = Math.random() < 0.45 ? rand(0.14, 0.4) : 0.05; if (several(g, n, step)) return;
  // from level 5 some bombs are big, from level 7 they come in twos and threes
  const bomb = () => g.launch('bomb', rand(0, 0.8), { rate: MODES.survival.rate(g), scale: s >= 5 && Math.random() < 0.45 ? 1.4 : 1 }); if (Math.random() < Math.min(0.85, 0.16 + s * 0.09)) bomb(); if (s >= 4 && Math.random() < 0.3) bomb(); if (s >= 7 && Math.random() < 0.4) bomb();
}

/* ---------- Boss Rush: a fruit now and then at the sides, for points ---------- */
function bossWave(g) { if (!g.boss.here) return 0.5; const x = pick([-1, 1]) * rand(0.66, 0.84) * g.view.hw; g.launch(pick(FRUITS), 0.05, { x, to: x, free: true }); return 1.9; }

/* ---------- challenges ---------- */
const SMALL = FRUITS.filter((k) => !['watermelon', 'pineapple', 'banana', 'coconut'].includes(k));
const DARES = {
  clean: (g) => { const n = 1 + Math.floor(rand() * 2.6); for (let i = 0; i < n; i++) g.launch(pick(FRUITS), i * rand(0.12, 0.4)); },
  /** A whole row rises together, so one long swipe can take it all. */
  combo: (g) => { if (Math.random() < 0.25) { zenWave(g); return; } const n = g.dare.c.n + 2 + Math.floor(rand(2)), high = rand(0.62, 0.8), kind = Math.random() < 0.4 && pick(SMALL), w = Math.min(0.82, (n * 0.62) / g.view.hw) * g.view.hw; for (let i = 0; i < n; i++) { const x = mix(-w, w, i / (n - 1)); g.launch(kind || pick(SMALL), 0.05, { x, to: x, peak: high + rand(-0.02, 0.02), free: true }); } return 1.1; },
  score: zenWave,
  only: (g) => { const { kind } = g.dare.c, rest = FRUITS.filter((k) => k !== kind), n = 2 + Math.floor(rand() * 3); for (let i = 0; i < n; i++) g.launch(Math.random() < 0.5 ? kind : pick(rest), i * rand(0.1, 0.3), { free: true }); },
  bombs: (g) => { const n = 2 + Math.floor(rand() * 2.5), k = clamp(g.time / 45); for (let i = 0; i < n; i++) g.launch(pick(FRUITS), i * rand(0.05, 0.3), { free: true }); for (let i = 0; i < 1 + Math.floor(rand() * (1.2 + k * 1.6)); i++) g.launch('bomb', rand(0, 0.8)); },
};
