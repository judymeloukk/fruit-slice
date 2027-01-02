import * as THREE from 'three';
import workerCode from 'worker:code';
import { Paper } from './paper.js';
import { nice, rank } from './camera.js';
import { UPRIGHT, setupScene } from './view.js';
import { FRUITS, FruitKit, freeGroup } from './fruits.js';
import { FX, pick } from './fx.js';
import { texture } from './flat.js';
import { Game } from './game.js';
import { Photos } from './photos.js';
import { C, POWERS, RAINBOW, TIMED, badge, beams, halo, powerSticker } from './theme.js';
import { RECORD, crown, drawCrownIcon } from './crowns.js';
import { Meter, backdrops, check, icons, life, logo, lump, powerIcon, rough } from './hud.js';
import { confetti, gash, glow, kingFace, priceTag } from './stickers.js';
import { RARE } from './rare.js';
import { fillReceipt } from './receipt.js';
import { clamp } from './paint.js';
import { Sound } from './audio.js';
import { Intro } from './intro.js';
import { Tracker } from './tracker.js';
import { INSIDE, IPHONE, PHONE, Pace } from './pace.js';
import { Link } from './battle-link.js';
import { cleanCode } from './battle-rules.js';
import { Progress } from './progress.js';
import { Pages } from './pages.js';
import { wearCrown } from './crowns.js';
import { decorate } from './decor.js';

const $ = (id) => document.getElementById(id), body = document.body, sound = new Sound(), view = setupScene($('gl'), __DEBUG__ && /soft/.test(location.hash) ? true : undefined), kit = new FruitKit();
const intro = new Intro($('intro')); intro.start(); if (__DEBUG__) window.__intro = intro; // it needs no fonts and no fruit, so it is there at once
let fx, game, tracker, pages; const save = new Progress();
const bar = { heat: new Meter($('m-heat'), 240, 34), streak: new Meter($('m-streak'), 190, 27), king: new Meter($('m-king'), 380, 34) }, lives = [...$('lives').children];
// the camera first, then the fruit, then the effects
const photos = new Photos(() => [[$('video'), true], [$('scene'), false], [$('gl'), false], [$('fx'), false]]);

