// Renderer and the flat "world": 10 units tall, centred on the screen. Nothing is lit; every colour comes out exactly as drawn.
import * as THREE from 'three';
import { Paper } from './paper.js';
export const WORLD_H = 10;
/** Half the width of the world under which the screen counts as upright: a phone that is not turned sideways (4:5 in style.css). */
export const UPRIGHT = 4;
THREE.ColorManagement.enabled = false;

/** Does the browser use a real graphics card here? If not, the processor has to play graphics card, and a plain 2D canvas is much less work for it. */
function card() {
  try {
    const x = document.createElement('canvas').getContext('webgl2'); if (!x) return false; const e = x.getExtension('WEBGL_debug_renderer_info'), name = `${x.getParameter(x.RENDERER)} ${e ? x.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''}`; x.getExtension('WEBGL_lose_context')?.loseContext(); return !/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(name);
  } catch { return false; }
}
function graphics(canvas, real) {
  if (!real) return new Paper(canvas); const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x000000, 0); return renderer;
}
export function setupScene(canvas, soft = !card()) {
  let renderer; try { renderer = graphics(canvas, !soft); } catch (e) { console.warn('no graphics card: ' + e.message); soft = true; const c = canvas.cloneNode(); canvas.replaceWith(c); renderer = new Paper(c); }
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 200); camera.position.z = 100;
  const view = {
    renderer, scene, camera, soft, w: 1, h: 1, hw: 8, dpr: 1,
    /** The graphics card gave up and does not come back: go on without it. */
    paper() { if (view.soft) return; view.soft = true; const c = document.getElementById('gl'), n = c.cloneNode(); c.replaceWith(n); view.renderer = new Paper(n); view.resize(view.w, view.h, view.dpr); },
    resize(w, h, maxDpr = 1.5) {
      view.w = w; view.h = h; view.dpr = Math.min(devicePixelRatio || 1, maxDpr); view.hw = (WORLD_H / 2) * (w / h);
      camera.left = -view.hw; camera.right = view.hw; camera.updateProjectionMatrix(); view.renderer.setPixelRatio(view.dpr); view.renderer.setSize(w, h, false);
    },
    toWorld: (px, py) => ({ x: (px / view.w * 2 - 1) * view.hw, y: (1 - py / view.h * 2) * (WORLD_H / 2) }),
    toPx: (x, y) => ({ x: (x / view.hw + 1) / 2 * view.w, y: (1 - y / (WORLD_H / 2)) / 2 * view.h }),
    unit: () => view.h / WORLD_H,
  };
  let gone = 0; if (!soft) { canvas.addEventListener('webglcontextlost', () => { console.warn('the graphics card stopped'); gone = setTimeout(() => view.paper(), 3000); }); canvas.addEventListener('webglcontextrestored', () => clearTimeout(gone)); }
  return view;
}
