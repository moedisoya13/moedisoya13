// A painted fighter's skeleton and its splats: the joints the model was built on (its own proportions), in the rest pose
// (limbs hanging straight) or the pose it was made in (the sheet's, or the statue's).
// Two kinds of model: the sheet-painted splats (tools/build.py: the 20 bones below, each bound by a turn about z), and
// the painted mesh's (tools/mesh/splats.py: the skeleton read from the model's meta, pixel-boxer's 22 joints and a root,
// each bound by a three.js Euler XYZ turn), which also carry each bone's mass and its middle (centreOfMass).
import * as THREE from 'three';
import { splatAsset, splatMesh, meshSplatMesh, type SplatModelId, type MeshSplatAsset, type MeshSplatMeta, type SplatMeta } from './splat';

/** the sheet-painted models' bones */
export const BONES = ['root', 'hips', 'abd', 'chest', 'neck', 'head', 'clavL', 'upperL', 'foreL', 'handL', 'clavR', 'upperR', 'foreR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'] as const;
export type BoneName = (typeof BONES)[number];
export const PARENT: Record<BoneName, BoneName | null> = {
  root: null, hips: 'root', abd: 'hips', chest: 'abd', neck: 'chest', head: 'neck',
  clavL: 'chest', upperL: 'clavL', foreL: 'upperL', handL: 'foreL',
  clavR: 'chest', upperR: 'clavR', foreR: 'upperR', handR: 'foreR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL',
  thighR: 'hips', shinR: 'thighR', footR: 'shinR',
};

export class Rig {
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  /** the bones' names, in the order of `bones` (and of the splats' bone indices) */
  readonly names: readonly string[];
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private readonly meta: SplatMeta | MeshSplatMeta;
  private readonly at = new THREE.Vector3();

  /** a sheet-painted model by name (loadSplats first), or a painted mesh's splats (loadMeshSplats) */
  constructor(readonly model: SplatModelId | MeshSplatAsset) {
    const mesh = typeof model !== 'string';
    const M = (this.meta = mesh ? model.meta : splatAsset(model).meta);
    this.names = mesh ? model.meta.bones : BONES;
    const parent = (nm: string): string | null => (mesh ? model.meta.parent[nm] ?? null : PARENT[nm as BoneName]);
    for (const nm of this.names) {
      const p = parent(nm), o = M.ref[nm], q = p ? M.ref[p] : [0, 0, 0];
      const bn = new THREE.Bone(); bn.name = nm; bn.position.set(o[0] - q[0], o[1] - q[1], o[2] - q[2]); this.bones.push(bn);
    }
    for (const nm of this.names) { const p = parent(nm); if (p) this.bone(p).add(this.bone(nm)); }
    this.root.add(this.bones[0]);
    // the splats are bound in the pose they were made in
    this.sheetPose(true);
    const skeleton = new THREE.Skeleton(this.bones);
    const sp = mesh ? meshSplatMesh(model, skeleton, 1) : splatMesh(splatAsset(model), skeleton, 1);
    this.sheetPose(false);
    this.mesh = sp.mesh; this.mat = sp.mat as THREE.ShaderMaterial;
    this.root.add(this.mesh);
  }
  bone(nm: string) {
    const i = this.names.indexOf(nm);
    if (i < 0) throw new Error(`no bone "${nm}" in this rig`);
    return this.bones[i];
  }
  /** the pose the model was made in (true: the sheet's or the statue's) or the rest pose; every joint's turn is set */
  sheetPose(on: boolean) {
    for (const b of this.bones) b.rotation.set(0, 0, 0);
    if (on) for (const [nm, a] of Object.entries(this.meta.bind)) {
      const r = this.bone(nm).rotation;
      if (typeof a === 'number') r.set(0, 0, a);
      else r.set(a[0], a[1], a[2]);
    }
    const h = this.meta.ref.hips, r = this.meta.ref.root ?? [0, 0, 0];
    this.bone('hips').position.set(h[0] - r[0], h[1] - r[1] - (on ? this.meta.lift : 0), h[2] - r[2]);
    this.root.updateMatrixWorld(true);
  }
  /** A frame of a clip (tools/motion/bake.mjs, or src/retarget.ts as it runs): the hips moved from where they rest, and each
   *  bone's own turn as a quaternion [x, y, z, w], in the order of `names`. */
  frame(move: readonly number[], q: readonly (readonly number[])[]) {
    for (let i = 0; i < this.bones.length; i++) this.bones[i].quaternion.set(q[i][0], q[i][1], q[i][2], q[i][3]);
    const h = this.meta.ref.hips, r = this.meta.ref.root ?? [0, 0, 0];
    this.bone('hips').position.set(h[0] - r[0] + move[0], h[1] - r[1] + move[1], h[2] - r[2] + move[2]);
    this.root.updateMatrixWorld(true);
  }
  /** all that moves (kg), or null for a model without masses */
  get kg() { return 'mass' in this.meta && this.meta.mass ? this.meta.mass.kg : null; }
  /** The centre of mass in world coordinates, as the bones stand now: each bone's mass at its middle (kept in the bone's
   *  own frame), so it follows the skinning exactly. Null for a model without masses (the sheet-painted ones). */
  centreOfMass(out = new THREE.Vector3()): THREE.Vector3 | null {
    const mass = 'mass' in this.meta ? this.meta.mass : undefined;
    if (!mass) return null;
    this.root.updateMatrixWorld(true);
    out.set(0, 0, 0);
    let kg = 0;
    for (const [nm, b] of Object.entries(mass.bones)) { out.addScaledVector(this.at.fromArray(b.com).applyMatrix4(this.bone(nm).matrixWorld), b.kg); kg += b.kg; }
    return out.divideScalar(kg);
  }
}
