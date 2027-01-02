// Three jobs, each in its own copy of this worker: find one hand and the finger it cuts with (the hand model, one copy for each hand),
// follow the fingertips of both hands (and the head, when it wears a crown) through every camera frame in between, and find the head.
// Runs off the main thread so the game stays smooth.
import { FaceDetector, HandLandmarker } from '@mediapipe/tasks-vision';
import { FingerPicker } from './finger.js';
import { Follower, toPlanes } from './follow.js';
import { shelf } from './nogl.js';

let lm = null, face = null, lastTs = 0, lost = 0; const picker = new FingerPicker();
const url = (buf, type) => URL.createObjectURL(new Blob([buf], { type }));

async function init({ loader, wasm, model, delegate, hands, conf, head, soft }) {
  const card = () => (soft ? shelf() : new OffscreenCanvas(1, 1)); // `soft`: this browser has no graphics card to pass the pictures through
  const fileset = { wasmLoaderPath: url(loader, 'text/javascript'), wasmBinaryPath: url(wasm, 'application/wasm') };
  if (head) { face = await FaceDetector.createFromOptions(fileset, { baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: 'CPU' }, canvas: card(), runningMode: 'VIDEO', minDetectionConfidence: 0.5 }); postMessage({ type: 'ready', delegate: 'CPU' }); return; }
  const options = (d) => ({
    baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: d }, canvas: card(), runningMode: 'VIDEO', numHands: hands,
    // kept low on purpose: a fast slash blurs the hand and must not be dropped
    minHandDetectionConfidence: conf[0], minHandPresenceConfidence: conf[1], minTrackingConfidence: conf[2],
  });
  let used = delegate;
  try { lm = await HandLandmarker.createFromOptions(fileset, options(delegate)); } catch (e) { if (!soft) soft = true; else throw e; used = 'CPU'; lm = await HandLandmarker.createFromOptions(fileset, options(used)); }
  // the first run compiles everything, so do it before the player sees the game
  const c = new OffscreenCanvas(320, 180); c.getContext('2d', soft ? { willReadFrequently: true } : undefined).fillRect(0, 0, 320, 180); lm.detectForVideo(c, ++lastTs);
  let speed = 1e9; for (let i = 0; i < 3; i++) { const s = performance.now(); lm.detectForVideo(c, ++lastTs); speed = Math.min(speed, performance.now() - s); } // how fast is this device?
  if (__DEBUG__ && soft) console.log('SHELF ' + Object.keys(globalThis.asked || {}).join(' '));
  postMessage({ type: 'ready', delegate: used, speed });
}

/* ---------- following ---------- */
const SMALL = 240; let hands = null, heads = null, pad = null; const fresh = () => { hands = [new Follower(), new Follower()]; heads = [new Follower('head'), new Follower('head')]; };
function follow(data) {
  if (data.type === 'hand') { hands[data.slot].correct(data.id, data.hand, data.wait); return; }
  if (data.type === 'drop') { hands[data.slot].reset(); return; }
  if (data.type === 'nohead') { heads.forEach((h) => h.reset()); return; }
  if (data.type === 'head') { heads[data.slot].correct(data.id, data.head); return; }
  const s = performance.now(), f = data.frame, k = SMALL / Math.max(f.width, f.height), w = Math.round(f.width * k), h = Math.round(f.height * k); if (!pad || pad.canvas.height !== h || pad.canvas.width !== w) { if (pad) fresh(); pad = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); } // a phone was turned: start again
  pad.drawImage(f, 0, 0, w, h); f.close(); const planes = toPlanes(pad.getImageData(0, 0, w, h).data, w, h), at = hands.map((q) => q.push(data.id, data.ts, planes)), tips = at.flatMap((p, slot) => (p && p.x > -0.03 && p.y > -0.03 && p.x < 1.03 && p.y < 1.03 ? [{ finger: p.finger, x: p.x, y: p.y, hand: `${slot}.${hands[slot].who}` }] : []));
  postMessage({ type: 'tip', id: data.id, ts: data.ts, tips, at, heads: heads.map((h) => h.push(data.id, data.ts, planes)), ms: performance.now() - s });
}