const ui = {
  screen(s) { intro.stop(); body.dataset.screen = s; body.classList.toggle('duel', game?.mode === 'battle'); body.classList.toggle('split', game?.mode === 'duo'); pages?.hush(s); for (const e of document.querySelectorAll('.over')) e.remove(); tint(); },
  /** Real buttons over the choices of a battle, so they can be clicked as well as sliced. */
  buttons() { game.rings.forEach((R) => { if (R.button || R.gone) return; const b = (R.button = document.createElement('button')); b.className = 'over'; b.setAttribute('aria-label', R.label); b.onclick = () => { sound.unlock(); game.choose(game.rings.indexOf(R)); }; $('over').append(b); }); placeButtons(); },
  score(n) { const e = $('score'); e.textContent = n; again(e, 'bump'); },
  /** The crown you wear (or the first one you can win) and how far it is to the next. */
  streak(k, level) { const show = `${level || 1}|${level > 0 ? 1 : Math.round(k * 10) / 10}`; bar.streak.set(k, C.yellow); if (ui.shown === show) return; const up = level > (ui.level || 0); ui.shown = show; ui.level = level; drawCrownIcon($('m-crown'), level || 1, level > 0 ? 1 : k); if (up) again($('meter'), 'up'); },
  /** The Fruit Frenzy meter: fills up, then empties while the frenzy runs. */
  heat(k, on) { const h = $('heat'); bar.heat.set(k, on ? RAINBOW[Math.floor(k * 11.99) % 6] : k >= 0.75 ? C.red : C.orange); h.classList.toggle('hot', !on && k >= 0.75); h.classList.toggle('wild', on); body.classList.toggle('wild', on); },
  /** What a boss still costs. */
  king(o) { const e = $('king'), sold = o === 'sold'; body.classList.toggle('boss', !!o); e.classList.toggle('sold', sold); if (!o) return; const hp = sold ? 0 : o.hp; if (o.name) $('k-name').textContent = o.name; bar.king.set(sold ? 0 : hp / o.max, C.red); $('k-left').textContent = hp; $('k-word').textContent = hp === 1 ? 'slice left' : 'slices left'; again(e, 'hit'); },
  mult(m) { const b = $('scorebox'); b.querySelector('em').textContent = m + '×'; b.classList.toggle('mult', m > 1); },
  power(k, P) { let e = $('p-' + k); if (!e) { e = document.createElement('div'); e.id = 'p-' + k; e.className = 'power'; const b = document.createElement('b'), m = document.createElement('canvas'); b.textContent = P.name; e.append(powerIcon(k), b, m); $('powers').append(e); bar[k] = new Meter(m, 170, 26); } e.hidden = false; if (k === 'freeze') body.classList.add('frozen'); ui.powerLeft(k, 1); },
  powerLeft(k, left) { const e = $('p-' + k); bar[k].set(left, TIMED[k].color); if (left <= 0) { e.hidden = true; if (k === 'freeze') body.classList.remove('frozen'); } },
  powersOff() { for (const e of $('powers').children) e.hidden = true; body.classList.remove('frozen'); },
  /** `clock`: the seconds to show first, or null for none. */
  start(mode, best, o = { lives: 0, clock: 90, heat: false }) { $('score').textContent = 0; $('best').textContent = best ? 'best ' + best : ''; $('lives').hidden = !o.lives; $('clock').hidden = o.clock === null; $('heat').hidden = !o.heat; body.classList.toggle('both', !!o.lives && o.clock !== null); ui.clock(o.clock || 0, !o.clock); ui.lives(0); },
  clock(s, up) { $('clock').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('clock').classList.toggle('low', !up && s <= 10); },
  /** One line at the top: the level, the boss or the challenge. */
  goal(text, bump) { const e = $('goal'); if (e.textContent !== text) e.textContent = text; if (bump) again(e, 'bump'); },
  gain(r) { pages.gain(r); },
  card() { return pages.card(); },
  page(name) { pages.open(name); },
  lives(lost) { lives.forEach((e, i) => { if (e.className !== (i < lost ? 'lost' : 'left')) { e.className = i < lost ? 'lost' : 'left'; life(e, i, i < lost); } }); },
  playing(v) { $('pause').style.visibility = v ? '' : 'hidden'; },
  pause(v) { panel(v, true); },
  results(r) { fillReceipt(r); placeButtons(); },
};
/** Play a small animation from its start. */
function again(e, name) { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); }
/** How strong the tint over the camera has to be for white writing to read: nothing much in a dark room, more in a bright one. */
const eye = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); eye.canvas.width = 32; eye.canvas.height = 18;
function tint() { const v = $('video'); if (!v.videoWidth) return; eye.drawImage(v, 0, 0, 32, 18); const d = eye.getImageData(0, 0, 32, 18).data, l = []; for (let i = 0; i < d.length; i += 4) l.push(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11); const b = l.sort((a, q) => a - q)[Math.floor(l.length * 0.8)]; body.style.setProperty('--tint', clamp((b - 140) / Math.max(1, b - 20), 0.14, 0.45).toFixed(2)); }
function panel(open, inGame) { $('panel').hidden = !open; const duel = inGame && game.mode === 'battle'; $('p-title').textContent = duel ? 'The match goes on!' : inGame ? 'Paused' : 'Settings'; $('p-resume').textContent = duel ? 'Keep slicing' : inGame ? 'Resume' : 'Done'; $('p-menu').hidden = !inGame; $('p-menu').textContent = duel ? 'Leave room' : 'Main menu'; if (open) $('p-resume').focus(); }
/** With more than one camera, the settings say which one is used, and a press takes the next. */
function showCameras() { const c = tracker.cameras, all = c.all.filter((q) => rank(q.label) < 3 || q.label === c.now); tracker.plugged(); $('p-cam').hidden = PHONE || all.length < 2 || !tracker.stream; $('p-next').textContent = nice(c.now || ''); $('p-next').onclick = async () => { const next = all[(all.findIndex((q) => q.label === c.now) + 1) % all.length]; $('p-next').disabled = true; $('p-next').textContent = nice(next.label); await tracker.useCamera(next.label); $('p-next').disabled = false; showCameras(); }; }
const closePanel = () => { if (game?.paused) game.setPaused(false); else panel(false); };

