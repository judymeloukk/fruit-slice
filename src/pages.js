// Everything outside a round that belongs to the player: profile, levels, challenges, awards, shop and figures; plus the news that something was won.
import { drawFruit, ART } from './art.js';
import { AWARDS, AWARD_COINS, LEVEL_COINS, RANKS, levelOf, rankOf, xpFor } from './progress.js';
import { ALL, daily, doneToday } from './challenges.js';
import { GOODS, SLOTS } from './goods.js';
import { FRUITS } from './fruits.js';
import { MODES, modeName } from './modes.js';
import { RECORD, crown } from './crowns.js';
import { INK, WHITE, blob, dot, oval, star, stroke, write } from './doodle.js';
import { TAU } from './paint.js';
import { decorate, heart } from './decor.js';
import { bossFace } from './boss-art.js';
import { Meter, paint, rough } from './hud.js';
import { RAINBOW, still } from './theme.js';
import { best } from './game.js';

const $ = (id) => document.getElementById(id), GOLD = '#ffc21c', DEEP = '#d98a00', RED = '#f53b4c', GREEN = '#1fbf3a';
/** Make an element: `el('p.big', 'text', child…)`. */
const el = (what, ...kids) => { const [tag, ...cls] = what.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' '); e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false)); return e; };
const button = (what, text, fn) => { const b = el('button.' + what, text); b.onclick = fn; return b; };
const draw = (W, H, fn) => paint(document.createElement('canvas'), W, H, fn);
const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min` : `${Math.round(s)} s`);
const FRUIT_NAMES = { greenApple: 'green apple', redApple: 'red apple', passion: 'passion fruit' };
export const coin = (c = document.createElement('canvas')) => paint(c, 44, 44, (x) => { blob(x, oval(19, 19, 4, 22, 22), GOLD, 3, 1); blob(x, star(22, 22, 10, 5, 0.46, 2), DEEP, 2, 0.5); });
const fruit = (kind, size = 100, o = {}) => draw(size, size, (x) => { x.translate(size / 2, size * 0.54); const k = (size * 0.46) / (ART[kind].A * 0.95); x.scale(k, k); drawFruit(x, kind, 0, o); });

/** One little picture per award. */
const MEDALS = {
  first: (x) => drawFruit(x, 'strawberry', 0), combo: (x) => { [[-26, 8], [26, 8], [0, -22]].forEach(([a, b], i) => { x.save(); x.translate(a, b); x.scale(0.52, 0.52); drawFruit(x, ['kiwi', 'orange', 'plum'][i], 0); x.restore(); }); },
  dodger: (x) => { x.scale(0.8, 0.8); drawFruit(x, 'bomb', 0); }, crown: (x) => { const c = crown(2); still(x, c, 0, -64, -62, 128, 110); }, destroyer: (x) => { x.scale(0.8, 0.8); drawFruit(x, 'watermelon', 0); }, golden: (x) => drawFruit(x, 'orange', 0, { rare: 'golden' }),
  frenzy: (x) => RAINBOW.forEach((c, i) => { const r = 54 - i * 8; stroke(x, Array.from({ length: 7 }, (_, j) => { const a = Math.PI + (j / 6) * Math.PI; return [Math.cos(a) * r, 24 + Math.sin(a) * r]; }), c, 8, i + 2); }), boss: (x) => { x.save(); x.scale(0.78, 0.78); drawFruit(x, 'king', 0); x.restore(); still(x, bossFace('king', 0), 0, -48, -36, 96, 77); },
  legend: (x) => { x.translate(0, 8); x.scale(0.75, 0.75); drawFruit(x, 'pineapple', 0); }, perfect: (x) => blob(x, star(0, 0, 58, 5, 0.48, 3), '#ffd52b', 2), duel: (x) => { for (const e of [-1, 1]) { x.save(); x.translate(e * 28, 0); x.rotate(e * 0.12); x.scale(0.62, 0.62); drawFruit(x, e < 0 ? 'strawberry' : 'plum', 0); x.restore(); } }, dare: (x) => stroke(x, [[-38, 4], [-10, 34], [-10, 34], [44, -38]], GREEN, 20, 3, { flick: 0.2 }),
};
export const medal = (id, got = true) => draw(130, 130, (x) => { x.save(); x.translate(65, 68); MEDALS[id](x); x.restore(); if (!got) { x.globalCompositeOperation = 'source-in'; x.fillStyle = '#d9d3dc'; x.fillRect(0, 0, 130, 130); } });

/** What a thing from the shop looks like. */
const PREVIEW = {
  blade: (g) => draw(200, 120, (x) => { const cols = g.colors, n = cols.length; cols.forEach((c, i) => stroke(x, [[14, 96 + (i - n / 2) * 8], [80, 74 + (i - n / 2) * 11], [186, 22 + (i - n / 2) * 9]], c === '#ffffff' && n === 1 ? WHITE : c, n > 1 ? 11 : 17, 3, { flick: 0.2, amp: 0.4 })); }),
  crown: (g) => draw(200, 120, (x) => { const a = crown(1, g), b = crown(2, g); still(x, a, 0, -6, -6, 122, 105); still(x, b, 0, 84, -10, 122, 105); }),
  juice: (g) => draw(200, 120, (x) => { blob(x, oval(34, 30, 4, 100, 60, 11, 0.24), RED, 3, 2); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3, r = 48 + (i % 3) * 5, X = 100 + Math.cos(a) * r * 1.35, Y = 60 + Math.sin(a) * r * 0.85, c = g.colors ? g.colors[i % g.colors.length] : RED; if (g.shape === 'star') blob(x, star(X, Y, 11, 5, 0.46, i), c, i, 0.4); else if (g.shape === 'heart') blob(x, heart(X, Y, 10), c, i, 0.4); else if (g.shape === 'ring') stroke(x, oval(8, 8, i, X, Y), c, 4, i, { closed: true, amp: 0.4 }); else dot(x, X, Y, 7, 7, c); } }),
  skin: (g) => draw(200, 120, (x) => { ['orange', 'strawberry'].forEach((k, i) => { x.save(); x.translate(56 + i * 90, 70); x.scale(0.72, 0.72); drawFruit(x, k, 0, { skin: g.id }); x.restore(); }); }),
  frame: (g) => { const c = document.createElement('canvas'); decorate(c, 640, 400, 'none', g.id, 0.7, 2); return c; }, back: (g) => { const c = document.createElement('canvas'); decorate(c, 640, 400, g.id, 'none', 0.7, 2); return c; },
  paper: (g) => draw(200, 120, (x) => { const [paper, ink, red] = g.colors; blob(x, [[62, 6], [62, 6], [138, 4], [138, 4], [140, 112], [140, 112], [60, 114], [60, 114]], paper, 3, 1.4); write(x, 'total', 100, 30, 19, ink, { seed: 2 }); write(x, '248', 100, 62, 42, red, { seed: 3 }); stroke(x, [[72, 90], [128, 89]], ink, 3, 4); }),
};

export class Pages {
  constructor(game, save, { sound, close }) {
    Object.assign(this, { g: game, save, sound, close }); this.slot = 'blade'; this.queue = []; this.busy = false; rough($('pg-card'), { amp: 9, seed: 6 }); rough($('up-card'), { amp: 9, seed: 9 }); coin($('pg-coin')); coin($('c-coin')); coin($('g-coin')); this.bar = new Meter($('c-bar'), 170, 24); this.gainBar = new Meter($('g-bar'), 300, 28);
    for (const b of $('pg-tabs').children) b.onclick = () => this.open(b.dataset.page); $('pg-back').onclick = () => this.close(); for (const b of $('links').children) b.onclick = () => this.open(b.dataset.page); $('chip').onclick = () => this.open('profile'); $('levelup').onclick = () => { $('levelup').hidden = true; };
    save.onAward = (a) => { if (['play', 'intro'].includes(game.state)) game.fx.banner(`${a.name}!`, 0.95, 'yellow', 1.6); this.news(medal(a.id), a.name, `achievement unlocked, +${AWARD_COINS} coins`); };
  }
  get s() { return this.save.data; }
  /** The level, the bar and the coins in the corner of the menu. */
  chip() { const { level, into, need } = levelOf(this.s.xp); $('c-level').textContent = `level ${level}`; this.bar.set(into / need, '#ffd52b'); $('c-coins').textContent = this.s.coins; }

  open(page) {
    const { g } = this; this.sound.unlock(); if (g.state !== 'page') { g.reset(); g.state = 'page'; } this.page = page; g.ui.screen('page'); for (const b of $('pg-tabs').children) b.setAttribute('aria-current', b.dataset.page === page); const body = $('pg-body'); body.className = 'pg-' + page; body.replaceChildren(...this[page]()); body.scrollTop = 0; $('pg-coins').lastElementChild.textContent = this.s.coins;
  }
  again() { const top = $('pg-body').scrollTop; this.open(this.page); $('pg-body').scrollTop = top; }

  profile() {
    const { s, save } = this, t = s.total, { level, into, need } = levelOf(s.xp), name = el('input'), bar = document.createElement('canvas'); new Meter(bar, 420, 34, INK).set(into / need, GOLD); name.value = s.name; name.maxLength = 14; name.placeholder = 'your nickname'; name.setAttribute('aria-label', 'Nickname'); name.spellcheck = false; name.oninput = () => { s.name = name.value.trim(); save.save(); }; name.onkeydown = (e) => { if (e.key === 'Enter') name.blur(); };
    const top = save.topKind?.[0] || 'strawberry';
    return [el('header', fruit(top, 150), el('div', name, el('p.rank', rankOf(level)), el('p.lvl', el('b', `level ${level}`), bar, el('span', level < 100 ? `${into} / ${need} XP` : 'top level')))), this.list([['Total score', t.score], ['Best score', t.best ? `${t.best}${t.bestMode ? ` in ${modeName(t.bestMode)}` : ''}` : '–'], ['Fruit sliced', t.cuts], ['Highest combo', t.combo ? t.combo + '×' : '–'], ['Achievements', `${Object.keys(s.awards).length} of ${AWARDS.length}`], ['Favourite mode', save.favourite ? modeName(save.favourite) : '–']])];
  }
  list(rows) { const d = el('dl'); for (const [a, b] of rows) d.append(el('dt', a), el('dd', String(b))); return d; }
  stats() {
    const { s, save } = this, t = s.total, top = save.topKind, { won, lost, tied } = s.duels, bests = Object.keys(MODES).filter((m) => MODES[m].best).map((m) => [MODES[m].name, best(m) || '–']);
    return [el('div', el('h3', 'all rounds'), this.list([['Time played', clock(t.secs)], ['Rounds played', t.rounds], ['Average score', t.rounds ? Math.round(t.score / t.rounds) : '–'], ['Best combo', t.combo ? t.combo + '×' : '–'], ['Longest streak', t.longest], ['Most sliced fruit', top ? `${FRUIT_NAMES[top[0]] || top[0]} (${top[1]})` : '–'], ['Bosses beaten', t.bosses], ['Bombs dodged', t.dodged], ['Online win rate', save.winRate === null ? '–' : `${save.winRate}%  (${won} won, ${lost} lost${tied ? `, ${tied} tied` : ''})`]])), el('div', el('h3', 'personal bests'), this.list([...bests, ['Golden fruit', t.golden], ['Rainbow fruit', t.rainbow], ['Diamond fruit', t.diamond]]))];
  }
  levels() {
    const { s } = this, now = levelOf(s.xp).level, marks = [...new Set([...RANKS.map(([l]) => l), ...Object.values(GOODS).flat().map((g) => g.level).filter(Boolean)])].sort((a, b) => a - b), ol = el('ol');
    for (const l of marks) { const goods = Object.entries(GOODS).flatMap(([slot, all]) => all.filter((g) => g.level === l).map((g) => ({ slot, ...g }))), rank = RANKS.find(([q]) => q === l)?.[1], got = now >= l, li = el('li' + (got ? '.got' : ''), el('b', String(l)), el('div', rank && el('strong', rank), ...goods.map((g) => el('span', `${g.name} · ${SLOTS[g.slot].toLowerCase()}`)), !goods.length && !got ? el('span', `${(xpFor(l) - s.xp).toLocaleString('en')} XP to go`) : null)); if (goods[0]) li.append(PREVIEW[goods[0].slot](goods[0])); ol.append(li); }
    return [el('p.note', `Every round brings XP. Each new level brings ${LEVEL_COINS} coins, and these levels bring something to wear. Nothing here makes you score more.`), ol];
  }
  awards() { const { s, save } = this; return AWARDS.map((a) => { const got = !!s.awards[a.id], now = Math.min(a.goal, a.now(s.total, save.idle, s)), e = el('figure' + (got ? '.got' : ''), medal(a.id, got), el('figcaption', el('strong', a.name), el('span', a.how))); if (!got) { const m = document.createElement('canvas'); new Meter(m, 170, 22, INK).set(now / a.goal, GOLD); e.lastChild.append(el('p', m, `${now}/${a.goal}`)); } else e.lastChild.append(el('p.ok', 'done!')); return e; }); }
  challenges() {
    const { s } = this, done = doneToday(s), list = daily(), left = new Date(); left.setHours(24, 0, 0, 0); const h = Math.max(1, Math.round((left - Date.now()) / 36e5));
    return [el('p.note', done.length === 3 ? `All done for today! New ones in ${h} hour${h > 1 ? 's' : ''}.` : `Three new challenges every day. Finish all three for ${ALL} extra coins.`), el('div.cards', ...list.map((c) => { const ok = done.includes(c.id), e = el('div.dare' + (ok ? '.got' : ''), fruit(c.fruit, 130), el('strong', c.text), el('span.pay', coin(), ok ? 'done!' : `${c.pay} coins`), button('big', ok ? 'Play again' : 'Play', () => { this.sound.go(); this.g.begin('challenge', c); })); rough(e, { amp: 6, seed: c.id + 3 }); return e; })), el('p.note', `Challenges done so far: ${s.dares}. Some things in the shop can only be won with challenges.`)];
  }
  shop() {
    const { save } = this, tabs = el('nav'), grid = el('div.grid'); for (const k in SLOTS) { const b = button('tab', SLOTS[k], () => { this.slot = k; this.again(); $('pg-body').scrollTop = 0; }); b.setAttribute('aria-current', k === this.slot); tabs.append(b); }
    for (const g of GOODS[this.slot]) {
      const st = save.state(this.slot, g), label = { on: 'wearing', own: 'wear', buy: `${g.price}`, poor: `${g.price}`, locked: g.level ? `level ${g.level}` : `${g.dares} challenges` }[st], pic = PREVIEW[this.slot](g), e = el('div.item.' + st, el('div.pic', pic), el('strong', g.name)), b = button('get', st === 'buy' || st === 'poor' ? el('span', coin(), label) : label, () => this.take(g)); b.disabled = st === 'on' || st === 'poor' || st === 'locked'; if (st === 'poor') b.title = 'Not enough coins yet'; e.append(b); grid.append(e);
    } return [tabs, grid];
  }
  /** Buy it if it isn't ours yet, and put it on. */
  take(g) { const { save, slot } = this; if (save.state(slot, g) === 'buy') { if (!save.buy(slot, g.id)) return; this.sound.rareHit('golden'); } else this.sound.combo(3); save.wear(slot, g.id); this.again(); this.chip(); }

  /* ---------- news ---------- */
  /** A note slides in at the side, one after the other. */
  news(pic, big, small) { this.queue.push([pic, big, small]); if (!this.busy) this.show(); }
  /** Never in front of flying fruit: during a round the notes wait (the name of the award shows at once, as a line of its own). */
  get quiet() { return ['play', 'intro', 'over', 'bomb'].includes(this.g.state); }
  show() { if (!this.queue.length) { this.busy = false; return; } this.busy = true; if (this.quiet) { setTimeout(() => this.show(), 400); return; } const q = this.queue.shift(); const e = el('div.toast', q[0], el('strong', q[1]), el('span', q[2])); rough(e, { amp: 5, seed: 4 }); $('toasts').replaceChildren(e); this.sound.crown(2); setTimeout(() => e.classList.add('gone'), 3400); setTimeout(() => { e.remove(); this.show(); }, 3800); }
  /** What a round brought: the bar runs up, and a new level gets its own moment. */
  gain(r) {
    const box = $('gain'); clearInterval(this.run); box.hidden = !r; $('levelup').hidden = true; if (!r) return; $('g-xp').textContent = `+${r.xp} XP`; $('g-coins').textContent = `+${r.coins}`; const from = performance.now(), end = r.start + r.xp; let seen = r.before.level;
    const step = () => { const k = Math.min(1, Math.max(0, (performance.now() - from - 500) / 1300)), at = levelOf(r.start + (end - r.start) * (1 - (1 - k) ** 2)); $('g-level').textContent = `level ${at.level}`; this.gainBar.set(at.into / at.need, '#ffd52b'); if (at.level > seen) { seen = at.level; box.classList.remove('up'); void box.offsetWidth; box.classList.add('up'); } if (k >= 1) { clearInterval(this.run); if (r.ups.length) this.up(r.ups); } }; this.run = setInterval(step, 33); step();
  }
  up(ups) {
    const last = ups.at(-1), goods = ups.flatMap((u) => u.goods), rank = ups.map((u) => u.rank).filter(Boolean).at(-1); $('up-level').textContent = last.level; $('up-rank').textContent = rank ? `You are a ${rank} now!`.replace(/a (?=[AEIOU])/, 'an ') : 'Level up!'; $('up-goods').replaceChildren(...goods.map((g) => el('figure', PREVIEW[g.slot](g), el('figcaption', g.name))), el('p', coin(), `+${ups.length * LEVEL_COINS} coins`)); const e = $('levelup'); e.hidden = false; this.upAt = performance.now(); this.sound.crown(4); this.g.fx.explode(0, 1, [coin()], 14); clearTimeout(this.upT); this.upT = setTimeout(() => { e.hidden = true; }, goods.length ? 6000 : 3200);
  }
  /** Called when the screen changes: nothing from the round before stays behind. */
  /** Is the level-up card in front? A slash puts it away, once it has been there long enough to be seen. */
  card() { const e = $('levelup'); if (e.hidden) { return performance.now() - (this.putAway ?? -1e9) < 500; } if (performance.now() - this.upAt > 1300) { e.hidden = true; this.putAway = performance.now(); } return true; }
  hush(screen) { if (!['results', 'duo', 'battle'].includes(screen)) { clearInterval(this.run); clearTimeout(this.upT); $('gain').hidden = $('levelup').hidden = true; } if (screen === 'menu') this.chip(); }
}
export { FRUITS, RECORD };
