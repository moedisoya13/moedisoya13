// A painted fighter's skeleton and its splats: the joints the model was built on (its own proportions), in the rest pose
// (limbs hanging straight) or the pose it was made in (the sheet's, or the statue's).
// Two kinds of model: the sheet-painted splats (tools/build.py: the 20 bones below, each bound by a turn about z), and
// the painted mesh's (tools/mesh/splats.py: the skeleton read from the model's meta, pixel-boxer's 22 joints and a root,
// each bound by a three.js Euler XYZ turn), which also carry each bone's mass and its middle (centreOfMass). A painted
// mesh's model may also list deform bones (tools/mesh/model.py: twist bones along the limbs, the fingers' bones): they
// come after the control bones, are never animated, and are set by their rules whenever the control bones change
// (refresh), as tools/mesh/model.py world sets them.
import * as THREE from 'three';
import { splatAsset, splatMesh, meshSplatMesh, type SplatModelId, type MeshSplatAsset, type MeshSplatMeta, type SplatMeta, type DeformBone } from './splat';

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
  /** how closed the fists are (0 open, as the statue; 1 closed) */
  fist = 1;
  private readonly deformBones: readonly DeformBone[];
  private readonly controls: number;
  private readonly q = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly binds = new Map<string, THREE.Quaternion>();

  /** a sheet-painted model by name (loadSplats first), or a painted mesh's splats (loadMeshSplats) */
  constructor(readonly model: SplatModelId | MeshSplatAsset) {
    const mesh = typeof model !== 'string';
    const M = (this.meta = mesh ? model.meta : splatAsset(model).meta);
    this.deformBones = mesh ? model.meta.deform ?? [] : [];
    this.controls = mesh ? model.meta.bones.length : BONES.length;
    this.names = mesh ? [...model.meta.bones, ...this.deformBones.map((d) => d.name)] : BONES;
    const dmap = new Map(this.deformBones.map((d) => [d.name, d]));
    const parent = (nm: string): string | null => (dmap.get(nm)?.parent ?? (mesh ? model.meta.parent[nm] ?? null : PARENT[nm as BoneName]));
    const ref = (nm: string) => dmap.get(nm)?.ref ?? M.ref[nm];
    for (const d of this.deformBones) if (d.rule === 'twist') { const a = (M as MeshSplatMeta).bind[d.of]; this.binds.set(d.of, new THREE.Quaternion().setFromEuler(new THREE.Euler(a[0], a[1], a[2], 'XYZ'))); }
    for (const nm of this.names) {
      const p = parent(nm), o = ref(nm), q = p ? ref(p) : [0, 0, 0];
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
    this.refresh(on ? 0 : this.fist);
  }
  /** After the control bones have been turned: the deform bones set by their rules (the fists closed by `fist`), and
   *  every bone's world matrix. twist: D = (the limb's bind)^-1 (its turn) split into a swing S and a twist about the
   *  limb's own length (y) by a; the bone turns (bind) S (t a about y), at the limb's joint. curl: the finger's fist
   *  turn scaled by `fist`. girdle: the shoulder blade, a child of its clavicle that does not turn of its own. */
  refresh(fist = this.fist) {
    const [D, T, Y, one] = this.q; one.identity();
    for (const d of this.deformBones) {
      const b = this.bone(d.name);
      if (d.rule === 'twist') {
        const of = this.bone(d.of), qb = this.binds.get(d.of)!;
        D.copy(qb).invert().multiply(of.quaternion);
        if (D.w < 0) D.set(-D.x, -D.y, -D.z, -D.w);
        const a = 2 * Math.atan2(D.y, D.w);
        T.set(0, Math.sin(a / 2), 0, Math.cos(a / 2));
        D.multiply(T.invert());                                         // (the swing)
        Y.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (d.t ?? 1) * a);
        b.quaternion.copy(qb).multiply(D).multiply(Y);
        b.position.copy(of.position);
      } else if (d.rule === 'curl') {
        const c = d.curl!;
        b.quaternion.copy(one).slerp(T.set(c[0], c[1], c[2], c[3]), fist);
      }                                                                   // (girdle: rides with its clavicle, its own turn none)
    }
    this.root.updateMatrixWorld(true);
  }
  /** A frame of a clip (tools/motion/bake.mjs, or src/retarget.ts as it runs): the hips moved from where they rest, and each
   *  bone's own turn as a quaternion [x, y, z, w], in the order of `names`. */
  frame(move: readonly number[], q: readonly (readonly number[])[]) {
    for (let i = 0; i < this.controls; i++) this.bones[i].quaternion.set(q[i][0], q[i][1], q[i][2], q[i][3]);
    const h = this.meta.ref.hips, r = this.meta.ref.root ?? [0, 0, 0];
    this.bone('hips').position.set(h[0] - r[0] + move[0], h[1] - r[1] + move[1], h[2] - r[2] + move[2]);
    this.refresh();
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
