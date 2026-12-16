// pixel-boxer's motion on a painted mesh's skeleton. pixel-boxer poses its own skeleton (SOMA's joints in a T-pose, the
// proportions of an ordinary man); each fighter here has his own proportions and his own weights. A frame of the one is
// turned into a pose of the other so that what matters to the eye and to the ground carries over:
//   feet    the ball of each foot is put where the source's is, scaled by the length of the legs (so a planted foot stays
//           planted, and one that pivots on its ball pivots there), the foot and toes turned as the source's; the knee
//           is found from the lengths of this man's own thigh and shin, bending the way the source's does
//   trunk   every joint turned as the source's (the hips' height scaled as the legs)
//   arms    every joint turned as the source's: the shape of the punch is kept, its reach is this man's own; then a
//           glove that is further into his own head than the source's is into its own (as shares of the two balls'
//           radii) is moved straight out of it, the elbow bending to let it
//   weight  the pelvis is moved over the floor until this man's centre of mass (his own masses: the model's meta) is
//           where the source's is, scaled: the weight goes from foot to foot as the source's does, whatever his build
// Coordinates: x to his left, y up, z ahead (three.js's, and pixel-boxer's), metres. Matrices are nine numbers by rows.
// No dependencies, so the same module runs in the browser and under node (tools/motion/bake.mjs).

export type V3 = [number, number, number];
export type M3 = number[];

/** a frame of the source: each of its joints' rotation and place over the ground (tools/motion/clip.mjs) */
export interface SourceFrame { R: Record<string, M3>; p: Record<string, V3>; com?: V3; balls?: Record<string, V3> }
/** the source's skeleton as it stands in its T-pose */
/** (radius: of the head's ball and of a glove's, whose middles each frame gives in `balls`) */
export interface SourceRig { tpose: Record<string, V3>; radius?: { head: number; glove: number } }
/** what a painted mesh's meta says of its skeleton (splat.ts MeshSplatMeta) */
export interface TargetRig {
  bones: string[];
  parent: Record<string, string>;
  ref: Record<string, number[]>;
  mass?: { kg: number; bones: Record<string, { kg: number; com: number[] }> };
  /** the lowest point of each shoe as he rests, and the head and gloves as balls in their bones' frames (tools/mesh/rig.py shape) */
  shape?: { sole: Record<string, number>; balls: Record<string, { bone: string; c: number[]; r: number }> };
}
export interface RetargetOptions {
  /** how much of the feet's turn-out (as the model stands) the thighs and shins are turned back by: 1 all of it */
  legTwist?: number;
  /** how far the centre of mass is brought to the source's: 0 not at all, 1 all the way */
  balance?: number;
}
/** a pose of the target: each bone's own turn (about its parent, from the rest pose), and the hips moved from their rest */
export interface Pose {
  move: V3;
  local: Record<string, M3>;
  /** in the world, for the checks: each bone's rotation and place, the centre of mass, and what the solve had to give */
  R: Record<string, M3>;
  P: Record<string, V3>;
  com: V3 | null;
  /** metres the hips were lowered so that a leg could reach, the most a leg was still short by, how far the pelvis was
   *  moved for the weight, and how far each glove was moved out of the head */
  drop: number;
  short: number;
  shift: V3;
  out: Record<string, number>;
}

