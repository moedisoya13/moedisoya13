// The stage tools/catalog/film.mjs films on: one fighter in one frame of one clip, drawn by the game's own runtime,
// through a flat (orthographic) camera a given number of metres wide, so that panes filmed at one width compare as they are.
import * as THREE from 'three';
import { loadMeshSplats, loadMeshLight, type MeshSplatAsset } from '../src/splat';
import { Rig } from '../src/rig';
import { patch, setMode, floorOf, castOf, comMarks } from './look';

interface Clip { frames: { move: number[]; q: number[][] }[] }
/** a pane: whose splats (as film.mjs serves them), which clip, and how he is drawn */
interface Pane { splats: string; clip: string; grad?: boolean; mode?: string; lit?: number; com?: boolean; light?: string; own?: boolean; shade?: 'cel' | 'brush'; cast?: boolean; key?: [number, number, number]; cel?: [number, number, number, number] }
/** where from (`rest`: standing with his arms down, not in the clip): `at` a bone (or 'feet', 'body') the camera looks at, followed frame by frame or held at its middle over `hold` */
interface Shot { w: number; h: number; wide: number; at: string; off?: [number, number, number]; yaw: number; pitch: number; frame: number; hold?: [number, number]; rest?: boolean }

const cv = document.getElementById('cv') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
renderer.setClearColor(0x8b8b8b); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const assets = new Map<string, MeshSplatAsset>(), clips = new Map<string, Clip>();
interface Set { rig: Rig; scene: THREE.Scene; marks: ReturnType<typeof comMarks> }
const sets = new Map<string, Set>();

const setOf = async (p: Pane): Promise<Set> => {
  const key = `${p.splats}|${p.grad ?? true}|${p.light ?? ''}|${p.cast ?? false}`;
  let s = sets.get(key);
  if (!s) {
    if (!assets.has(p.splats)) assets.set(p.splats, await loadMeshSplats(p.splats, '/film/splats/'));
    if (p.light) await loadMeshLight(assets.get(p.splats)!, p.light);          // (the light prototype's files: before the material is made)
    const rig = new Rig(assets.get(p.splats)!), scene = new THREE.Scene();
    patch(rig.mat, p.grad ?? true); scene.add(rig.root); floorOf(scene, new THREE.Vector3(0, 0, 0.1)); if (p.cast) castOf(scene, new THREE.Vector3(0, 0, 0.1));
    sets.set(key, s = { rig, scene, marks: comMarks(scene) });
  }
  return s;
};
const spot = (rig: Rig, at: string): THREE.Vector3 => {
  rig.root.updateMatrixWorld(true);
  const w = (n: string) => rig.bone(n).getWorldPosition(new THREE.Vector3());
  if (at === 'feet') { const v = w('footL').add(w('footR')).multiplyScalar(0.5); v.y = 0; return v; }
  if (at === 'body') { const v = w('hips'); v.y = 0; return v; }
  if (at === 'hands') return w('handL').add(w('handR')).multiplyScalar(0.5);
  return w(at);
};

const api = {
  async draw(p: Pane, s: Shot) {
    const S = await setOf(p);
    if (!clips.has(p.clip)) clips.set(p.clip, (await (await fetch(p.clip)).json()) as Clip);
    const F = clips.get(p.clip)!.frames, show = (i: number) => { if (s.rest) { S.rig.sheetPose(false); return; } const f = F[Math.max(0, Math.min(F.length - 1, i))]; S.rig.frame(f.move, f.q); };
    const c = new THREE.Vector3();
    if (s.hold) { const [a, b] = s.hold; let n = 0; for (let i = a; i <= Math.min(b, F.length - 1); i += 3, n++) { show(i); c.add(spot(S.rig, s.at)); } c.multiplyScalar(1 / n); }
    show(s.frame);
    if (!s.hold) c.copy(spot(S.rig, s.at));
    if (s.off) c.add(new THREE.Vector3(...s.off));
    setMode(S.rig.mat, p.mode ?? 'paint', p);
    if (p.key) (S.rig.mat.uniforms.uKeyDir.value as THREE.Vector3).set(...p.key).normalize();
    if (p.cel && S.rig.mat.uniforms.uCel) (S.rig.mat.uniforms.uCel.value as THREE.Vector4).set(...p.cel);
    if (p.lit !== undefined) (S.rig.mat.uniforms.uLit as { value: number }).value = p.lit;
    const m = S.marks, com = p.com ? S.rig.centreOfMass(new THREE.Vector3()) : null;
    m.com.visible = m.ring.visible = m.line.visible = !!com;
    if (com) { m.com.position.copy(com); m.ring.position.set(com.x, 0.001, com.z); m.line.position.set(com.x, 0, com.z); m.line.scale.set(1, com.y, 1); }
    if (cv.width !== s.w || cv.height !== s.h) renderer.setSize(s.w, s.h, false);
    const hw = s.wide / 2, hh = (hw * s.h) / s.w, y = (s.yaw * Math.PI) / 180, q = (s.pitch * Math.PI) / 180;
    const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, 30);
    cam.position.set(c.x + 10 * Math.sin(y) * Math.cos(q), c.y + 10 * Math.sin(q), c.z + 10 * Math.cos(y) * Math.cos(q));
    cam.lookAt(c); cam.updateMatrixWorld(true);
    renderer.render(S.scene, cam);
    return cv.toDataURL('image/jpeg', 0.95);
  },
};
(window as unknown as { __F: typeof api }).__F = api;
