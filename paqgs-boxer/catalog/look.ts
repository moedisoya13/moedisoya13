// How the catalogues look at a fighter (catalog/main.ts, catalog/film.ts): the runtime's splat material with their own
// views added (grey, the skin's strain, the discs held rigid), the floor, and the centre of mass drawn over the feet.
import * as THREE from 'three';

/** the catalogue's own views of the runtime's material: grey, the skin's strain, and the discs held rigid (format 1) */
export function patch(mat: THREE.ShaderMaterial, grad: boolean) {
  const rep = (s: string, a: string, b: string) => { if (!s.includes(a)) throw new Error('셰이더에서 바꿀 자리를 찾지 못함: ' + a); return s.split(a).join(b); };
  let vs = mat.vertexShader, fs = mat.fragmentShader;
  vs = rep(vs, 'uniform float uScale;', 'uniform float uScale; uniform float uGrad; varying vec2 vS;');
  vs = rep(vs, 'skinWeight + skinGradU', 'skinWeight + skinGradU * uGrad');
  vs = rep(vs, 'skinWeight + skinGradV', 'skinWeight + skinGradV * uGrad');
  vs = rep(vs, 'vec4 wp = meshSplatWorld(M, au, av);', `vec4 wp = meshSplatWorld(M, au, av);
{ float r0 = uR * uScale; vec3 eu = au / (length(axU) * r0), ev = av / (length(axV) * r0);
  float a = dot(eu, eu), b = dot(eu, ev), c = dot(ev, ev), m = 0.5 * (a + c), d = sqrt(max(0.25 * (a - c) * (a - c) + b * b, 0.0));
  vS = vec2(sqrt(m + d), sqrt(max(m - d, 0.0))); }`);
  fs = rep(fs, 'uniform vec3 uKeyDir;', 'uniform vec3 uKeyDir; uniform float uMode; varying vec2 vS;');
  fs = rep(fs, 'vec3 col = toLinear(textureLod(uAtlas, vTex, 0.0).rgb);', `vec3 col = toLinear(textureLod(uAtlas, vTex, 0.0).rgb);
if (uMode > 0.5) col = vec3(0.36);
if (uMode > 1.5) { float rr = clamp((vS.x - 1.3) / 0.6, 0.0, 1.0), bb = clamp((0.8 - vS.y) / 0.4, 0.0, 1.0);
  col = mix(col, vec3(0.80, 0.05, 0.03), rr); col = mix(col, vec3(0.03, 0.15, 0.85), bb * (1.0 - rr)); }`);
  mat.vertexShader = vs; mat.fragmentShader = fs;
  mat.uniforms.uGrad = { value: grad ? 1 : 0 };
  mat.uniforms.uMode = { value: 0 };
  mat.needsUpdate = true;
}

/** what is drawn: the paint, grey under a key light, or the skin's strain (grey, red where it stretches, blue where it is squeezed) */
export const MODES: [string, string][] = [['paint', '칠'], ['gray', '회색'], ['strain', '살 늘어남']];
export function setMode(mat: THREE.ShaderMaterial, mode: string) {
  const m = MODES.findIndex(([k]) => k === mode);
  (mat.uniforms.uMode as { value: number }).value = m;
  (mat.uniforms.uLit as { value: number }).value = m === 0 ? 0 : 1.3;
}

export function floorOf(scene: THREE.Scene, c: THREE.Vector3) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.MeshBasicMaterial({ color: 0x7e7e7e }));
  disc.rotation.x = -Math.PI / 2; disc.position.set(c.x, -0.003, c.z); scene.add(disc);
  const grid = new THREE.GridHelper(3, 12, 0x6e6e6e, 0x747474); grid.position.set(c.x, -0.002, c.z); scene.add(grid);
}
export function comMarks(scene: THREE.Scene) {
  const red = 0xd7263d;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.028, 0.045, 32), new THREE.MeshBasicMaterial({ color: red, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; scene.add(ring);
  const com = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), new THREE.MeshBasicMaterial({ color: red, depthTest: false }));
  com.renderOrder = 10; scene.add(com);
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
  const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: red, depthTest: false, transparent: true, opacity: 0.7 }));
  line.renderOrder = 10; scene.add(line);
  return { com, ring, line };
}
