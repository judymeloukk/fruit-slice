// Three jobs, each in its own copy of this worker: find one hand and its raised fingers (the hand model, one copy for each hand),
// follow the fingertips of both hands (and the head, when it wears a crown) through every camera frame in between, and find the head.
// Runs off the main thread so the game stays smooth.
import { FaceDetector, HandLandmarker } from '@mediapipe/tasks-vision';
import { FingerPicker } from './finger.js';
import { Follower, toPlanes } from './follow.js';

let lm = null, face = null, lastTs = 0, lost = 0; const picker = new FingerPicker();
const url = (buf, type) => URL.createObjectURL(new Blob([buf], { type }));

async function init({ loader, wasm, model, delegate, hands, conf, head }) {
  const fileset = { wasmLoaderPath: url(loader, 'text/javascript'), wasmBinaryPath: url(wasm, 'application/wasm') };
  if (head) { face = await FaceDetector.createFromOptions(fileset, { baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: 'CPU' }, canvas: new OffscreenCanvas(1, 1), runningMode: 'VIDEO', minDetectionConfidence: 0.5 }); postMessage({ type: 'ready', delegate: 'CPU' }); return; }
  const options = (d) => ({
    baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: d }, canvas: new OffscreenCanvas(1, 1), runningMode: 'VIDEO', numHands: hands,
    // kept low on purpose: a fast slash blurs the hand and must not be dropped
    minHandDetectionConfidence: conf[0], minHandPresenceConfidence: conf[1], minTrackingConfidence: conf[2],
  });
  let used = delegate;
  try { lm = await HandLandmarker.createFromOptions(fileset, options(delegate)); } catch (e) { used = delegate === 'GPU' ? 'CPU' : 'GPU'; lm = await HandLandmarker.createFromOptions(fileset, options(used)); }
  // the first run compiles everything, so do it before the player sees the game
  const c = new OffscreenCanvas(320, 180); c.getContext('2d').fillRect(0, 0, 320, 180); lm.detectForVideo(c, ++lastTs);
  postMessage({ type: 'ready', delegate: used });
}

/* ---------- following ---------- */
const SMALL = 240; let hands = null, head = null, pad = null;
function follow(data) {
  if (data.type === 'hand') { hands[data.slot].correct(data.id, data.hand); return; }
  if (data.type === 'drop') { hands[data.slot].reset(); return; }
  if (data.type === 'head') { head.correct(data.id, data.head); return; }
  const s = performance.now(), f = data.frame, w = SMALL, h = Math.round((SMALL * f.height) / f.width); if (!pad || pad.canvas.height !== h) pad = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  pad.drawImage(f, 0, 0, w, h); f.close(); const planes = toPlanes(pad.getImageData(0, 0, w, h).data, w, h), at = hands.map((q) => q.push(data.id, data.ts, planes)), tips = hands.flatMap((q, slot) => q.tips().map((t) => ({ ...t, hand: `${slot}.${q.who}` })));
  postMessage({ type: 'tip', id: data.id, ts: data.ts, tips, at, head: head.push(data.id, data.ts, planes), ms: performance.now() - s });
}

