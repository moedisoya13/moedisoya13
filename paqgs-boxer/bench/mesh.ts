// Bench for the painted mesh's splats (bench/mesh.mjs drives it): the statue's pose or any pose, seen as the Python QC
// sees it (tools/mesh/runtime_qc.py: the same orthographic camera, no antialiasing), and the centre of mass.
import * as THREE from 'three';
import { loadMeshSplats, loadMeshLight, setLook, keyLight, type Look } from '../src/splat';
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
  pose(rot: Record<string, [number, number, number]>) { for (const [nm, r] of Object.entries(rot)) rig!.bone(nm).rotation.set(r[0], r[1], r[2]); rig!.refresh(); },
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
  /** How long a frame takes to draw (ms, the median and the quickest of `n`, the picture waited for): the fighters `names`
   *  side by side in frames of their clips, in each look (`cast`: with the shadows they cast). Each look in turn within every
   *  round, so that what else the computer does falls on all of them. */
  async cost(names: string[], looks: { look: Look; cast?: boolean }[], w: number, h: number, wide: number, n: number) {
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.shadowMap.type = THREE.PCFShadowMap;
    const gl = renderer.getContext(), px = new Uint8Array(4), clips = await Promise.all(names.map(async (f) => (await (await fetch(`/clips/1-2-3_new_${f}.json`)).json()) as { frames: { move: number[]; q: number[][] }[] }));
    const make = async (cast: boolean) => {
      const sc = new THREE.Scene(), rs: Rig[] = [];
      for (const [i, f] of names.entries()) { const a = await loadMeshSplats(f, '/splats/'); await loadMeshLight(a); const r = new Rig(a); r.root.position.x = (i - (names.length - 1) / 2) * 1.1; sc.add(r.root); rs.push(r); }
      if (cast) keyLight(sc);
      return { sc, rs };
    };
    const plain = await make(false), shaded = await make(true), hw = wide / 2, hh = (hw * h) / w, cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, 20);
    cam.position.set(0, 1, 8); cam.updateMatrixWorld(true);
    const ms: number[][] = looks.map(() => []);
    for (let k = -2; k < n; k++) for (const [i, L] of looks.entries()) {
      const S = L.cast ? shaded : plain; renderer.shadowMap.enabled = !!L.cast;
      S.rs.forEach((r, j) => { setLook(r.mat, L.look); const F = clips[j].frames, f = F[(20 + (k + 2) * 7) % F.length]; r.frame(f.move, f.q); });
      const t = performance.now(); renderer.render(S.sc, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (k >= 0) ms[i].push(performance.now() - t);
    }
    return looks.map((L, i) => { const a = ms[i].sort((x, y) => x - y); return { ...L, median: a[a.length >> 1], least: a[0] }; });
  },
};
(window as unknown as { __M: typeof api }).__M = api;
