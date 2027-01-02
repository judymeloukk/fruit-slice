// Which camera, when a computer has more than one. Programs such as OBS, ManyCam or Snap Camera add cameras that are not real, and laptops that
// open with a face have a second, infrared one. Browsers sometimes start with one of those, and then the picture is a logo, black, or grey.
const DARK = /\bIR\b|[Ii]nfra-?[Rr]ed|Windows Hello|\b[Dd]epth\b/, PHONES = /droidcam|iriun|ivcam|epoccam|\bcamo\b|windows virtual camera|phone link/i;
const MADE = /virtual|\bobs\b|snap ?camera|manycam|xsplit|\bv-?cam\b|splitcam|youcam|avatarify|vtube|unity video|\bndi\b|screen ?cap|mmhmm|chromacam|nvidia broadcast|altercam|webcammax|sparkocam|e2esoft/i;
/** 0 a real camera, 1 a phone used as one, 2 made by a program, 3 infrared. */
export const rank = (label) => (DARK.test(label) ? 3 : PHONES.test(label) ? 1 : MADE.test(label) ? 2 : 0);
/** The name without the numbers of its maker: "HD WebCam (0408:a061)". */
export const nice = (label) => label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim();

const KEY = 'fs.camera', BUSY = ['NotReadableError', 'AbortError', 'OverconstrainedError', 'TrackStartError'], FIREFOX = /Firefox\//.test(navigator.userAgent); // Firefox lets the player pick a camera itself, and asks again for another one
const SMALL = { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 30 } };
const label = (s) => s.getVideoTracks()[0]?.label || '', stop = (s) => s.getTracks().forEach((t) => t.stop());

export class Cameras {
  constructor() { this.all = []; this.dead = new Set(); this.onList = null; try { this.choice = localStorage.getItem(KEY); } catch { this.choice = null; } navigator.mediaDevices?.addEventListener?.('devicechange', () => this.list()); }
  /** All cameras of this device. Their names are only told once the camera is allowed. */
  async list() { try { this.all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.label).map((d) => ({ id: d.deviceId, label: d.label })); } catch { /* go on with the one we have */ } this.onList?.(); }
  choose(name) { this.choice = name; this.dead.clear(); try { localStorage.setItem(KEY, name); } catch { /* only for now */ } }
  get wished() { return this.all.find((c) => c.label === this.choice && !this.dead.has(c.label)); }
  /** Real cameras that could stand in for this one. */
  others(now, worst = 1) { return this.all.filter((c) => c.label !== now && !this.dead.has(c.label) && rank(c.label) <= worst).sort((a, b) => rank(a.label) - rank(b.label)); }

  /** A camera that opens: the chosen one or else the browser's own choice, with simpler wishes if it refuses, and at last any other. */
  async open(wanted) {
    const get = (video) => navigator.mediaDevices.getUserMedia({ audio: false, video }), exact = (c) => ({ deviceId: { exact: c.id } }); if (this.choice) await this.list(); const own = this.wished, who = own ? exact(own) : { facingMode: 'user' }; let s = null, bad = null;
    for (const wish of [{ ...wanted, ...who }, { ...SMALL, ...who }, true]) { try { s = await get(wish); break; } catch (e) { bad = e; if (!BUSY.includes(e.name) && !(own && e.name === 'NotFoundError')) throw e; console.warn('camera refused: ' + e.name); } }
    await this.list(); if (!s) for (const c of this.others('')) { try { s = await get({ ...wanted, ...exact(c) }); break; } catch { /* the next one */ } }
    if (!s) throw bad; const now = label(s), better = this.wished ?? (FIREFOX || (!rank(now) && !this.dead.has(now)) ? null : this.others(now, this.dead.has(now) ? 1 : rank(now) - 1)[0]);
    if (better && better.label !== now) { try { const t = await get({ ...wanted, ...exact(better) }); stop(s); s = t; console.warn(`camera: "${better.label}" instead of "${now}"`); } catch (e) { console.warn('camera: ' + e.name); if (rank(now) === 3) { stop(s); throw e; } } } // it may be in use; then the first one it is, unless that one cannot see colours
    this.now = label(s); return s;
  }
}