icons(); backdrops(); lump($('go'), 3); lump($('p-resume'), 5); rough($('outside'), { amp: 9, seed: 2 }); rough(document.querySelector('#panel .card'), { amp: 9, seed: 7 }); rough($('receipt'), { amp: 7, seed: 4, teeth: 13 });

/** How sharp the drawing is, for each pace. A phone has a small screen, so it can stay sharper. */
const SHARP = PHONE ? [1.5, 1.5, 1.1] : [1.5, 1, 0.8];
const pace = new Pace(view.soft, (level) => { tracker.ease(level); resize(); console.info('pace ' + level); });
function resize() { view.resize(innerWidth, innerHeight, SHARP[pace.level]); fx?.resize(); scenery(); }
/** The camera frame and the background from the shop. */
function scenery() { const c = $('scene'), back = save.worn('back').id, frame = save.worn('frame').id; const bare = back === 'none' && frame === 'none'; body.classList.toggle('dressed', !bare); if (bare) { c.width = c.height = 1; return; } decorate(c, innerWidth, innerHeight, back, frame, Math.min(1.5, devicePixelRatio || 1)); }
/** Put on something from the shop. */
function dress(slot, g) {
  if (slot === 'blade') fx.blade = g.colors; else if (slot === 'crown') { wearCrown(g); ui.shown = null; } else if (slot === 'juice') fx.juice = g.shape ? g : null; else if (slot === 'skin') kit.reskin(g.id, (all) => all.forEach((t) => t && view.renderer.initTexture(t)));
  else if (slot === 'paper') g.colors.forEach((c, i) => $('receipt').style.setProperty(['--paper', '--pen', '--mark'][i], c)); else scenery();
}
addEventListener('resize', () => { const hw = view.hw; resize(); if (game && hw !== view.hw) { game.layout(); placeButtons(); } });
/** The two choices on the results can be sliced or clicked: real buttons lie exactly over their stickers. */
function placeButtons() { const list = game.state === 'results' ? ['again', 'tomenu'].map((id, i) => [$(id), game.rings[i]]) : ['battle', 'duo', 'menu'].includes(game.state) ? game.rings.filter((R) => R.button).map((R) => [R.button, R]) : []; list.forEach(([e, R]) => { const p = view.toPx(R.x, R.y), d = R.d * view.unit(); Object.assign(e.style, { left: p.x - d / 2 + 'px', top: p.y - d / 2 + 'px', width: d + 'px', height: d + 'px' }); }); }

/* camera image -> world, matching object-fit: cover */
function toWorld(t) { const v = $('video'), s = Math.max(view.w / v.videoWidth, view.h / v.videoHeight), p = view.toWorld((t.x - 0.5) * v.videoWidth * s + view.w / 2, (t.y - 0.5) * v.videoHeight * s + view.h / 2); return { x: p.x, y: p.y, finger: t.finger, hand: t.hand }; }

/* two eyes and a mouth -> where a crown sits. Distances on a real face give the scale. */
function crownSpot(q) {
  const [r, l, , m] = q.map(toWorld), ex = (r.x + l.x) / 2, ey = (r.y + l.y) / 2, d = Math.hypot(ex - m.x, ey - m.y), s = Math.max(d / 7, Math.hypot(r.x - l.x, r.y - l.y) / 6.3); if (!(d > 0.05)) return null;
  const ux = (ex - m.x) / d, uy = (ey - m.y) / d; return { x: ex + ux * s * 10.4, y: ey + uy * s * 10.4, a: Math.atan2(ux, uy), s };
}