const I3 = (): M3 => [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mul = (A: M3, C: M3): M3 => [
  A[0] * C[0] + A[1] * C[3] + A[2] * C[6], A[0] * C[1] + A[1] * C[4] + A[2] * C[7], A[0] * C[2] + A[1] * C[5] + A[2] * C[8],
  A[3] * C[0] + A[4] * C[3] + A[5] * C[6], A[3] * C[1] + A[4] * C[4] + A[5] * C[7], A[3] * C[2] + A[4] * C[5] + A[5] * C[8],
  A[6] * C[0] + A[7] * C[3] + A[8] * C[6], A[6] * C[1] + A[7] * C[4] + A[8] * C[7], A[6] * C[2] + A[7] * C[5] + A[8] * C[8],
];
const app = (R: M3, v: number[]): V3 => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
const tr = (A: M3): M3 => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]];
const ry = (a: number): M3 => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const rz = (a: number): M3 => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const add = (a: number[], b: number[]): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: number[], b: number[]): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scl = (a: number[], s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: number[]) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: number[]): V3 => scl(a, 1 / (len(a) || 1));
const col = (R: M3, i: number): V3 => [R[i], R[3 + i], R[6 + i]];
const fromCols = (x: number[], y: number[], z: number[]): M3 => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
/** the least turn that takes the direction a to the direction b (both of length 1) */
const arc = (a: number[], b: number[]): M3 => {
  const v = cross(a, b), c = dot(a, b);
  if (c < -0.999999) return I3();
  const f = 1 / (1 + c);
  return [1 - f * (v[1] * v[1] + v[2] * v[2]), f * v[0] * v[1] - v[2], f * v[0] * v[2] + v[1],
    f * v[0] * v[1] + v[2], 1 - f * (v[0] * v[0] + v[2] * v[2]), f * v[1] * v[2] - v[0],
    f * v[0] * v[2] - v[1], f * v[1] * v[2] + v[0], 1 - f * (v[0] * v[0] + v[1] * v[1])];
};

/** a rotation as a quaternion [x, y, z, w] */
export function quat(m: M3): [number, number, number, number] {
  const t = m[0] + m[4] + m[8];
  let q: [number, number, number, number];
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); q = [(m[7] - m[5]) * s, (m[2] - m[6]) * s, (m[3] - m[1]) * s, 0.25 / s]; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); q = [0.25 * s, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
  else if (m[4] > m[8]) { const s = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); q = [(m[1] + m[3]) / s, 0.25 * s, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
  else { const s = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, 0.25 * s, (m[3] - m[1]) / s]; }
  return q;
}

/** the source's joint each bone follows (tools/mesh/rig.py SOMA) */
export const SOMA: Record<string, string> = { hips: 'Hips', abd: 'Spine1', spine2: 'Spine2', chest: 'Chest', neck: 'Neck1', head: 'Head' };
for (const [s, S] of [['L', 'Left'], ['R', 'Right']])
  for (const [b, n] of [['clav', 'Shoulder'], ['upper', 'Arm'], ['fore', 'ForeArm'], ['hand', 'Hand'], ['thigh', 'Leg'], ['shin', 'Shin'], ['foot', 'Foot'], ['toe', 'ToeBase']])
    SOMA[b + s] = S + n;

/** What does not change from frame to frame: the scale, and the turn that takes each bone of the target, as it rests
 *  (arms and legs hanging straight down, the feet turned out as the model stands), to where the source's T-pose has it
 *  (arms straight out to the sides, the feet pointing ahead). */
export function prepare(src: SourceRig, T: TargetRig, o: RetargetOptions = {}) {
  const ref = (b: string) => T.ref[b], seg = (a: string, b: string) => len(sub(ref(a), ref(b)));
  const sl = len(sub(src.tpose.LeftLeg, src.tpose.LeftShin)) + len(sub(src.tpose.LeftShin, src.tpose.LeftFoot));
  const legs = ['L', 'R'].map(s => seg('thigh' + s, 'shin' + s) + seg('shin' + s, 'foot' + s));
  const k = (legs[0] + legs[1]) / 2 / sl;
  const C: Record<string, M3> = {};
  for (const b of T.bones) C[b] = I3();
  const yaw: Record<string, number> = {};
  for (const s of ['L', 'R']) {
    const side = s === 'L' ? 1 : -1;
    for (const b of ['upper', 'fore', 'hand']) C[b + s] = rz((side * Math.PI) / 2);
    const d = sub(ref('toe' + s), ref('foot' + s));
    yaw[s] = Math.atan2(d[0], d[2]);
    C['foot' + s] = C['toe' + s] = ry(-yaw[s]);
    C['thigh' + s] = C['shin' + s] = ry(-yaw[s] * (o.legTwist ?? 1));
  }
  // (the floor under each shoe: the lowest point of its sole as he rests)
  const sole = T.shape ? T.shape.sole : { L: 0, R: 0 };
  return { src, T, k, C, yaw, legs, sole, balance: o.balance ?? 1, floor: { toe: src.tpose.LeftToeBase[1], ankle: src.tpose.LeftFoot[1] } };
}
export type Prepared = ReturnType<typeof prepare>;

