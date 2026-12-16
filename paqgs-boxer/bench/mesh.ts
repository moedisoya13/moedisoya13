// Bench for the painted mesh's splats (bench/mesh.mjs drives it): the statue's pose or any pose, seen as the Python QC
// sees it (tools/mesh/runtime_qc.py: the same orthographic camera, no antialiasing), and the centre of mass.
import * as THREE from 'three';
import { loadMeshSplats } from '../src/splat';
import { Rig } from '../src/rig';

const cv = document.getElementById('cv') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
let rig: Rig | null = null;

const api = {
  async load(name: string) {
    const a = await loadMeshSplats(name, '/splats/');
    if (rig) scene.remove(rig.root);
    rig = new Rig(a);
    scene.add(rig.root);
    return { n: a.meta.n, bones: rig.names.length, kg: rig.kg };
  },
  /** the statue's pose (true) or the rest pose */
  bind(on: boolean) { rig!.sheetPose(on); },
  pose(rot: Record<string, [number, number, number]>) { for (const [nm, r] of Object.entries(rot)) rig!.bone(nm).rotation.set(r[0], r[1], r[2]); rig!.root.updateMatrixWorld(true); },
  /** a frame of a baked clip (tools/motion/bake.mjs) */
  frame(move: number[], q: number[][]) { rig!.frame(move, q); },
  com() { const c = rig!.centreOfMass(); return c ? c.toArray() : null; },
  /** orthographic, `ppm` canvas pixels a metre, the image's middle at `centre` (three.js coordinates), the model turned
   *  by `yaw` about the up axis as the Python Cam turns it (90: seen from its right) */
  ortho(w: number, h: number, ppm: number, centre: [number, number, number], yaw = 0) {
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const hw = w / 2 / ppm, hh = h / 2 / ppm;
    const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, 20);
    const piv = new THREE.Object3D(); piv.position.set(...centre); piv.rotation.set(0, -yaw, 0); piv.add(cam); cam.position.set(0, 0, 8); scene.add(piv);
    scene.updateMatrixWorld(true);
    renderer.render(scene, cam);
    scene.remove(piv);
    return cv.toDataURL('image/png');
  },
};
(window as unknown as { __M: typeof api }).__M = api;