/** The shortest time (ms) between two drawings of the screen, for each pace. 120/144 Hz screens do not need every turn. */
const REST = [12, 15, 28];
let last = 0;
function frame(t) {
  requestAnimationFrame(frame); pace.turn(t, Math.max(...tracker.hands.map((h) => h.ms || 0))); if (t - last < REST[pace.level]) return; // leave room for hand tracking
  const real = Math.min(0.05, (t - last) / 1000 || 0); last = t; if (!game) return; if (tracker.split !== (game.mode === 'duo')) tracker.divide(game.mode === 'duo');
  photos.live = !game.duel && ['play', 'over', 'bomb'].includes(game.state); game.update(real); $('stage').style.transform = game.zoom.k > 0.002 || game.shake > 0.004 ? game.stage() : ''; view.renderer.render(view.scene, view.camera); fx.draw(game.paused ? 0 : real, game.blades); if (photos.live && !game.paused) photos.tick(real); hint();
}
/** The camera stopped or came back: stop the round for it, and say so. */
function news() {
  const now = tracker.trouble; if (now === ui.trouble) return; const was = ui.trouble; ui.trouble = now; if (now && !was && game.mode !== 'battle') game.setPaused(true);
  if (game.paused) $('p-title').textContent = now ? 'The camera stopped' : 'The camera is back';
}
const PICTURE = { black: 'The camera picture is black. Open its cover or switch it on', still: 'The camera only sends a still picture', slow: 'The camera is slow. More light helps' };
/** Something is wrong with the picture itself. */
const eyes = (k) => PICTURE[k] + (k !== 'slow' && !$('p-cam').hidden ? ', or pick another camera in the settings' : '');
const TROUBLE = { again: 'The camera stopped. Starting it again…', lost: 'The camera stopped. Close other apps that use it, then reload this page' };
function hint() {
  news(); if (tracker.trouble) { const e = $('hint'), m = TROUBLE[tracker.trouble]; if (e.textContent !== m) e.textContent = m; e.classList.add('show'); return; }
  const s = game.state, gone = performance.now() - (tracker?.seen ?? 0) > 1800; let m = '';
  const wrong = tracker.picture; if (gone && wrong && wrong !== 'slow' && ['menu', 'battle', 'duo', 'play'].includes(s)) m = eyes(wrong); else if (s === 'menu') m = gone ? 'Hold a finger up to the camera' : wrong ? eyes(wrong) : 'Slice a fruit to choose'; else if (s === 'battle') m = gone && game.rings.length ? 'Hold a finger up to the camera' : ''; else if (game.mode === 'duo') { game.duo.ui.lost(performance.now(), s === 'play'); if (s === 'duo' && view.hw < UPRIGHT) m = 'Turn the device sideways to play together'; else if (s === 'duo' && game.duo.view === 'setup') m = { wait: 'Getting ready to follow the second player…', no: 'This device can only follow one hand, so two players won’t work here' }[tracker?.pair] || (game.duo.seen.some((t) => performance.now() - t > 1800) ? 'Each player: hold one finger up on your own side' : ''); } else if (s === 'play' && gone) m = 'I can’t see your finger';
  const e = $('hint'); if (m && e.textContent !== m) e.textContent = m; e.classList.toggle('show', !!m && !game.paused);
}

let prepared = null; const ready = (async () => {
  resize(); await document.fonts.load('40px "Slice Hand"', 'fruit 0123×+!'); logo($('i-logo'));
  requestAnimationFrame(frame); wearCrown(save.worn('crown')); kit.skin = save.worn('skin').id; await kit.load(); fx = new FX(view, $('fx')); const g = new Game(view, kit, fx, sound, ui, photos, save); pages = new Pages(g, save, { sound, close: () => g.menu() }); game = g; save.onWear = dress; for (const slot of ['blade', 'juice', 'paper']) dress(slot, save.worn(slot)); ui.streak(0, 0); resize(); prepared = prepare().catch((e) => console.warn(e)); if (__DEBUG__) window.__enter = enter, window.__fs = { game, fx, kit, view, sound, save, pages, pace, get tracker() { return tracker; }, Paper };
})();

