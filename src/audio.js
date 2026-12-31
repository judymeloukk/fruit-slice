// All sounds are synthesised here; no audio files.
export class Sound {
  constructor() { this.on = localStorage.getItem('fs.sound') !== 'off'; this.ctx = null; this.last = {}; }
  /** Must be called from a click so the browser allows audio. */
  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.9 : 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    this.master.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 1.1, c.sampleRate); for (let k = 0; k < 2; k++) { const e = ir.getChannelData(k); for (let i = 0; i < e.length; i++) e[i] = (Math.random() * 2 - 1) * (1 - i / e.length) ** 3; }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.22; this.verb.connect(vg).connect(this.master);
  }
  setOn(v) { this.on = v; localStorage.setItem('fs.sound', v ? 'on' : 'off'); if (this.ctx) this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.02); }
  ready(key, gap = 0) { if (!this.ctx || !this.on) return false; const n = this.ctx.currentTime; if (n - (this.last[key] ?? -9) < gap) return false; this.last[key] = n; return true; }

  /** Filtered noise with a gliding filter. */
  hiss({ type = 'bandpass', f0, f1, q = 1, dur, vol, at = 0, attack = 0.005, verb = 0, rate = 1 }) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = rate;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master); if (verb) g.connect(this.verb); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  tone({ type = 'sine', f0, f1 = f0, dur, vol, at = 0, attack = 0.004, verb = 0 }) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); if (verb) g.connect(this.verb); o.start(t); o.stop(t + dur + 0.05);
  }
  swoosh(speed = 1) { if (!this.ready('swoosh', 0.16)) return; const k = 0.85 + Math.random() * 0.4; this.hiss({ f0: 900 * k, f1: 3600 * k, q: 1.6, dur: 0.17, vol: Math.min(0.5, 0.2 + speed * 0.012), attack: 0.05 }); this.hiss({ type: 'highpass', f0: 5200, f1: 8200, dur: 0.1, vol: 0.05, attack: 0.03 }); }
  slice(size = 1, hard = false) {
    if (!this.ready('slice', 0.025)) return; const k = (0.9 + Math.random() * 0.25) / size;
    this.hiss({ type: 'highpass', f0: 3800, f1: 1800, dur: 0.05, vol: 0.4 });
    this.hiss({ f0: 1500 * k, f1: 260 * k, q: 3.2, dur: 0.16, vol: 0.9, at: 0.012 }); this.hiss({ f0: 620 * k, f1: 1700 * k, q: 6, dur: 0.12, vol: 0.4, at: 0.06, rate: 0.6 });
    this.tone({ f0: 210 * k, f1: 62, dur: 0.14, vol: 0.55 }); if (hard) this.tone({ type: 'triangle', f0: 900, f1: 300, dur: 0.06, vol: 0.4 });
  }
  toss() { if (this.ready('toss', 0.07)) this.hiss({ type: 'lowpass', f0: 240, f1: 900, q: 0.8, dur: 0.24, vol: 0.24, attack: 0.08 }); }
  combo(n) { if (!this.ready('combo')) return; const s = [523, 659, 784, 988, 1175, 1319]; for (let i = 0; i < Math.min(6, n); i++) { this.tone({ type: 'triangle', f0: s[i], dur: 0.42, vol: 0.26, at: i * 0.06, verb: 1 }); this.tone({ f0: s[i] * 2.01, dur: 0.3, vol: 0.1, at: i * 0.06, verb: 1 }); } }
  critical() { if (!this.ready('crit')) return; for (const [f, a] of [[1480, 0], [2217, 0.03], [2960, 0.07], [3729, 0.12]]) this.tone({ f0: f, dur: 0.6, vol: 0.13, at: a, verb: 1 }); this.hiss({ type: 'highpass', f0: 2500, f1: 9000, dur: 0.35, vol: 0.22, verb: 1 }); }
  crown(level) { if (!this.ready('crown')) return; const s = [523, 659, 784, 1047, 1319, 1568, 2093].slice(Math.max(0, 3 - level), 6 + (level > 3)); s.forEach((f, i) => { this.tone({ type: 'triangle', f0: f, dur: 0.5, vol: 0.3, at: 0.3 + i * 0.075, verb: 1 }); this.tone({ f0: f * 2, dur: 0.35, vol: 0.09, at: 0.3 + i * 0.075, verb: 1 }); }); }
  /** Slide whistle down, boing, and tiny feet running off. */
  uncrown() { if (!this.ready('uncrown')) return; this.tone({ f0: 1250, f1: 260, dur: 0.85, vol: 0.2, attack: 0.03 }); this.tone({ type: 'triangle', f0: 120, f1: 330, dur: 0.12, vol: 0.34, at: 0.95 }); this.tone({ type: 'triangle', f0: 330, f1: 150, dur: 0.22, vol: 0.26, at: 1.06 }); for (let i = 0; i < 9; i++) this.tone({ type: 'square', f0: i % 2 ? 560 : 470, f1: 300, dur: 0.035, vol: 0.05, at: 1.35 + i * 0.075 }); }
  rare(kind) { if (!this.ready('rare', 0.2)) return; const s = { golden: [1319, 1760], rainbow: [784, 988, 1175, 1568], diamond: [2093, 2637, 3136] }[kind]; s.forEach((f, i) => this.tone({ f0: f, dur: 0.5, vol: 0.11, at: i * 0.06, verb: 1 })); }
  rareHit(kind) { if (!this.ready('rarehit')) return; const s = { golden: [988, 1319, 1976], rainbow: [523, 659, 784, 988, 1175, 1568], diamond: [1568, 2093, 2637, 3136, 4186] }[kind]; s.forEach((f, i) => { this.tone({ type: 'triangle', f0: f, dur: 0.45, vol: 0.24, at: i * 0.05, verb: 1 }); }); if (kind === 'diamond') this.hiss({ type: 'highpass', f0: 9000, f1: 4000, dur: 0.5, vol: 0.2, verb: 1 }); }
  heat(k) { if (this.ready('heat')) for (const [f, a] of k > 0.6 ? [[587, 0], [740, 0.08], [880, 0.16]] : [[587, 0], [740, 0.08]]) this.tone({ type: 'triangle', f0: f, dur: 0.16, vol: 0.2, at: a }); }
  fever() { if (!this.ready('fever')) return; this.hiss({ f0: 300, f1: 6000, q: 1.2, dur: 0.6, vol: 0.4, attack: 0.4 }); [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => { this.tone({ type: 'square', f0: f, dur: 0.11, vol: 0.12, at: 0.1 + i * 0.075, verb: 1 }); this.tone({ type: 'triangle', f0: f * 2, dur: 0.2, vol: 0.12, at: 0.1 + i * 0.075, verb: 1 }); }); this.tone({ f0: 130, f1: 262, dur: 0.6, vol: 0.4, at: 0.1 }); }
  feverEnd() { if (this.ready('feverend')) for (const [f, a] of [[1047, 0], [784, 0.09], [1319, 0.18]]) this.tone({ type: 'triangle', f0: f, dur: 0.35, vol: 0.26, at: a, verb: 1 }); }
  kingComes() { if (!this.ready('king')) return; for (const [f, a, d] of [[131, 0, 0.22], [131, 0.26, 0.14], [196, 0.42, 0.7]]) for (const m of [1, 1.5, 2]) this.tone({ type: 'sawtooth', f0: f * m, dur: d, vol: 0.11, at: a, attack: 0.03, verb: 1 }); }
  stomp() { if (!this.ready('stomp')) return; this.tone({ f0: 95, f1: 32, dur: 0.45, vol: 0.9 }); this.hiss({ type: 'lowpass', f0: 700, f1: 90, dur: 0.3, vol: 0.6 }); }
  kingHit(hurt) { if (!this.ready('kinghit', 0.05)) return; this.tone({ f0: 190 + hurt * 130, f1: 70, dur: 0.16, vol: 0.6 }); this.hiss({ f0: 1300, f1: 320, q: 2.6, dur: 0.14, vol: 0.8 }); this.tone({ type: 'triangle', f0: 420 + hurt * 420, f1: 240 + hurt * 240, dur: 0.12, vol: 0.2, at: 0.03 }); }
  kingFalls() { this.burst(); if (!this.ready('kingfalls')) return; [523, 523, 523, 698, 880, 1047].forEach((f, i) => { const at = 0.25 + [0, 0.1, 0.2, 0.3, 0.44, 0.58][i]; for (const m of [1, 1.26, 1.5]) this.tone({ type: 'triangle', f0: f * m, dur: i > 4 ? 0.9 : 0.22, vol: 0.16, at, verb: 1 }); }); }
  power(kind) {
    if (!this.ready('power')) return; if (kind === 'freeze') { for (const [f, a] of [[2093, 0], [2637, 0.05], [3136, 0.1]]) this.tone({ f0: f, f1: f * 0.97, dur: 0.9, vol: 0.1, at: a, verb: 1 }); this.hiss({ type: 'highpass', f0: 7000, f1: 2500, dur: 0.6, vol: 0.25, verb: 1 }); }
    else if (kind === 'frenzy') for (let i = 0; i < 6; i++) this.tone({ type: 'square', f0: 440 * 1.19 ** i, dur: 0.09, vol: 0.13, at: i * 0.055 }); else for (const [f, a] of [[784, 0], [1568, 0.11]]) this.tone({ type: 'triangle', f0: f, dur: 0.4, vol: 0.34, at: a, verb: 1 });
  }
  miss() { if (!this.ready('miss')) return; this.tone({ type: 'square', f0: 196, f1: 150, dur: 0.2, vol: 0.16 }); this.tone({ type: 'square', f0: 147, f1: 98, dur: 0.34, vol: 0.18, at: 0.15 }); }
  tick(high) { if (this.ready('tick')) this.tone({ type: 'square', f0: high ? 1500 : 1050, dur: 0.045, vol: 0.1 }); }
  gong(f = 110, vol = 0.4) { if (!this.ready('gong')) return; for (const [m, v] of [[1, 1], [1.52, 0.6], [2.03, 0.5], [2.74, 0.35], [3.76, 0.2]]) this.tone({ f0: f * m * 1.01, f1: f * m, dur: 2.4 / Math.sqrt(m), vol: vol * v, verb: 1 }); this.hiss({ type: 'lowpass', f0: 1400, f1: 200, dur: 0.3, vol: 0.2, verb: 1 }); }
  go() { if (!this.ready('go')) return; this.tone({ type: 'triangle', f0: 392, dur: 0.16, vol: 0.3 }); this.tone({ type: 'triangle', f0: 784, dur: 0.5, vol: 0.34, at: 0.1, verb: 1 }); }
  pomHit(n) { if (!this.ready('pom', 0.02)) return; this.hiss({ f0: 1900 + n * 40, f1: 420, q: 3, dur: 0.1, vol: 0.7 }); this.tone({ type: 'triangle', f0: 300 * 2 ** (Math.min(n, 30) / 14), dur: 0.12, vol: 0.24, verb: 1 }); this.tone({ f0: 160, f1: 60, dur: 0.1, vol: 0.4 }); }
  burst() { if (!this.ready('burst')) return; this.hiss({ type: 'lowpass', f0: 5200, f1: 180, dur: 0.7, vol: 1, verb: 1 }); this.tone({ f0: 150, f1: 34, dur: 0.6, vol: 0.9 }); }
  rumble() { if (!this.ready('rumble')) return; this.hiss({ type: 'lowpass', f0: 90, f1: 900, dur: 1.3, vol: 0.6, attack: 1.1 }); this.tone({ type: 'sawtooth', f0: 60, f1: 420, dur: 1.25, vol: 0.12, attack: 1 }); }
  boom() { if (!this.ready('boom')) return; this.hiss({ type: 'lowpass', f0: 7000, f1: 60, dur: 1.9, vol: 1, verb: 1 }); this.tone({ f0: 110, f1: 24, dur: 1.4, vol: 1 }); this.hiss({ type: 'highpass', f0: 3000, f1: 900, dur: 0.25, vol: 0.5 }); }
  /** Fuse hiss while a bomb is in the air. */
  fuse(active) {
    if (!this.ctx) return;
    if (!this.fuseGain) { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 0.9; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 23; lg.gain.value = 1800; l.connect(lg).connect(f.frequency); this.fuseGain = c.createGain(); this.fuseGain.gain.value = 0; s.connect(f).connect(this.fuseGain).connect(this.master); s.start(); l.start(); }
    if (this.fuseOn !== active) { this.fuseOn = active; this.fuseGain.gain.setTargetAtTime(active ? 0.16 : 0, this.ctx.currentTime, 0.05); }
  }
}
