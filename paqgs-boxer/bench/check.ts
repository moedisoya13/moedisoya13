// Bench for the painted models (bench/check.mjs drives it): the bind pose seen exactly as
// the concept sheet was drawn, and turn-arounds in any pose.
import * as THREE from 'three';
import { loadSplats, splatAsset, type SplatModelId } from '../src/splat';
import { Rig, type BoneName } from '../src/rig';

const cv = document.getElementById('cv') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
let rig: Rig | null = null;

const api = {
  async load(name: SplatModelId) {
    await loadSplats();
    if (rig) scene.remove(rig.root);
    const M = splatAsset(name).meta;
    rig = new Rig(name);
    rig.mat.uniforms.uSweat.value = 0;   // dry: the sheet as painted
    scene.add(rig.root);
    return { n: M.n, dims: M.dims };
  },
  /** the pose the sheet was painted in (true) or the rig's rest pose */
  bind(_name: SplatModelId, on: boolean) { rig!.sheetPose(on); },
  pose(rot: Record<string, [number, number, number]>) { for (const [nm, r] of Object.entries(rot)) rig!.bone(nm as BoneName).rotation.set(r[0], r[1], r[2]); },
  /** orthographic, one canvas pixel per `mpp` metres, looking from `yaw` (0 = front) */
  ortho(w: number, h: number, mpp: number, cx: number, topY: number, yaw = 0, pitch = 0) {
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const cam = new THREE.OrthographicCamera(-cx * mpp, (w - cx) * mpp, topY, topY - h * mpp, 0.1, 20);
    const piv = new THREE.Object3D(); piv.rotation.set(-pitch, yaw, 0, 'YXZ'); piv.add(cam); cam.position.set(0, 0, 8); scene.add(piv);
    scene.updateMatrixWorld(true);
    renderer.render(scene, cam);
    scene.remove(piv);
    return cv.toDataURL('image/png');
  },
  scale(v: number) { rig!.mat.uniforms.uScale.value = v; },
};
(window as unknown as { __S: typeof api }).__S = api;
