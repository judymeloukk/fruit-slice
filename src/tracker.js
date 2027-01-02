// Camera + fingertip tracking. The hand model says where the fingers are; the follower keeps up with them in every camera frame.
// Each hand has its own copy of the model, side by side, so a second hand does not slow the first one down.
// With two players each copy looks at one half of the picture only: the first at the player on the left of the screen, the second at the one on the right.
import { Cameras } from './camera.js';

const bytes = async (id) => {
  const el = document.getElementById(id), b64 = el.textContent.trim();
  const raw = Uint8Array.fromBase64 ? Uint8Array.fromBase64(b64) : Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
};

// How often a model starts, compared with how long one picture takes it. The follower does the fast part, so the models leave the rest of the computer some room:
const SEARCH = 1.9, PAIR = 1.4; // looking for a hand that is not there, and two hands up at once
const HEAD = [350, 500, 900]; // ms between two looks for the head, for each pace
const PAD = 0.03; // room around a hand when it is painted over
const KEEP = 14, REMEMBER = 1400; // pictures a hand's path goes back: at least so many, and as long (ms) as a slow device needs for one answer
/** What to ask of the camera, for each pace (see pace.js). */
const CAMERA = [[1280, 720, 60], [1280, 720, 30], [640, 360, 30]];
const HUNG = { picture: 1500, follower: 2500, model: 12000, camera: 3000 }; // ms without any answer before something is started again
const LAZY = 20, DIM = 14; // a camera that gives fewer pictures a second than this is asked for a smaller picture; and if that is no help either, it needs light
const TRIES = 4, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

