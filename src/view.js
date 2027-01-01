// Renderer and the flat "world": 10 units tall, centred on the screen. Nothing is lit; every colour comes out exactly as drawn.
import * as THREE from 'three';
export const WORLD_H = 10;
/** Half the width of the world under which the screen counts as upright: a phone that is not turned sideways (4:5 in style.css). */
export const UPRIGHT = 4;
THREE.ColorManagement.enabled = false;

export function setupScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 200); camera.position.z = 100;
  const view = {
    renderer, scene, camera, w: 1, h: 1, hw: 8, dpr: 1,
    resize(w, h, maxDpr = 1.5) {
      view.w = w; view.h = h; view.dpr = Math.min(devicePixelRatio || 1, maxDpr); view.hw = (WORLD_H / 2) * (w / h);
      camera.left = -view.hw; camera.right = view.hw; camera.updateProjectionMatrix(); renderer.setPixelRatio(view.dpr); renderer.setSize(w, h, false);
    },
    toWorld: (px, py) => ({ x: (px / view.w * 2 - 1) * view.hw, y: (1 - py / view.h * 2) * (WORLD_H / 2) }),
    toPx: (x, y) => ({ x: (x / view.hw + 1) / 2 * view.w, y: (1 - y / (WORLD_H / 2)) / 2 * view.h }),
    unit: () => view.h / WORLD_H,
  };
  return view;
}
