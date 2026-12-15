// A painted fighter's skeleton and its splats: the joints the model was built on (its own proportions), in the rest pose
// (limbs hanging straight) or the pose the sheet was painted in.
import * as THREE from 'three';
import { splatAsset, splatMesh, type SplatModelId } from './splat';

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
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;

  constructor(readonly model: SplatModelId) {
    const asset = splatAsset(model), M = asset.meta;
    for (const nm of BONES) {
      const p = PARENT[nm], o = M.ref[nm], q = p ? M.ref[p] : [0, 0, 0];
      const bn = new THREE.Bone(); bn.name = nm; bn.position.set(o[0] - q[0], o[1] - q[1], o[2] - q[2]); this.bones.push(bn);
    }
    for (const nm of BONES) { const p = PARENT[nm]; if (p) this.bone(p).add(this.bone(nm)); }
    this.root.add(this.bones[0]);
    // the splats are bound in the pose the sheet was painted in
    this.sheetPose(true);
    const sp = splatMesh(asset, new THREE.Skeleton(this.bones), 1);
    this.sheetPose(false);
    this.mesh = sp.mesh; this.mat = sp.mat as THREE.ShaderMaterial;
    this.root.add(this.mesh);
  }
  bone(nm: BoneName) { return this.bones[BONES.indexOf(nm)]; }
  /** the pose the sheet was painted in (true) or the rest pose */
  sheetPose(on: boolean) {
    const M = splatAsset(this.model).meta;
    for (const [nm, a] of Object.entries(M.bind)) this.bone(nm as BoneName).rotation.set(0, 0, on ? a : 0);
    this.bone('hips').position.y = M.ref.hips[1] - (on ? M.lift : 0);
    this.root.updateMatrixWorld(true);
  }
}