/** Before the first round: draw every sticker, and show every fruit (whole, cut, and in its rare skins) far too small to see. That makes the graphics card do its slow first-time work now instead of in the middle of a slice. */
async function prepare() {
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), up = new THREE.Vector3(0, 1, 0), flat = new THREE.Quaternion();
  const show = async (kind, rare) => { const whole = kit.mesh(kind, rare), cut = kind === 'bomb' ? [] : kit.split(kind, up, flat, 0, rare).filter(Boolean).map((h) => h.group), all = [whole, ...cut]; for (const g of all) { g.scale.setScalar(1e-4); g.traverse((m) => { m.frustumCulled = false; }); view.scene.add(g); } await wait(45); view.scene.remove(...all); cut.forEach(freeGroup); };
  for (const make of [() => gash(), () => crown(2), ...[0, 1, 2, 3].map((m) => () => kingFace(m)), ...Object.keys(RARE).flatMap((k) => [() => glow(k), () => priceTag(k, RARE[k].tag)]), ...Object.keys(POWERS).flatMap((k) => [() => halo(k), () => powerSticker(k)]), () => badge('play again', 'slice or click'), () => badge('menu', 'slice or click'), () => badge('battle')]) { view.renderer.initTexture(texture(make())); await wait(8); }
  beams(); beams(true); confetti(); for (let l = 1; l <= RECORD; l++) { crown(l); await wait(8); }
  for (const kind in kit.kinds) await show(kind); 
}

// start loading straight away so the game is ready by the time the camera is allowed
tracker = new Tracker($('video'), (tips, t) => game.hands(tips.map(toWorld), t));
const options = __DEBUG__ && /^#(%7B|{)/.test(location.hash) ? JSON.parse(decodeURIComponent(location.hash.slice(1))) : {}; if (options.pace !== undefined) { pace.level = options.pace; pace.fixed = true; }
pace.idle = () => !['intro', 'play'].includes(game?.state);
tracker.cameras.onList = showCameras; Object.assign(tracker, { soft: view.soft || !!options.shelf, lite: pace.level, onSpeed: (ms) => pace.probe(ms), onLoad: () => pace.rest(), onFrame: (now) => pace.shot(now), idle: pace.idle });
/** The head finder for the crown, once. */
const head = () => (tracker.headAsked ||= tracker.loadHead(workerCode, () => game.needsHead, (q, slot) => game.face(crownSpot(q), slot)).catch((e) => console.warn('no crown on the head: ' + e.message)).finally(() => pace.rest()));
/** On a weak device everything else is loaded before the game shows, one after the other: loading stops the camera picture for a moment. */
let extras = null; const loadMore = async () => { if (pace.level === 1) await tracker.addSecond(); if (pace.level) await head(); };
const loadModel = async () => { await tracker.loadModel(workerCode, options); extras = loadMore(); };
let model = null; addEventListener('load', () => { model ||= loadModel(); model.catch(() => {}); });

/** Straight into a room: from a friend's link, or back into the one we were in when the page was reloaded. */
function enter() { const last = Link.last(), code = invited(); if (last && (!code || last.code === code)) game.battle.resume(last); else if (code) game.battle.join(code); history.replaceState?.(null, '', location.pathname + location.search); }
const invited = () => { const c = location.hash.slice(1); return /^[a-z0-9]{5}$/i.test(c) && cleanCode(c).length === 5 ? cleanCode(c) : null; };

if (invited()) $('tagline').textContent = `Your friend is waiting in room ${invited()}`;

