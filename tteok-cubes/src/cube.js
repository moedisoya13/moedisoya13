// Soft cube (superquadric, like a watermelon grown in a box) + two-pass render for the gouache compositor.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { FACES, SQ_N, LIGHT, faceP, gouache, newCanvas } from './engine.js';

export function makeGeometry(n = SQ_N, seg = 56) {
  const pos = [], nor = [], uv = [], idx = [];
  const geo = new THREE.BufferGeometry();
  FACES.forEach((face, fi) => {
    const base = pos.length / 3;
    for (let j = 0; j <= seg; j++) {
      for (let i = 0; i <= seg; i++) {
        const u = (i / seg) * 2 - 1, v = (j / seg) * 2 - 1;
        const p = faceP(face, u, v);
        const s = 1 / Math.pow(Math.abs(p[0]) ** n + Math.abs(p[1]) ** n + Math.abs(p[2]) ** n, 1 / n);
        let x = p[0] * s, y = p[1] * s, z = p[2] * s;
        const g = [Math.sign(x) * Math.abs(x) ** (n - 1), Math.sign(y) * Math.abs(y) ** (n - 1), Math.sign(z) * Math.abs(z) ** (n - 1)];
        const gl = Math.hypot(g[0], g[1], g[2]);
        // Soft sag: a little shorter, a little wider at the bottom.
        const widen = 1 + 0.035 * -y;
        pos.push(x * widen, y * 0.965, z * widen);
        nor.push(g[0] / gl, g[1] / gl, g[2] / gl);
        uv.push((u + 1) / 2, (v + 1) / 2);
      }
    }
    const start = idx.length;
    for (let j = 0; j < seg; j++) {
      for (let i = 0; i < seg; i++) {
        const a = base + j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    geo.addGroup(start, idx.length - start, fi);
  });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

const R = 2048; // supersampled render size
let renderer, scene, camera, mesh, lightMat, geometry;
const PITCH = (24 * Math.PI) / 180;
export const HERO_YAW = (-32 * Math.PI) / 180;
const HALF = 1.3;

function init() {
  if (renderer) return;
  const canvas = newCanvas(R, R);
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(R, R, false);
  renderer.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 0.1, 20);
  geometry = makeGeometry();
  mesh = new THREE.Mesh(geometry, []);
  scene.add(mesh);
  lightMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { L: { value: new THREE.Vector3(...LIGHT) }, V: { value: new THREE.Vector3(0, 0, 1) } },
    vertexShader: `varying vec3 vN; varying vec3 vW;
      void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vW; uniform vec3 L; uniform vec3 V;
      void main(){ vec3 N = normalize(vN);
        float d = dot(N, L) * 0.5 + 0.5;
        float ao = mix(0.78, 1.0, smoothstep(-0.95, 0.1, vW.y));
        float s = pow(max(dot(N, normalize(L + V)), 0.0), 38.0);
        gl_FragColor = vec4(d * ao, s, 0.0, 1.0); }`,
  });
}

function setView(yaw, pitch) {
  mesh.rotation.set(0, yaw, 0);
  camera.position.set(0, Math.sin(pitch) * 6, Math.cos(pitch) * 6);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  // Light and view vectors are fixed in the camera's frame so every turn frame is lit alike.
  const q = camera.quaternion;
  lightMat.uniforms.L.value.set(...LIGHT).applyQuaternion(q).normalize();
  lightMat.uniforms.V.value.set(0, 0, 1).applyQuaternion(q).normalize();
}

function grab() {
  const c = newCanvas(R, R), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(renderer.domElement, 0, 0);
  return x.getImageData(0, 0, R, R);
}

export function makeMaterials(texCanvases) {
  return texCanvases.map((cv) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
  });
}

// view: {yaw, pitch}. Returns a size x size canvas with transparent background.
export function renderCube(materials, def, size, view = {}) {
  init();
  setView(view.yaw ?? HERO_YAW, view.pitch ?? PITCH);
  mesh.material = materials;
  renderer.render(scene, camera);
  const alb = grab();
  mesh.material = lightMat;
  renderer.render(scene, camera);
  const lit = grab();
  mesh.material = materials;
  const out = gouache(alb, lit, R, R, { seed: def.seed * 5 + 2, gloss: def.gloss, shadowTint: def.shadowTint, deepTint: def.deepTint });
  const big = newCanvas(R, R);
  big.getContext('2d').putImageData(out, 0, 0);
  const cv = newCanvas(size, size), ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(big, 0, 0, size, size);
  return cv;
}

// Binary glTF with the six painted faces as base-colour textures.
export async function exportGLB(texCanvases, def, texSize = 1024) {
  const mats = texCanvases.map((cv, i) => {
    const small = newCanvas(texSize, texSize), sx = small.getContext('2d');
    sx.imageSmoothingQuality = 'high';
    sx.drawImage(cv, 0, 0, texSize, texSize);
    const t = new THREE.CanvasTexture(small);
    t.colorSpace = THREE.SRGBColorSpace;
    t.userData.mimeType = 'image/jpeg';
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 1 - (def.gloss || 0) * 0.6, metalness: 0 });
    m.name = `${def.id}_${FACES[i]}`;
    return m;
  });
  const m = new THREE.Mesh(makeGeometry(SQ_N, 40), mats);
  m.name = `tteok_cube_${def.id}`;
  const buf = await new GLTFExporter().parseAsync(m, { binary: true });
  let s = '';
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