/* ---------- the window ---------- */
// The model shrinks its picture a lot, so in a wide camera picture a hand gets tiny and is easily missed. It looks through a square window instead:
// that finds a hand about twice as often. The window goes along with a hand it holds, so even a fast hand stays in the same place for the model.
let sheet = null, view = null, held = null, turn = 0;
const between = (x, a, b) => Math.min(b, Math.max(a, x));
/** Choose the window for this picture. `moved` = how far the held hand went since the model last saw it, `near` = where a hand is likely to be, `first` = where to start looking. */
function aim(W, H, { moved = 0, near = null, first = 0 }) {
  const s = H, room = W - s; if (room < 8) return { x: 0, s: W }; // a square or upright picture is used whole
  if (held) { if (view.s === W) return view; const x = view.x + moved * W; return { x: Math.round(between(x + between((held + moved) * W - (x + s / 2), -5, 5), 0, room)), s }; }
  const at = (x) => ({ x: Math.round(between(x * W - s / 2, 0, room)), s }), all = { x: 0, s: W }, mid = at(0.5), side = first ? 0 : 1;
  const spots = near === null ? [at(side), at(1 - side), mid, all] : [at(near), mid, at(near), at(near < 0.5 ? 1 : 0), at(near), all]; return spots[turn++ % spots.length];
}
/** The picture seen through the window. `cover`: the box of the hand another copy of the model is holding, painted over so that this one looks for a different hand. */
function look(f, cover) {
  const W = f.width, h = f.height, w = view.s; if (!sheet || sheet.canvas.height !== h || sheet.canvas.width !== w) sheet = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  sheet.drawImage(f, -view.x, 0); if (cover) { const [x0, y0, x1, y1] = cover; sheet.fillStyle = '#6d6d6d'; sheet.fillRect(x0 * W - view.x, y0 * h, (x1 - x0) * W, (y1 - y0) * h); } return sheet.canvas;
}
/** What the game needs from the model's 21 points: every raised finger, the leading one first, and the box the hand fills. */
function describe(p, world, side) {
  const lead = picker.pick(world), up = picker.raised(world), inside = (n) => p[n].x > 0 && p[n].x < 1 && p[n].y > 0 && p[n].y < 1, n = inside(lead) ? lead : up.find((k) => k !== 4 && inside(k)) || lead;
  const tip = (k) => { const b = p[k === 4 ? 2 : k - 3], j = p[k - 2]; return { finger: k, x: p[k].x, y: p[k].y, bx: b.x, by: b.y, kx: j.x - p[k].x, ky: j.y - p[k].y }; }, X = p.map((q) => q.x), Y = p.map((q) => q.y);
  // a closed fist still cuts with its leading finger; once any finger is up, only raised ones carry a sword
  return { ...tip(n), up: n === lead ? picker.up : picker.r[n], hide: up.length > 0 && !up.includes(n), more: up.filter((k) => k !== n).map(tip), side, box: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] };
}

onmessage = async ({ data }) => {
  if (data.type === 'follow') { hands = [new Follower(), new Follower()]; head = new Follower('head'); return; } if (hands) { follow(data); return; }
  if (data.type === 'init') { try { await init(data); } catch (e) { postMessage({ type: 'error', message: String(e?.message || e) }); } return; }
  if (face) {
    let head = null; const s = performance.now();
    try { lastTs = Math.max(lastTs + 1, Math.round(data.ts)); const all = face.detectForVideo(data.frame, lastTs).detections.sort((a, b) => b.boundingBox.width - a.boundingBox.width); if (all[0]) head = all[0].keypoints.slice(0, 4).map((k) => ({ x: k.x, y: k.y })); } catch (e) { postMessage({ type: 'warn', message: String(e?.message || e) }); }
    data.frame.close(); postMessage({ type: 'head', id: data.id, head, ms: performance.now() - s }); return;
  }
  if (!lm) { data.frame.close(); return; }
  const t0 = performance.now(); let tips = [];
  try {
    lastTs = Math.max(lastTs + 1, Math.round(data.ts));
    const W = data.frame.width; view = aim(W, data.frame.height, data); const r = lm.detectForVideo(look(data.frame, data.cover), lastTs);
    if (r.landmarks.length) {
      const p = r.landmarks[0].map((q) => ({ x: (view.x + q.x * view.s) / W, y: q.y })); lost = turn = 0; tips = [describe(p, r.worldLandmarks[0], r.handedness?.[0]?.[0]?.categoryName)]; held = (tips[0].box[0] + tips[0].box[2]) / 2;
    } else { held = null; if (++lost > 3) picker.known = false; if (lost > 12) picker.reset(); } // the hand left the picture: the next one is a new hand, and later on it starts again from the index finger
  } catch (e) { postMessage({ type: 'warn', message: String(e?.message || e) }); }
  data.frame.close();
  postMessage({ type: 'tips', id: data.id, tips, ms: performance.now() - t0 });
};