/** One frame of the source as a pose of the target. */
export function retarget(K: Prepared, f: SourceFrame): Pose {
  const { T, k, C } = K, ref = (b: string) => T.ref[b] as V3, off = (a: string, b: string) => sub(ref(a), ref(b));
  const R: Record<string, M3> = { root: I3() };
  // every joint turned as the source's (the thighs and shins are solved below)
  for (const b of T.bones) if (b !== 'root') R[b] = mul(f.R[SOMA[b]], C[b]);

  // the ball of each foot where the source's is, and the ankle where this man's foot then has it
  const ankle: Record<string, V3> = {};
  for (const s of ['L', 'R']) {
    const q = f.p[SOMA['toe' + s]];
    const toe: V3 = [k * q[0], ref('toe' + s)[1] - K.sole[s] + k * (q[1] - K.floor.toe), k * q[2]];
    ankle[s] = sub(toe, app(R['foot' + s], off('toe' + s, 'foot' + s)));
  }
  // the middle of the hip joints where the source's is: as high over the ankles' rest as the legs' length gives
  const m = scl(add(f.p.LeftLeg, f.p.RightLeg), 0.5);
  const base = (ref('footL')[1] - K.sole.L + ref('footR')[1] - K.sole.R) / 2;
  const mid: V3 = [k * m[0], base + k * (m[1] - K.floor.ankle), k * m[2]];
  let hips = sub(mid, app(R.hips, sub(scl(add(ref('thighL'), ref('thighR')), 0.5), ref('hips'))));

  const P: Record<string, V3> = {};
  let drop = 0, short = 0;
  const out: Record<string, number> = { L: 0, R: 0 };
  const arms: Record<string, M3> = {};
  for (const s of ['L', 'R']) for (const b of ['upper', 'fore']) arms[b + s] = R[b + s];
  const place = () => { for (const b of T.bones) P[b] = b === 'root' ? [0, 0, 0] : b === 'hips' ? hips : add(P[T.parent[b]], app(R[T.parent[b]], off(b, T.parent[b]))); };
  // a glove no further into his head than the source's is into its own: moved straight out, the elbow bending to let it
  const gloves = () => {
    const B = T.shape && T.shape.balls, rs = K.src.radius;
    if (!B || !rs || !f.balls) return;
    const hc = add(P.head, app(R.head, B.head.c));
    for (const s of ['L', 'R']) {
      const g = B['glove' + s], gc = add(P['hand' + s], app(R['hand' + s], g.c)), d = len(sub(gc, hc));
      const need = Math.min(1, len(sub(f.balls['glove' + s], f.balls.head)) / (rs.head + rs.glove)) * (B.head.r + g.r);
      out[s] = Math.max(0, need - d);
      if (out[s] <= 0) continue;
      const sh = P['upper' + s], l1 = len(off('fore' + s, 'upper' + s)), l2 = len(off('hand' + s, 'fore' + s));
      const wrist = add(P['hand' + s], scl(unit(sub(gc, hc)), out[s])), v = sub(wrist, sh);
      const dd = Math.min(Math.max(len(v), Math.abs(l1 - l2) + 1e-4), (l1 + l2) * 0.9995), u = unit(v), e0 = sub(P['fore' + s], sh);
      const side = unit(sub(e0, scl(u, dot(e0, u)))), a1 = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), up = Math.sqrt(Math.max(0, l1 * l1 - a1 * a1));
      const elbow = add(sh, add(scl(u, a1), scl(side, up))), hand = add(sh, scl(u, dd));
      R['upper' + s] = mul(arc(unit(e0), unit(sub(elbow, sh))), R['upper' + s]);
      R['fore' + s] = mul(arc(unit(sub(P['hand' + s], P['fore' + s])), unit(sub(hand, elbow))), R['fore' + s]);
    }
    place();
  };
  const legsAndAll = () => {
    // the hips lowered until both legs reach their ankles
    drop = 0; short = 0;
    for (const s of ['L', 'R']) {
      const h = add(hips, app(R.hips, off('thigh' + s, 'hips'))), v = sub(ankle[s], h);
      const L = (len(off('shin' + s, 'thigh' + s)) + len(off('foot' + s, 'shin' + s))) * 0.9995, flat = Math.hypot(v[0], v[2]);
      if (len(v) > L && flat < L) drop = Math.max(drop, -v[1] - Math.sqrt(L * L - flat * flat));
    }
    hips = [hips[0], hips[1] - drop, hips[2]];
    for (const s of ['L', 'R']) {
      const h = add(hips, app(R.hips, off('thigh' + s, 'hips'))), l1 = len(off('shin' + s, 'thigh' + s)), l2 = len(off('foot' + s, 'shin' + s));
      const v = sub(ankle[s], h), reach = (l1 + l2) * 0.9995;
      let d = len(v);
      if (d > reach) { short = Math.max(short, d - reach); d = reach; }
      const u = unit(v), hs = col(f.R[SOMA['thigh' + s]], 0);
      // the knee's hinge: the source's, square to this leg
      let hinge = sub(hs, scl(u, dot(hs, u)));
      if (len(hinge) < 1e-6) hinge = [1, 0, 0];
      hinge = unit(hinge);
      const fwd = cross(u, hinge), a1 = (l1 * l1 - l2 * l2 + d * d) / (2 * d), up = Math.sqrt(Math.max(0, l1 * l1 - a1 * a1));
      const knee = add(h, add(scl(u, a1), scl(fwd, up))), foot = add(h, scl(u, d));
      const y1 = unit(sub(h, knee)), y2 = unit(sub(knee, foot));
      R['thigh' + s] = mul(fromCols(hinge, y1, cross(hinge, y1)), C['thigh' + s]);
      R['shin' + s] = mul(fromCols(hinge, y2, cross(hinge, y2)), C['shin' + s]);
    }
    for (const s of ['L', 'R']) for (const b of ['upper', 'fore']) R[b + s] = arms[b + s];
    place();
    gloves();
  };
  const centre = (): V3 | null => {
    if (!T.mass) return null;
    let c: V3 = [0, 0, 0], kg = 0;
    for (const [b, w] of Object.entries(T.mass.bones)) { c = add(c, scl(add(P[b], app(R[b], w.com)), w.kg)); kg += w.kg; }
    return scl(c, 1 / kg);
  };
  legsAndAll();
  let com = centre();
  const start = hips;
  // the pelvis moved over the floor until his centre of mass is over the ground where the source's is
  if (com && f.com && K.balance > 0) {
    const goal = [com[0] + K.balance * (k * f.com[0] - com[0]), com[2] + K.balance * (k * f.com[2] - com[2])];
    for (let i = 0; i < 4; i++) {
      // (the legs are solved again each time: their weight moves with the knees; the height is the one before the lowering)
      hips = [hips[0] + goal[0] - com[0], hips[1] + drop, hips[2] + goal[1] - com[2]];
      legsAndAll();
      com = centre()!;
    }
  }
  const local: Record<string, M3> = {};
  for (const b of T.bones) local[b] = b === 'root' ? I3() : mul(tr(R[T.parent[b]]), R[b]);
  return { move: sub(hips, ref('hips')), local, R, P, com, drop, short, shift: sub(hips, [start[0], hips[1], start[2]]), out };
}
