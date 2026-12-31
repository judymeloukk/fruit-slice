// Flat pictures in the 3D scene: no lights, exact colours, and a flip-book of up to three frames per picture.
import * as THREE from 'three';
export const boil = { value: 0 };
const vert = `varying vec2 v; uniform float frame, frames; void main(){ v = vec2((uv.x + mod(frame, frames)) / frames, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const frag = `varying vec2 v; uniform sampler2D map; uniform vec3 tint; uniform float alpha; void main(){ vec4 c = texture2D(map, v); gl_FragColor = vec4(c.rgb * tint, c.a) * alpha; }`;

/** Each picture is uploaded once. */
const textures = new Map();
export function texture(c) { let t = textures.get(c); if (!t) { t = new THREE.CanvasTexture(c); t.premultiplyAlpha = true; t.anisotropy = 4; t.frames = c.frames || 1; textures.set(c, t); } return t; }
export const forget = (c) => { textures.get(c)?.dispose(); textures.delete(c); };

export function flat(map, tint = '#ffffff') {
  const u = { map: { value: map }, tint: { value: new THREE.Color(tint) }, alpha: { value: 1 }, frame: boil, frames: { value: map.frames } };
  const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  Object.defineProperty(m, 'opacity', { get: () => u.alpha.value, set: (v) => { u.alpha.value = v; } });
  Object.defineProperty(m, 'map', { get: () => u.map.value, set: (t) => { u.map.value = t; u.frames.value = t.frames; } }); return m;
}
