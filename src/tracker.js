// Camera + fingertip tracking. The hand model says where the fingers are; the follower keeps up with them in every camera frame.
// Each hand has its own copy of the model, side by side, so a second hand does not slow the first one down.
// With two players each copy looks at one half of the picture only: the first at the player on the left of the screen, the second at the one on the right.
const bytes = async (id) => {
  const el = document.getElementById(id), b64 = el.textContent.trim();
  const raw = Uint8Array.fromBase64 ? Uint8Array.fromBase64(b64) : Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
};

// How often a model starts, compared with how long one picture takes it. The follower does the fast part, so the models leave the rest of the computer some room:
const SEARCH = 1.9, PAIR = 1.4; // looking for a hand that is not there, and two hands up at once
const PAD = 0.03; // room around a hand when it is painted over

export class Tracker {
  /** onTips(tips, time): tips are mirrored, 0..1 inside the camera image. */
  constructor(video, onTips) {
    this.video = video; this.onTips = onTips;
    this.hands = [0, 1].map((slot) => ({ slot, worker: null, busy: false, holds: false, box: null, path: [], found: 0, seen: -1e9, since: 0, asked: -1e9 })); this.id = 0; this.delay = 40; this.fps = 0; this.seen = -1e9; this.split = false; this.faces = [null, null];
  }
  /** Two players: 'yes', 'wait' (the second model is still loading) or 'no'. */
  get pair() { return this.hands[1].worker ? 'yes' : this.noPair ? 'no' : 'wait'; }
  /** One picture for everybody, or a half for each of two players. Whoever was followed is looked for again. */
  divide(split) { if (split === this.split) return; this.split = split; for (const h of this.hands) { this.follower?.postMessage({ type: 'drop', slot: h.slot }); Object.assign(h, { holds: false, box: null, path: [], seen: -1e9 }); } this.follower?.postMessage({ type: 'nohead' }); this.faces = [null, null]; }
  /** Which half of the camera picture a player has. The picture on screen is mirrored, so the left player is on its right. */
  mine(slot, x) { return !this.split || (slot ? x < 0.5 : x > 0.5); }
  async openCamera() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 }, facingMode: 'user' } });
    this.video.srcObject = this.stream; await this.video.play();
  }
  async loadModel(workerCode, { delegate = 'CPU', hands = 1, size = 320, conf = [0.4, 0.45, 0.45], follow = true, both = true } = {}) {
    this.size = size; const o = { delegate, hands, conf }; await this.loadHand(this.hands[0], workerCode, o); if (follow) this.startFollower(workerCode);
    // the game can start with one hand; the second model is ready a moment later. Without it the game goes on with one hand.
    this.noPair = !both; if (both) this.second = this.loadHand(this.hands[1], workerCode, o).catch((e) => { this.hands[1].worker = null; this.noPair = true; console.warn('one hand only: ' + e.message); });
  }
  async loadHand(hand, workerCode, o) {
    const [loader, wasm, model] = await Promise.all([bytes('d-loader'), bytes('d-wasm'), bytes('d-model')]), w = new Worker(URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' })));
    await new Promise((ok, bad) => {
      w.onmessage = ({ data }) => { if (data.type === 'ready') { this.delegate = data.delegate; ok(); } else if (data.type === 'error') bad(new Error(data.message)); };
      w.onerror = (e) => bad(new Error(e.message || 'worker'));
      w.postMessage({ type: 'init', loader, wasm, model, ...o }, [loader, wasm, model]);
    });
    w.onmessage = ({ data }) => this.result(data, hand); hand.worker = w; if (!hand.slot) this.worker = w;
  }
  /** The head finder for the crown. It is an extra: if it fails, the game goes on without it. onHead gets [eye, eye, nose, mouth], mirrored. */
  async loadHead(workerCode, wanted, onHead) {
    const [loader, wasm, model] = await Promise.all([bytes('d-loader'), bytes('d-wasm'), bytes('d-face')]), w = new Worker(URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' })));
    await new Promise((ok, bad) => { w.onmessage = ({ data }) => { if (data.type === 'ready') ok(); else if (data.type === 'error') bad(new Error(data.message)); }; w.onerror = (e) => bad(new Error(e.message || 'worker')); w.postMessage({ type: 'init', head: true, loader, wasm, model }, [loader, wasm, model]); });
    w.onmessage = ({ data }) => { if (data.type !== 'head') return; this.headBusy = false; this.headMs = data.ms; for (const slot of this.split ? [0, 1] : [0]) { // the biggest face, or the biggest one in each player's half
      const q = data.heads.find((h) => this.mine(slot, (h[0].x + h[1].x) / 2)); if (!q) continue; const [r, l, , m] = q, eyes = { x: (r.x + l.x) / 2, y: (r.y + l.y) / 2 }; this.faces[slot] = q.map((p) => ({ x: p.x - eyes.x, y: p.y - eyes.y }));
      if (this.follower) this.follower.postMessage({ type: 'head', slot, id: data.id, head: { ...eyes, bx: m.x, by: m.y } }); else this.showHead(eyes, slot);
    } }; this.onHead = onHead; this.headWorker = w; this.headWanted = wanted;
  }
  /** The follower keeps the blade on the finger in every camera frame while the hand model is still thinking. */
  startFollower(workerCode) {
    const w = new Worker(URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' }))); w.postMessage({ type: 'follow' }); this.inFlight = 0;
    w.onerror = () => { this.follower = null; }; w.onmessage = ({ data }) => { if (data.type !== 'tip') return; this.inFlight--; this.followMs = data.ms; this.hands.forEach((h) => { const at = data.at[h.slot]; if (at) { h.path.push({ id: data.id, ...at }); if (h.path.length > 14) h.path.shift(); } else h.path = []; }); this.show(data.tips, data.ts); data.heads.forEach((h, slot) => { if (h && this.faces[slot]) this.showHead(h, slot); }); }; this.follower = w;
  }
  start() {
    const v = this.video, wait = () => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(onFrame) : requestAnimationFrame(onFrame));
    const onFrame = () => { wait(); this.frame(); }; wait();
  }
  /** One camera frame: always to the follower, and to the slower models whenever they are free. */
  async frame() {
    const v = this.video; if (v.readyState < 2 || !v.videoWidth || this.shrinking) return; const now = performance.now(), id = ++this.id; this.shrinking = true;
    this.fps += (1000 / Math.max(1, now - (this.lastFrame || now - 33)) - this.fps) * 0.1; this.lastFrame = now;
    try {
      const f = await createImageBitmap(v, { resizeWidth: this.size, resizeHeight: Math.round((this.size * v.videoHeight) / v.videoWidth), resizeQuality: 'low' });
      if (this.follower && this.inFlight < 3) { this.inFlight++; this.follower.postMessage({ type: 'frame', id, ts: now, frame: f }); }
      if (this.headWorker && !this.headBusy && now - (this.headAt || 0) > (this.follower ? 350 : 90) && this.headWanted()) { this.headBusy = true; this.headAt = now; this.headWorker.postMessage({ type: 'frame', id, ts: now, frame: f }); }
      this.waiting?.f.close(); this.waiting = { f, id, now }; this.feed();
    } catch { /* the camera skipped a frame */ } this.shrinking = false;
  }
  /** Give each hand model the newest picture as soon as it is free. A model that has to search never sees the hand the other model holds, and looks first on the other side. */
  feed() {
    const q = this.waiting; if (!q) return; const now = performance.now();
    for (const h of this.hands) {
      if (!h.worker || h.busy || h.last === q.id) continue; const o = this.hands[1 - h.slot], mine = this.has(h), other = !!o.worker && this.has(o);
      const rest = !mine && (other || h.slot) && now - h.seen > 1500 ? SEARCH : mine && other ? PAIR : 0; if (now - h.asked < rest * (h.ms || 55) - 12) continue;
      const go = this.moved(h, q.now), last = h.path.at(-1); h.asked = now; h.busy = true; h.last = q.id; h.sent = q.now;
      h.worker.postMessage({ type: 'frame', id: q.id, ts: q.now, frame: q.f, moved: go.x, half: this.split, near: this.split ? (h.slot ? 0.25 : 0.75) : mine && last ? last.x : other ? (o.box[0] + o.box[2] < 1 ? 1 : 0) : null, first: h.slot, cover: this.split ? (h.slot ? [0.5, 0, 1, 1] : [0, 0, 0.5, 1]) : other && !h.holds ? this.box(o, q.now) : null });
    }
  }
  /** Is there a hand here? The model sees it, or lost it for a moment while the follower is still on it. */
  has(h) { return !!h.box && (h.holds || !!h.path.length); }
  /** How far a hand went since the picture its model last saw it in, up to time t. */
  moved({ path, found }, t) {
    const a = path.find((q) => q.id === found), b = path.at(-1); if (!a || a.finger !== b.finger) return { x: 0, y: 0 }; const c = path.at(-2), on = c && c.finger === b.finger ? Math.min(60, Math.max(0, t - b.t)) / Math.max(8, b.t - c.t) : 0;
    return { x: b.x - a.x + (on ? (b.x - c.x) * on : 0), y: b.y - a.y + (on ? (b.y - c.y) * on : 0) };
  }
  /** Where that hand is now: the box the model saw, moved along with it. */
  box(h, t) { const { box } = h, { x, y } = this.moved(h, t); return [box[0] + x - PAD, box[1] + y - PAD * 1.6, box[2] + x + PAD, box[3] + y + PAD * 1.6]; }
  result(d, h) {
    if (d.type !== 'tips') { if (d.type === 'warn') console.warn(d.message); return; } h.busy = false; const now = performance.now(), hand = d.tips[0] || null, o = this.hands[1 - h.slot]; h.ms = d.ms; if (!h.slot || !this.ms) this.ms = d.ms;
    // both models on one hand (they can meet when hands cross): the one that had its hand first keeps it, the other goes looking again
    const old = this.has(h), twin = !this.split && hand && this.has(o) && same(hand.box, this.box(o, h.sent)) && (!old || h.since > o.since); h.holds = !!hand && !twin;
    if (twin) { if (h.box) this.follower?.postMessage({ type: 'drop', slot: h.slot }); h.box = null; h.path = []; h.seen = -1e9; }
    else { if (hand) { if (!old) h.since = now; h.box = hand.box; h.found = d.id; h.seen = now; } else if (!this.has(h)) h.box = null; this.pass(h, d.id, hand); }
    this.feed();
  }
  /** Hand the answer on: to the follower, or straight to the game when there is no follower. */
  pass(h, id, hand) {
    if (this.follower) { this.follower.postMessage({ type: 'hand', slot: h.slot, id, hand }); return; }
    this.show(hand ? [{ ...hand, hand: `${h.slot}.0` }] : [], h.sent);
  }
  /** The face keeps the shape the head finder last saw and moves with the followed eyes. */
  showHead(eyes, slot) { this.onHead(this.faces[slot].map((p) => ({ x: 1 - (eyes.x + p.x), y: eyes.y + p.y })), slot); }
  /** Positions are mirrored here, like the picture on screen. */
  show(tips, t) { const now = performance.now(); this.delay += (now - t - this.delay) * 0.1; if (tips.length) this.seen = now; this.onTips(tips.map((q) => ({ x: 1 - q.x, y: q.y, finger: q.finger, hand: q.hand })), t); }
}
/** Do two boxes hold the same hand? */
function same(a, b) { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w <= 0 || h <= 0) return false; const A = (a[2] - a[0]) * (a[3] - a[1]), B = (b[2] - b[0]) * (b[3] - b[1]); return (w * h) / Math.min(A, B) > 0.6; }