export class Tracker {
  /** onTips(tips, time): tips are mirrored, 0..1 inside the camera image. `lite`: how little this device can do, see pace.js. */
  constructor(video, onTips) {
    this.video = video; this.onTips = onTips; this.lite = 0; this.tries = 0; this.skipped = 0; this.trouble = null; this.cameras = new Cameras(); this.small = false; this.picture = null; this.beat = null; this.lazy = 0;
    this.hands = [0, 1].map((slot) => ({ slot, worker: null, busy: false, holds: false, box: null, path: [], found: 0, seen: -1e9, since: 0, asked: -1e9, bad: 0, again: 0 })); this.id = 0; this.delay = 40; this.fps = 0; this.seen = -1e9; this.split = false; this.faces = [null, null];
  }
  /** Two players: 'yes', 'wait' (the second model is still loading) or 'no'. */
  get pair() { return this.hands[1].worker ? 'yes' : this.noPair ? 'no' : 'wait'; }
  /** The second hand model. A very weak device only loads it when two players need it. */
  addSecond() { return (this.second ||= this.loadHand(this.hands[1]).catch((e) => { this.hands[1].worker = null; this.noPair = true; console.warn('one hand only: ' + e.message); }).finally(() => this.onLoad?.())); }
  /** One picture for everybody, or a half for each of two players. Whoever was followed is looked for again. */
  divide(split) { if (split === this.split) return; this.split = split; if (split && this.worker && !this.noPair) { this.onLoad?.(); this.addSecond(); } this.forget(); }
  /** Look for everybody again. */
  forget() { for (const h of this.hands) { this.follower?.postMessage({ type: 'drop', slot: h.slot }); Object.assign(h, { holds: false, box: null, path: [], seen: -1e9 }); } this.follower?.postMessage({ type: 'nohead' }); this.faces = [null, null]; }
  /** Which half of the camera picture a player has. The picture on screen is mirrored, so the left player is on its right. */
  mine(slot, x) { return !this.split || (slot ? x < 0.5 : x > 0.5); }
  get wanted() { const [w, h, fps] = CAMERA[this.small ? 2 : this.lite]; return { width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: fps } }; }
  async openCamera() {
    const v = this.video; this.stream = await this.cameras.open(this.wanted); const track = this.stream.getVideoTracks()[0];
    track.onended = () => { if (this.on) this.reopen(); }; v.srcObject = this.stream; v.classList.add('live');
    // some phones never say that the video plays, so go by the picture itself
    for (const others = this.cameras.dead.size < 2 && !this.cameras.dead.has(this.cameras.now) && this.cameras.others(this.cameras.now).length, end = performance.now() + (others ? 5000 : this.cameras.dead.size ? 6000 : 10000), go = () => v.play()?.catch(() => {}); ;) {
      if (v.paused) go(); await sleep(60); if (v.readyState > 1 && v.videoWidth) break;
      if (performance.now() > end) { this.closeCamera(); this.cameras.dead.add(this.cameras.now); if (others) return this.openCamera(); this.cameras.dead.clear(); throw Object.assign(new Error('no picture'), { name: 'NoPicture' }); } // no picture at all: another camera, if there is one
    }
    // simple cameras only manage a few big pictures a second, but thirty small ones
    this.picture = this.beat = null; this.lazy = 0; if (!this.small && !this.big && track.getSettings?.().frameRate < LAZY && v.videoWidth > 640) { this.small = true; await this.resetCamera(); if (!(track.getSettings().frameRate >= LAZY)) { this.small = false; this.big = true; await this.resetCamera(); } }
  }
  /** The player picked another camera in the settings. */
  async useCamera(name) {
    if (this.reopening) return; this.reopening = true; this.cameras.choose(name); this.small = this.big = false; this.closeCamera(); this.forget(); this.trouble = 'again';
    try { await this.openCamera(); this.trouble = null; this.tries = 0; } catch (e) { console.warn('camera: ' + e.name); this.trouble = 'lost'; } this.fresh = performance.now(); this.reopening = false; if (this.trouble) { this.trouble = null; this.tries = 0; this.reopen(); }
  }
  /** A camera was plugged in or came free. */
  plugged() { if (this.trouble === 'lost' && !this.reopening) { this.tries = 0; this.reopen(); } }
  closeCamera() { for (const t of this.stream?.getTracks() || []) { t.onended = null; t.stop(); } this.stream = null; }
  /** The camera stopped in the middle of the game: another app took it, the phone slept, a cable came loose. */
  async reopen() {
    if (this.reopening) return; this.reopening = true; this.trouble = ++this.tries > TRIES ? 'lost' : 'again'; console.warn(`camera stopped, try ${this.tries}`);
    if (this.tries <= TRIES) { this.closeCamera(); try { await this.openCamera(); } catch (e) { console.warn('camera: ' + e.name); } } this.fresh = performance.now(); this.reopening = false;
  }
  /** Another pace: less work from now on, or more again. The camera itself is set again only when no round is running, because that can stop the picture for a moment. */
  ease(level) { this.lite = level; this.recamera = true; if (level < 2 && this.worker && !this.noPair) this.addSecond(); }
  async resetCamera() { this.recamera = false; this.fresh = performance.now(); try { await this.stream?.getVideoTracks()[0].applyConstraints(this.wanted); } catch { /* it stays as it is */ } this.fresh = performance.now(); }
  async loadModel(workerCode, { delegate = 'CPU', hands = 1, size = 320, conf = [0.4, 0.45, 0.45], follow = true, both = true } = {}) {
    this.size = size; this.code = workerCode; this.options = { delegate, hands, conf }; this.noPair = !both; await this.loadHand(this.hands[0]); if (follow) this.startFollower();
    // the game can start with one hand; the second model is ready a moment later. Without it the game goes on with one hand.
    if (both && (!this.lite || this.split)) this.addSecond();
  }
  async loadHand(hand) {
    const [loader, wasm, model] = await Promise.all([bytes('d-loader'), bytes('d-wasm'), bytes('d-model')]), w = new Worker(URL.createObjectURL(new Blob([this.code], { type: 'text/javascript' })));
    await new Promise((ok, bad) => {
      w.onmessage = ({ data }) => { if (data.type === 'ready') { this.delegate = data.delegate; if (!hand.slot && !hand.again) this.onSpeed?.(data.speed); ok(); } else if (data.type === 'error') bad(new Error(data.message)); };
      w.onerror = (e) => bad(new Error(e.message || 'worker'));
      w.postMessage({ type: 'init', loader, wasm, model, soft: this.soft, ...this.options }, [loader, wasm, model]);
    });
    w.onmessage = ({ data }) => this.result(data, hand); hand.worker = w; if (!hand.slot) this.worker = w;
  }
  /** A model that stopped answering, or only gives errors, is loaded once more. */
  async reload(hand) {
    if (hand.again > 1) return; hand.again++; console.warn(`hand model ${hand.slot} starts again`); hand.worker.terminate(); hand.worker = null; Object.assign(hand, { busy: false, holds: false, box: null, path: [], bad: 0, ms: 0 });
    try { await this.loadHand(hand); } catch (e) { console.warn('hand model: ' + e.message); }
  }
  /** The head finder for the crown. It is an extra: if it fails, the game goes on without it. onHead gets [eye, eye, nose, mouth], mirrored. */
  async loadHead(workerCode, wanted, onHead) {
    const [loader, wasm, model] = await Promise.all([bytes('d-loader'), bytes('d-wasm'), bytes('d-face')]), w = new Worker(URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' })));
    await new Promise((ok, bad) => { w.onmessage = ({ data }) => { if (data.type === 'ready') ok(); else if (data.type === 'error') bad(new Error(data.message)); }; w.onerror = (e) => bad(new Error(e.message || 'worker')); w.postMessage({ type: 'init', head: true, soft: this.soft, loader, wasm, model }, [loader, wasm, model]); });
    w.onmessage = ({ data }) => { if (data.type !== 'head') return; this.headBusy = false; this.headMs = data.ms; for (const slot of this.split ? [0, 1] : [0]) { // the biggest face, or the biggest one in each player's half
      const q = data.heads.find((h) => this.mine(slot, (h[0].x + h[1].x) / 2)); if (!q) continue; const [r, l, , m] = q, eyes = { x: (r.x + l.x) / 2, y: (r.y + l.y) / 2 }; this.faces[slot] = q.map((p) => ({ x: p.x - eyes.x, y: p.y - eyes.y }));
      if (this.follower) this.follower.postMessage({ type: 'head', slot, id: data.id, head: { ...eyes, bx: m.x, by: m.y } }); else this.showHead(eyes, slot);
    } }; this.onHead = onHead; this.headWorker = w; this.headWanted = wanted;
  }
  /** The follower keeps the blade on the finger in every camera frame while the hand model is still thinking. */
  startFollower() {
    const w = new Worker(URL.createObjectURL(new Blob([this.code], { type: 'text/javascript' }))); w.postMessage({ type: 'follow' }); this.inFlight = 0; this.answered = performance.now();
    w.onerror = () => { this.follower = null; }; w.onmessage = ({ data }) => { if (data.type !== 'tip') return; this.inFlight--; this.answered = performance.now(); this.followMs = data.ms; this.hands.forEach((h) => { const at = data.at[h.slot]; if (at) { h.path.push({ id: data.id, ...at }); while (h.path.length > KEEP && at.t - h.path[0].t > REMEMBER) h.path.shift(); } else h.path = []; }); this.show(data.tips, data.ts); data.heads.forEach((h, slot) => { if (h && this.faces[slot]) this.showHead(h, slot); }); }; this.follower = w;
  }
  start() {
    if (this.on) return; this.on = true; this.fresh = performance.now(); const v = this.video, rvfc = !!v.requestVideoFrameCallback, wait = () => (rvfc ? v.requestVideoFrameCallback(onFrame) : requestAnimationFrame(onFrame));
    let was = -1; const onFrame = () => { wait(); if (rvfc) this.called = performance.now(); else { const q = this.count; if (q === was || q < 0) return; was = q; } this.frame(); }; wait(); setInterval(() => this.watch(), 500);
    // some browsers stop telling when a new picture is there; then look for it on every turn of the screen
    let n = -1; const poll = () => { requestAnimationFrame(poll); if (!rvfc || performance.now() - (this.called || 0) < 700) return; const q = this.count; if (q !== n) { n = q; if (q >= 0) this.frame(); } }; poll();
  }
  /** How many pictures came so far. The clock of a video goes on even when its camera has stopped, so it only counts when nothing better is known. */
  get count() { const v = this.video, t = this.stream?.getVideoTracks()[0]; if (!t || t.readyState === 'ended' || t.muted) return -1; return v.getVideoPlaybackQuality?.().totalVideoFrames || v.currentTime; }
  /** Twice a second: is anything stuck? */
  watch() {
    const now = performance.now(), v = this.video, slept = now - (this.looked || 0) > 1600; this.looked = now; if (document.hidden || slept) { this.beat = null; this.fresh = this.answered = now; for (const h of this.hands) h.asked = Math.max(h.asked, now - 1000); return; } // the page itself was away
    if (this.shrinking && now - this.lastFrame > HUNG.picture) { this.shrinking = null; this.plain = true; }
    if (this.follower && this.inFlight > 2 && now - this.answered > HUNG.follower) { console.warn('the follower starts again'); this.follower.terminate(); for (const h of this.hands) Object.assign(h, { box: null, path: [], holds: false }); this.startFollower(); }
    for (const h of this.hands) if (h.worker && ((h.busy && now - h.asked > HUNG.model) || h.bad > 12)) this.reload(h);
    if (this.recamera && !this.reopening && this.idle?.()) this.resetCamera();
    if (!this.reopening && !this.trouble) { this.pulse(now); this.look(now); }
    if (this.reopening || this.trouble === 'lost') return; if (v.paused) v.play()?.catch(() => {}); if (now - this.fresh > HUNG.camera || this.stream?.getVideoTracks()[0]?.readyState === 'ended') this.reopen();
  }
  /** How many pictures a second does the camera really give? (A dark room makes most cameras slow.) */
  pulse(now) {
    const n = this.video.getVideoPlaybackQuality?.().totalVideoFrames; if (!n || this.recamera) { this.beat = null; return; } if (!this.beat || n < this.beat.n) { this.beat = { t: now, n }; return; } if (now - this.beat.t < 2000) return;
    const fps = ((n - this.beat.n) * 1000) / (now - this.beat.t); this.beat = { t: now, n }; this.rate = fps; this.lazy = fps < LAZY ? this.lazy + 1 : 0; if (this.picture === 'slow' && fps > DIM + 2) this.picture = null; if (this.lazy < 2) return; this.lazy = 0;
    if (!this.small && !this.big && this.video.videoWidth > 640) { this.small = true; this.before = fps; if (fps < DIM) { this.beat = null; this.resetCamera(); } else this.recamera = true; } // a smaller picture: at once if nobody can play like this, or else when no round is running
    else if (this.small && this.before && fps < this.before * 1.3) { this.small = false; this.big = true; this.recamera = true; } // that was not it: the sharp one again
    else if (fps < DIM && !this.picture) this.picture = 'slow';
  }
  /** Nobody is seen: does the camera show anything at all? `picture` is then 'black' (a cover, a switch) or 'still' (a program that only sends a logo). */
  look(now) {
    if (now - this.seen < 1800) { if (this.picture !== 'slow') this.picture = null; this.old = null; return; } if (now - (this.eyed || 0) < 900) return; this.eyed = now; const v = this.video, W = 32, H = 18, x = (this.eye ||= Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true }));
    x.imageSmoothingEnabled = false; x.drawImage(v, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, old = this.old; let bright = 0, same = !!old; for (let i = 0; i < d.length; i += 4) { if (d[i] + d[i + 1] + d[i + 2] > 66) bright++; if (same && (d[i] !== old[i] || d[i + 1] !== old[i + 1])) same = false; }
    this.old = d; this.stills = same ? (this.stills || 0) + 1 : 0; this.blacks = bright < W * H * 0.02 ? (this.blacks || 0) + 1 : 0; const p = this.blacks > 2 ? 'black' : this.stills > 4 ? 'still' : null; if (p || this.picture !== 'slow') this.picture = p;
  }
  /** One small copy of the camera picture, the long side `size` pixels. */
  async shrink() {
    const v = this.video, k = this.size / Math.max(v.videoWidth, v.videoHeight), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k); if (!this.plain) return createImageBitmap(v, { resizeWidth: w, resizeHeight: h, resizeQuality: 'low' });
    const c = (this.copy ||= new OffscreenCanvas(w, h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } c.getContext('2d').drawImage(v, 0, 0, w, h); return c.transferToImageBitmap();
  }
  /** One camera frame: always to the follower, and to the slower models whenever they are free. */
  async frame() {
    const v = this.video; if (v.readyState < 2 || !v.videoWidth) return; const now = performance.now(); this.fresh = now; this.trouble = null; this.tries = 0; this.onFrame?.(now); if (this.shrinking) return; const id = ++this.id, mine = (this.shrinking = {});
    this.fps += (1000 / Math.max(1, now - (this.lastFrame || now - 33)) - this.fps) * 0.1; this.lastFrame = now;
    try {
      const f = await this.shrink(); this.skipped = 0; if (this.shrinking !== mine) { f.close(); return; } // too late: the next picture is already on its way
      if (this.follower && this.inFlight < 3) { this.inFlight++; this.follower.postMessage({ type: 'frame', id, ts: now, frame: f }); }
      if (this.headWorker && !this.headBusy && now - (this.headAt || 0) > (this.follower ? HEAD[this.lite] : 90) && this.headWanted()) { this.headBusy = true; this.headAt = now; this.headWorker.postMessage({ type: 'frame', id, ts: now, frame: f }); }
      this.waiting?.f.close(); this.waiting = { f, id, now }; this.feed();
    } catch { if (++this.skipped > 8) this.plain = true; /* the camera skipped a frame, or this browser cannot make small copies this way */ } if (this.shrinking === mine) this.shrinking = null;
  }
  /** Give each hand model the newest picture as soon as it is free. A model that has to search never sees the hand the other model holds, and looks first on the other side. */
  feed() {
    const q = this.waiting; if (!q) return; const now = performance.now();
    for (const h of this.hands) {
      if (!h.worker || h.busy || h.last === q.id) continue; const o = this.hands[1 - h.slot], mine = this.has(h), other = !!o.worker && this.has(o);
      if ((this.lite > 1 && o.busy) || now - h.asked < this.every(h, mine, other, now) - 12) continue;
      const go = this.moved(h, q.now), last = h.path.at(-1); h.asked = now; h.busy = true; h.last = q.id; h.sent = q.now;
      h.worker.postMessage({ type: 'frame', id: q.id, ts: q.now, frame: q.f, moved: go.x, half: this.split, near: this.split ? (h.slot ? 0.25 : 0.75) : mine && last ? last.x : other ? (o.box[0] + o.box[2] < 1 ? 1 : 0) : null, first: h.slot, cover: this.split ? (h.slot ? [0.5, 0, 1, 1] : [0, 0, 0.5, 1]) : other && !h.holds ? this.box(o, q.now) : null });
    }
  }
  /** The shortest time between two starts of a model. On a weak device it rests as long as it works, and looks for a second hand only now and then. */
  every(h, mine, other, now) {
    const ms = h.ms || 55, search = !mine && (other || h.slot) && now - h.seen > 1500; if (!this.lite) return ms * (search ? SEARCH : mine && other ? PAIR : 0);
    return search && !this.split ? Math.max(ms * 3, this.lite > 1 ? 1500 : 700) : ms + Math.min(ms, 300);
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
    if (d.type !== 'tips') { if (d.type === 'warn') console.warn(d.message); return; } h.busy = false; h.bad = d.failed ? h.bad + 1 : 0; const now = performance.now(), hand = d.tips[0] || null, o = this.hands[1 - h.slot]; h.ms = d.ms; if (!h.slot || !this.ms) this.ms = d.ms;
    // both models on one hand (they can meet when hands cross): the one that had its hand first keeps it, the other goes looking again
    const old = this.has(h), twin = !this.split && hand && this.has(o) && same(hand.box, this.box(o, h.sent)) && (!old || h.since > o.since); h.holds = !!hand && !twin;
    if (twin) { if (h.box) this.follower?.postMessage({ type: 'drop', slot: h.slot }); h.box = null; h.path = []; h.seen = -1e9; }
    else { if (hand) { if (!old) h.since = now; h.box = hand.box; h.found = d.id; h.seen = now; } else if (!this.has(h)) h.box = null; this.pass(h, d.id, hand); }
    this.feed();
  }
  /** Hand the answer on: to the follower, or straight to the game when there is no follower. */
  pass(h, id, hand) {
    if (this.follower) { this.follower.postMessage({ type: 'hand', slot: h.slot, id, hand, wait: performance.now() - h.sent + Math.max(h.ms, this.every(h, true, this.has(this.hands[1 - h.slot]), 0)) }); return; }
    this.show(hand ? [{ ...hand, hand: `${h.slot}.0` }] : [], h.sent);
  }
  /** The face keeps the shape the head finder last saw and moves with the followed eyes. */
  showHead(eyes, slot) { this.onHead(this.faces[slot].map((p) => ({ x: 1 - (eyes.x + p.x), y: eyes.y + p.y })), slot); }
  /** Positions are mirrored here, like the picture on screen. */
  show(tips, t) { const now = performance.now(); this.delay += (now - t - this.delay) * 0.1; if (tips.length) this.seen = now; this.onTips(tips.map((q) => ({ x: 1 - q.x, y: q.y, finger: q.finger, hand: q.hand })), t); }
}
/** Do two boxes hold the same hand? */
function same(a, b) { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w <= 0 || h <= 0) return false; const A = (a[2] - a[0]) * (a[3] - a[1]), B = (b[2] - b[0]) * (b[3] - b[1]); return (w * h) / Math.min(A, B) > 0.6; }
