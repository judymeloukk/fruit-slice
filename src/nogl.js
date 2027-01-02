// Stands in for the graphics card in a browser that has none (or only an imitation). The hand model itself runs on the processor,
// but its library always passes the picture through a texture and reads it straight back: that is all this knows, a shelf for pictures.
const TEXTURE_2D = 0x0de1, READ = 0x8ca8, DRAW = 0x8ca9, FRAMEBUFFER = 0x8d40, COMPLETE = 0x8cd5, NUMBERS = { 0x0d33: 4096, 0x8869: 16, 0x8872: 16, 0x8b4d: 32, 0x8b4c: 16, 0x8073: 256, 0x88ff: 256, 0x8cdf: 8, 0x8824: 8, 0x8d57: 4, 0x821b: 3, 0x821c: 0 };
const TEXTS = { 0x1f00: 'none', 0x1f01: 'none', 0x1f02: 'WebGL 2.0', 0x8b8c: 'WebGL GLSL ES 3.00' };

class Shelf {
  constructor(canvas) { this.canvas = canvas; this.unit = 0; this.bound = []; this.frames = {}; this.drawingBufferWidth = canvas.width; this.drawingBufferHeight = canvas.height; }
  getParameter(n) { return TEXTS[n] ?? NUMBERS[n] ?? (n === 0x0ba2 || n === 0x0c10 ? new Int32Array(4) : 0); }
  getSupportedExtensions() { return []; } getExtension() { return null; } getContextAttributes() { return { alpha: false, antialias: false }; } isContextLost() { return false; } getError() { return 0; }
  activeTexture(u) { this.unit = u; } bindTexture(t, x) { this.bound[this.unit] = x; } get held() { return this.bound[this.unit]; }
  createTexture() { return {}; } createFramebuffer() { return {}; } bindFramebuffer(t, f) { if (t !== DRAW) this.frames[READ] = f; if (t !== READ) this.frames[DRAW] = f; }
  framebufferTexture2D(t, at, kind, x) { const f = this.frames[t === READ ? READ : DRAW]; if (f) f.picture = x; } checkFramebufferStatus() { return COMPLETE; }
  texStorage2D(t, levels, format, w, h) { const x = this.held; if (x) { x.w = w; x.h = h; x.data = new Uint8Array(w * h * 4); } }
  texImage2D(t, level, inside, a, b, c, d, e, data, offset = 0) {
    const x = this.held; if (!x) return; if (d === undefined) { x.w = c.width; x.h = c.height; x.data = pixels(c); return; }
    x.w = a; x.h = b; x.data = data ? new Uint8Array(data.buffer, data.byteOffset + offset * data.BYTES_PER_ELEMENT, a * b * 4).slice() : new Uint8Array(a * b * 4);
  }
  readPixels(x, y, w, h, format, type, to, offset = 0) {
    const p = this.frames[READ]?.picture; if (!p?.data || !to) return; const out = new Uint8Array(to.buffer, to.byteOffset + offset * to.BYTES_PER_ELEMENT, w * h * 4);
    if (!x && w === p.w) { out.set(p.data.subarray(y * w * 4, (y + h) * w * 4)); return; } for (let r = 0; r < h; r++) out.set(p.data.subarray(((y + r) * p.w + x) * 4, ((y + r) * p.w + x + w) * 4), r * w * 4);
  }
}
const pixels = (c) => { const d = (c.data ? c : c.getContext('2d').getImageData(0, 0, c.width, c.height)).data; return new Uint8Array(d.buffer, d.byteOffset, d.byteLength); };

/** A canvas for the model whose "graphics card" is that shelf. Everything else it may be asked for does nothing. */
export function shelf() {
  const canvas = new OffscreenCanvas(1, 1), gl = new Proxy(new Shelf(canvas), {
    get(o, k) {
      if (k in o) { const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; } if (typeof k !== 'string' || k.startsWith('current')) return undefined; // the library keeps its own notes here
      const n = globalThis.WebGL2RenderingContext?.[k] ?? CODES[k]; if (n !== undefined) return n; if (__DEBUG__) (globalThis.asked ||= {})[k] = 1; return /^[A-Z0-9_]+$/.test(k) ? 0 : k.startsWith('create') || k === 'fenceSync' ? () => ({}) : k === 'getUniformLocation' ? () => null : k === 'getShaderParameter' || k === 'getProgramParameter' ? () => 1 : k === 'clientWaitSync' ? () => 0x911a : () => {};
    },
  });
  canvas.getContext = () => gl; return canvas;
}
const CODES = { TEXTURE_2D, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401, FRAMEBUFFER };
