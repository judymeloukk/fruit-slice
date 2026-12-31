// The end-of-round receipt: figures, a title that fits the round, and the photos.
import { drawFruit } from './art.js';
import { RECORD, TIERS } from './crowns.js';
import { paint, rough } from './hud.js';

/** First line that fits wins, so the rarest feats come first. */
const TITLES = [
  ['Market Legend', (r) => r.tier >= 4 || r.kings >= 2], ['King Slayer', (r) => r.kings >= 1], ['Fruit Destroyer', (r) => r.cut >= 120], ['Master Slicer', (r) => r.tier >= 3 || r.combo >= 8],
  ['Diamond Dealer', (r) => r.rares.diamond >= 1], ['Combo Chef', (r) => r.combo >= 6], ['Juice Boss', (r) => r.cut >= 75], ['Golden Grocer', (r) => r.rares.golden >= 2 || r.tier >= 2], ['Critical Customer', (r) => r.crits >= 3],
  ['Smoothie Maker', (r) => r.cut >= 40], ['Salad Trainee', (r) => r.cut >= 15], ['Window Shopper', () => true],
];
export const title = (r) => TITLES.find(([, fits]) => fits(r))[0];
export const crownName = (r) => (r.tier ? TIERS[r.tier - 1].name : r.grand ? 'Record' : '–');

const $ = (id) => document.getElementById(id);
export function fillReceipt(r) {
  const put = (id, v) => ($(id).textContent = v); put('r-mode', r.mode === 'zen' ? 'Zen' : 'Classic'); put('r-cut', r.cut); put('r-combo', r.combo ? r.combo + '×' : '–'); put('r-crits', r.crits); put('r-streak', r.longest); put('r-crown', crownName(r)); put('r-score', r.score); $('r-title').lastChild.textContent = title(r);
  for (const e of document.querySelectorAll('#receipt .classic')) e.hidden = r.mode === 'zen'; // no critical hits in Zen
  for (const k in r.rares) { const e = $('r-' + k); if (!e.firstChild) e.append(paint(document.createElement('canvas'), 60, 60, (x) => { x.translate(30, 34); x.scale(0.46, 0.46); drawFruit(x, k === 'golden' ? 'orange' : k === 'rainbow' ? 'redApple' : 'strawberry', 0, { rare: k }); }), ''); e.lastChild.textContent = r.rares[k]; e.classList.toggle('none', !r.rares[k]); } $('r-rare').setAttribute('aria-label', Object.entries(r.rares).map(([k, n]) => `${n} ${k}`).join(', '));
  put('r-best', r.top ? 'New personal best!' : 'Personal best ' + r.best); $('r-best').classList.toggle('top', r.top);
  $('photos').replaceChildren(...[...r.photos].sort((a, b) => b.worth - a.worth).map((p, i) => { const f = document.createElement('figure'), t = document.createElement('figcaption'), n = document.createElement('b'); n.textContent = i + 1; t.append(n, p.caption); p.pic.setAttribute('aria-label', p.caption); rough(p.pic, { amp: 4, seed: i + 3 }); rough(f, { amp: 6, seed: i + 9 }); f.append(p.pic, t); return f; }));
}
export { RECORD };