const CLOSE = PHONE ? 'close it' : 'close Zoom, Discord or any other browser using the camera';
const problems = {
  NotAllowedError: PHONE ? 'The camera is blocked for this page. Tap the icon next to the address, allow the camera there, then try again.' : 'The camera is blocked for this page. Click the camera or lock icon next to the address, choose Allow, then try again.',
  NotFoundError: PHONE ? 'No camera found.' : 'No camera found. Some laptops have a switch or a key that turns it off: check it, or connect a camera, then try again.',
  system: 'The computer itself blocks the camera. In the computer’s settings, open Privacy, then Camera, allow it for desktop apps and this browser, then try again.',
  NotReadableError: `The camera won’t open. Another app may be using it: ${CLOSE}, then try again.`,
  NoPicture: `The camera is on, but it sends no picture. Another app may be using it: ${CLOSE}, then try again.`,
};
problems.AbortError = problems.NotReadableError;
const NO_HANDS = IPHONE ? 'Hand tracking didn’t start. It needs iOS 17 or newer. Update this device, or play on a computer.' : PHONE ? 'Hand tracking didn’t start on this phone. Try it in Chrome, or play on a computer.' : 'Hand tracking didn’t start on this computer. Try opening the game in Chrome or Edge.';
const say = (m) => ($('status').textContent = m), online = location.protocol === 'https:';
/** The link of the game, to open it in a real browser. */
const offerLink = () => { if (online) $('copy').hidden = false; };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(location.href); $('copy').textContent = 'copied!'; } catch { prompt('The link of the game:', location.href); } };
// inside another program's preview there is no camera at all, so say it straight away
if (!navigator.mediaDevices?.getUserMedia) { $('go').hidden = true; $('outside').hidden = false; $('o-how').textContent = online ? 'Copy the link and open it in Chrome or Safari.' : 'Go to the folder with the Fruit Slice file and double-click it.'; offerLink(); } else if (INSIDE) offerLink();
/** Nobody touches the screen in this game, so a phone would switch it off in the middle of a round. */
const stayAwake = async () => { try { ui.awake = await navigator.wakeLock?.request('screen'); } catch { /* not allowed here */ } };
$('go').onclick = async () => {
  sound.unlock(); $('go').disabled = true;
  try {
    if (!tracker.stream) {
      say('Allow the camera in the browser’s message.'); const late = setTimeout(() => { if (tracker.stream) { say('Waiting for a picture from the camera…'); return; } say(INSIDE ? 'Still no camera. This page is open inside another app: open the link in Chrome or Safari.' : 'Still waiting for the camera. If you see no message, ' + (PHONE ? 'tap' : 'click') + ' the icon next to the address and allow the camera.'); offerLink(); }, 12000);
      try { await tracker.openCamera(); } finally { clearTimeout(late); } showCameras();
    } setTimeout(tint, 1500);
say('Getting ready to follow your hands…'); await (model ||= loadModel()); await ready; if (pace.level) await Promise.race([Promise.all([extras, prepared]), new Promise((ok) => setTimeout(ok, 15000))]);
    photos.snap(); tint(); // the first picture is slow to take, so take it here and throw it away
    tracker.start(); game.menu(); enter(); pace.rest(); stayAwake();
    head();
  } catch (e) {
    console.error(e); if (tracker.stream && !tracker.delegate) model = null; say(problems[e.name === 'NotAllowedError' && !PHONE && /system/i.test(e.message) ? 'system' : e.name] || (tracker.stream ? NO_HANDS : 'The camera didn’t start. Try again, or open the game in another browser.')); if (INSIDE || !tracker.stream) offerLink(); $('go').disabled = false; $('go').textContent = 'Try again';
  }
};

/* only the fingers cut. The mouse blade exists in the test build alone. */
if (__DEBUG__) { let down = false; const at = (e, d) => { if (!game || game.state === 'idle') return; const p = view.toWorld(e.clientX, e.clientY); game.mouse(p.x, p.y, d); };
addEventListener('pointerdown', (e) => { if (e.target.closest('button,input,#panel,#start,#page')) return; down = true; at(e, true); });
addEventListener('pointermove', (e) => { if (down) for (const q of e.getCoalescedEvents?.() || [e]) at(q, true); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (down) at(e, false); down = false; }); }

$('again').onclick = () => { sound.unlock(); game.choose(0); };
$('tomenu').onclick = () => { sound.unlock(); game.choose(1); };
$('gear').onclick = () => { sound.unlock(); panel(true, false); };
$('pause').onclick = () => game.setPaused(true);
$('p-resume').onclick = closePanel;
$('p-menu').onclick = () => { if (game.mode === 'battle') { game.battle.leave(); return; } game.setPaused(false); game.menu(); };
$('sound').checked = sound.on; check(sound.on); $('sound').onchange = (e) => { sound.unlock(); check(e.target.checked); sound.setOn(e.target.checked); if (e.target.checked) sound.go(); };
addEventListener('keydown', (e) => { if (e.target.matches?.('input:not([type=checkbox])')) return; if (e.key !== 'Escape' && e.key !== 'p') return; if (!$('panel').hidden) closePanel(); else game?.setPaused(true); });
document.addEventListener('visibilitychange', () => { pace.rest(); if (!document.hidden && tracker.on) stayAwake(); if (document.hidden && game?.mode !== 'battle') game?.setPaused(true); });