/* ---------- the window ---------- */
// The model shrinks its picture a lot, so in a wide camera picture a hand gets tiny and is easily missed. It looks through a square window instead:
// that finds a hand about twice as often. The window goes along with a hand it holds, so even a fast hand stays in the same place for the model.
let sheet = null, view = null, held = null, turn = 0;
const between = (x, a, b) => Math.min(b, Math.max(a, x));
/** Choose the window for this picture. `moved` = how far the held hand went since the model last saw it, `near` = where a hand is likely to be, `first` = where to start looking, `half` = it can only be near there. */
function aim(W, H, { moved = 0, near = null, first = 0, half = false }) {
  const s = H, room = W - s; if (room < 8) return { x: 0, s: W }; // a square or upright picture is used whole
  if (held) { if (view.s === W) return view; const x = view.x + moved * W; return { x: Math.round(between(x + between((held + moved) * W - (x + s / 2), -5, 5), 0, room)), s }; }
  const at = (x) => ({ x: Math.round(between(x * W - s / 2, 0, room)), s }), all = { x: 0, s: W }, mid = at(0.5), side = first ? 0 : 1;
  if (half) return turn++ % 4 === 3 ? all : at(near);
  const spots = near === null ? [at(side), at(1 - side), mid, all] : [at(near), mid, at(near), at(near < 0.5 ? 1 : 0), at(near), all]; return spots[turn++ % spots.length];
}
/** The picture seen through the window. `cover`: the box of the hand another copy of the model is holding, painted over so that this one looks for a different hand. */
function look(f, cover) {
  const W = f.width, h = f.height, w = view.s; if (!sheet || sheet.canvas.height !== h || sheet.canvas.width !== w) sheet = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  sheet.drawImage(f, -view.x, 0); if (cover) { const [x0, y0, x1, y1] = cover; sheet.fillStyle = '#6d6d6d'; sheet.fillRect(x0 * W - view.x, y0 * h, (x1 - x0) * W, (y1 - y0) * h); } return sheet.canvas;
}
/** What the game needs from the model's 21 points: the finger that cuts, and the box the hand fills. */
function describe(p, world, side) {
  const n = picker.pick(world), tip = p[n], base = p[n - 3], X = p.map((q) => q.x), Y = p.map((q) => q.y);
  return { finger: n, x: tip.x, y: tip.y, bx: base.x, by: base.y, up: picker.up, side, box: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] };
}

onmessage = async ({ data }) => {
  if (data.type === 'follow') { fresh(); return; } if (hands) { follow(data); return; }
  if (data.type === 'init') { try { await init(data); } catch (e) { postMessage({ type: 'error', message: String(e?.message || e) }); } return; }
  if (face) {
    let heads = []; const s = performance.now();
    try { lastTs = Math.max(lastTs + 1, Math.round(data.ts)); const all = face.detectForVideo(data.frame, lastTs).detections.sort((a, b) => b.boundingBox.width - a.boundingBox.width); heads = all.slice(0, 4).map((d) => d.keypoints.slice(0, 4).map((k) => ({ x: k.x, y: k.y }))); } catch (e) { postMessage({ type: 'warn', message: String(e?.message || e) }); }
    data.frame.close(); postMessage({ type: 'head', id: data.id, heads, ms: performance.now() - s }); return;
  }
  if (!lm) { data.frame.close(); return; }
  const t0 = performance.now(); let tips = [], failed = false;
  try {
    lastTs = Math.max(lastTs + 1, Math.round(data.ts));
    const W = data.frame.width; view = aim(W, data.frame.height, data); const r = lm.detectForVideo(look(data.frame, data.cover), lastTs);
    if (r.landmarks.length) {
      const p = r.landmarks[0].map((q) => ({ x: (view.x + q.x * view.s) / W, y: q.y })); lost = turn = 0; tips = [describe(p, r.worldLandmarks[0], r.handedness?.[0]?.[0]?.categoryName)]; held = (tips[0].box[0] + tips[0].box[2]) / 2;
    } else { held = null; if (++lost > 12) picker.reset(); } // the hand left the picture: start again from the index finger
  } catch (e) { failed = true; postMessage({ type: 'warn', message: String(e?.message || e) }); }
  data.frame.close();
  postMessage({ type: 'tips', id: data.id, tips, failed, ms: performance.now() - t0 });
};
