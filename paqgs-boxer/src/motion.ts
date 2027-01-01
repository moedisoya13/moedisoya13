// The motion grammar of the painted fighters: an action is written as what the body does, phase by phase, and the pose
// of each frame is solved on the fighter's own skeleton, with his own lengths and weights (the model's meta).
//   feet     where the ball of each foot is on the floor, how the foot is turned and how far its heel is raised: a foot
//            that pivots turns on its ball, which stays where it is. A foot that steps leaves the floor, and while it
//            is off it carries nothing
//   weight   where the floor pushes him (the pressure under his feet: on the rear ball, on the front foot, or shared
//            between them; under the one foot that is down while the other steps). His centre of mass (each bone's
//            mass at its middle) is not told: it goes where that push carries it, by the pendulum's law (`carry`),
//            and the pelvis is moved over the floor until it is there
//   chain    the turn goes up the body in order, each link starting a little after the one below: pelvis, chest,
//            shoulder, and last the fist
//   fist     the glove's middle goes from the guard to a point in the world (where the other man's head is) along a
//            line (jab, cross) or round a bend (hook: the bend turns with the trunk, which carries the fist round),
//            fastest as it lands; the arm is solved to put it there, the elbow on the side the punch asks for. A glove
//            not punching is kept at the guard, by the head
// Coordinates: x to his left, y up, z ahead (three.js's), metres, radians. No dependencies: the browser and node run the
// same file (tools/motion/author.mjs writes a clip that Rig.frame plays).
import { type V3, type M3, I3, mul, app, tr, rx, ry, rz, add, sub, scl, dot, cross, len, unit, fromCols } from './m3.ts';
import type { TargetRig } from './retarget.ts';

const DEG = Math.PI / 180;
/** pixel-boxer's man: the length of his leg, and where the balls of his feet are in his guard (his own size) */
const SOURCE = { leg: 0.83, ball: { L: [0.103, 0.328], R: [-0.247, -0.153] } };

/** The shoulder's rhythm: the shoulder girdle (the clavicle joint, `clav`, and the shoulder blade riding with it) takes
 *  a share of where the upper arm points, as a body's does, so that the shoulder opens when the arm goes back and
 *  closes round when it reaches across, and rises when the arm is raised. Measured in the chest's frame from the
 *  scapular plane (`plane` ahead of the side): behind it the girdle is drawn back (retraction) by `back` of the arm's
 *  angle, ahead of it pushed forward (protraction) by `front`; above `from` of elevation (0 hanging) it is raised by
 *  `lift`. The turn back or forward is scaled by how far the arm is out from the body (the sine of its elevation); each
 *  part is capped at `most` (degrees). Starting values inside the textbook ranges (the clavicle's protraction and
 *  retraction about 15-30 degrees, its elevation about 30-45 over the arm's full raise; the girdle's share of the arm's
 *  raise about a third: Inman, Saunders and Abbott 1944), set by the skin's measure (tools/mesh/deform_qc.py). The
 *  punches' own push of the shoulder (Controls.clav) is added on top. */
export const RHYTHM = { plane: 30, back: 0.33, front: 0.15, from: 30, lift: 0.2, most: { back: 25, front: 15, lift: 30 }, passes: 3 };

/** The body's ranges every written action keeps to (degrees; `rangesHeld`).
 *    behind  how far an upper arm may point behind its shoulder girdle's plane (the plane of the girdle's side-to-side
 *            and up axes): the shoulder joint's horizontal extension, about 45 in the clinical ranges. The girdle's own
 *            retraction (RHYTHM, up to 25) comes on top of it, so the arm may go that much further behind the chest.
 *    waist   how far the chest may turn against the pelvis (the waist's twist, shared by abd, spine2 and chest): a
 *            standing trunk turns about 40-50 each way in the clinical ranges; 45 is taken as the top of a man's. A
 *            written action may ask for more (a drawn, not a measured, body: `oneTwoHook`'s `waist`). */
export const RANGE = { behind: 45, waist: 45 };

export type Side = 'L' | 'R';
/** Where the guard's gloves are: from the head's middle, in (the head's radius + the glove's), x to his left, y up, z ahead,
 *  turned half as far as the chest: by his cheeks, his eyes over them, the lead one ahead, the rear one by the jaw. */
export const GUARD: Record<Side, V3> = { L: [0.5, -0.95, 1.2], R: [-0.66, -0.9, 0.7] };
/** a glove: s 0 at the guard, 1 at `to`, round a bend if given: `by` (a point in the world) or `frame` (a point in the
 *  chest's frame from that shoulder's joint, x outward: it turns with the trunk, so the trunk carries the fist round).
 *  `ride` (a point in the chest's frame from that shoulder's joint, x outward) in place of `to`: s 1 holds the glove at
 *  that point of the chest, so the arm keeps its shape and the trunk's turn alone moves the fist */
export interface Glove { s: number; to: V3 | null; by?: V3 | null; frame?: V3 | null; ride?: V3 | null }
/** what the body is told for one frame */
/** a foot: turned, its heel raised (turning on the ball), where its ball is over the floor and how high, and whether it is down */
export interface Foot { yaw: number; heel: number; at: [number, number]; lift: number; down: boolean }
export interface Controls {
  pelvis: number; chest: number;                     // turned about the up axis (left shoulder forward: negative)
  lean: number;                                      // the trunk tipped forward
  h: number;                                         // the hips' height as a share of the legs' length
  over: [number, number];                            // the floor point (x, z) his centre of mass is over
  press: [number, number];                           // the floor point the floor pushes him at (what `over` came from)
  foot: Record<Side, Foot>;
  clav: Record<Side, number>;                        // the shoulder pushed forward
  glove: Record<Side, Glove>;
  pole: Record<Side, V3>;                            // which way the elbow is from the line shoulder to fist
  tilt?: number;                                     // the trunk bent to the side: the shoulder line tipped, left shoulder up
  shrug?: Record<Side, number>;                      // the shoulder raised (on top of the shoulder's rhythm)
  spread?: number;                                   // the guard's gloves each moved apart, in (head's radius + glove's)
  hold?: Partial<Record<Side, V3>>;                  // the guard's glove held elsewhere: from the head's middle, as GUARD's
  roll?: number;                                     // the head and neck tipped to the side with the trunk (left ear up, as `tilt`)
  nod?: number;                                      // the chin tucked (the head tipped forward, on top of its own)
}
export interface Solved {
  move: V3; local: Record<string, M3>; R: Record<string, M3>; P: Record<string, V3>;
  com: V3; over: V3; glove: Record<Side, V3>; reach: Record<Side, number>; elbow: Record<Side, number>; drop: number; short: number;
  /** the shoulder's rhythm (radians): the girdle drawn forward (+) or back (-), and raised */
  girdle: Record<Side, { yaw: number; lift: number }>;
}

/** What does not change from frame to frame for a fighter. */
export function fighter(T: TargetRig, opts: { rhythm?: boolean } = {}) {
  const ref = (b: string) => T.ref[b] as V3, off = (a: string, b: string) => sub(ref(a), ref(b));
  const k = (len(off('shinL', 'thighL')) + len(off('footL', 'shinL')) + len(off('shinR', 'thighR')) + len(off('footR', 'shinR'))) / 2 / SOURCE.leg;
  const turn: Record<string, M3> = {}, sole = T.shape ? T.shape.sole : { L: 0, R: 0 };
  // (each foot's rest turn-out taken out, so that a foot told to point ahead does: the whole leg with it)
  for (const s of ['L', 'R']) { const d = off('toe' + s, 'foot' + s); turn[s] = ry(-Math.atan2(d[0], d[2])); }
  const balls = T.shape ? T.shape.balls : null;
  const arm = {} as Record<Side, { l1: number; l2: number; v: V3; frame: M3 }>;
  for (const s of ['L', 'R'] as Side[]) {
    // (the forearm and the glove as one piece: from the elbow to the glove's middle)
    const v = add(off('hand' + s, 'fore' + s), balls ? balls['glove' + s].c : [0, -0.14, 0]);
    const vh = unit(v), e1 = unit(sub([1, 0, 0], scl(vh, vh[0])));
    arm[s] = { l1: len(off('fore' + s, 'upper' + s)), l2: len(v), v, frame: fromCols(e1, vh, cross(e1, vh)) };
  }
  const ball = {} as Record<Side, [number, number]>;
  for (const s of ['L', 'R'] as Side[]) ball[s] = [SOURCE.ball[s][0] * k, SOURCE.ball[s][1] * k];
  return { T, k, turn, sole, arm, ball, rhythm: opts.rhythm ?? true, head: { c: (balls ? balls.head.c : [0, 0.07, 0.02]) as V3, r: balls ? balls.head.r : 0.1 }, glove: balls ? balls.gloveL.r : 0.093 };
}
export type Fighter = ReturnType<typeof fighter>;

/** One frame: the body as told, solved on his skeleton. */
export function solve(F: Fighter, c: Controls): Solved {
  const { T } = F, ref = (b: string) => T.ref[b] as V3, off = (a: string, b: string) => sub(ref(a), ref(b));
  const R: Record<string, M3> = { root: I3() }, P: Record<string, V3> = { root: [0, 0, 0] };
  // the feet
  const ankle = {} as Record<Side, V3>, ballAt = {} as Record<Side, V3>;
  for (const s of ['L', 'R'] as Side[]) {
    const f = c.foot[s];
    R['foot' + s] = mul(mul(ry(f.yaw), rx(f.heel)), F.turn[s]); R['toe' + s] = mul(ry(f.yaw), F.turn[s]);
    ballAt[s] = [f.at[0], ref('toe' + s)[1] - F.sole[s] + f.lift, f.at[1]];
    ankle[s] = sub(ballAt[s], app(R['foot' + s], off('toe' + s, 'foot' + s)));
  }
  // the trunk, turned and tipped from the pelvis up; the head keeps looking ahead
  const d = c.chest - c.pelvis, hy = c.chest * 0.3;
  // (the side bend goes up the spine as the twist does; the head stays level)
  const tl = c.tilt ?? 0;
  R.hips = mul(ry(c.pelvis), rx(c.lean * 0.25)); R.abd = mul(mul(ry(c.pelvis + d * 0.3), rz(tl * 0.3)), rx(c.lean * 0.5));
  R.spine2 = mul(mul(ry(c.pelvis + d * 0.65), rz(tl * 0.65)), rx(c.lean * 0.8)); R.chest = mul(mul(ry(c.chest), rz(tl)), rx(c.lean));
  R.neck = mul(mul(ry(c.chest * 0.6 + hy * 0.4), rz(c.roll ?? 0)), rx(c.lean * 0.6 + 0.07)); R.head = mul(mul(ry(hy), rz((c.roll ?? 0) * 0.6)), rx(0.14 + (c.nod ?? 0)));
  // (the clavicle: the punch's push forward, and the shoulder's rhythm once the arm is known; see the gloves below)
  const girdle = (s: Side, yaw: number, lift: number) => { const sd = s === 'L' ? 1 : -1; R['clav' + s] = mul(R.chest, mul(ry(-sd * yaw), rz(sd * lift))); };
  const over: V3 = [c.over[0], 0, c.over[1]];
  const legs = (len(off('shinL', 'thighL')) + len(off('footL', 'shinL')) + len(off('shinR', 'thighR')) + len(off('footR', 'shinR'))) / 2;
  const base = (ref('footL')[1] - F.sole.L + ref('footR')[1] - F.sole.R) / 2, midRef = sub(scl(add(ref('thighL'), ref('thighR')), 0.5), ref('hips'));
  let hips = sub([over[0], base + legs * c.h, over[2]], app(R.hips, midRef));
  let drop = 0, short = 0, com: V3 = [0, 0, 0];
  const glove = {} as Record<Side, V3>, reach = {} as Record<Side, number>, elbow = {} as Record<Side, number>;
  const girdles = { L: { yaw: 0, lift: 0 }, R: { yaw: 0, lift: 0 } } as Record<Side, { yaw: number; lift: number }>;
  const body = () => {
    // the legs: the hips lowered until both reach, the knee pointing between where the foot and the pelvis point
    drop = 0; short = 0;
    for (const s of ['L', 'R'] as Side[]) {
      const h = add(hips, app(R.hips, off('thigh' + s, 'hips'))), v = sub(ankle[s], h), L = (len(off('shin' + s, 'thigh' + s)) + len(off('foot' + s, 'shin' + s))) * 0.9995, flat = Math.hypot(v[0], v[2]);
      if (len(v) > L && flat < L) drop = Math.max(drop, -v[1] - Math.sqrt(L * L - flat * flat));
    }
    hips = [hips[0], hips[1] - drop, hips[2]];
    for (const s of ['L', 'R'] as Side[]) {
      const h = add(hips, app(R.hips, off('thigh' + s, 'hips'))), l1 = len(off('shin' + s, 'thigh' + s)), l2 = len(off('foot' + s, 'shin' + s)), v = sub(ankle[s], h), most = (l1 + l2) * 0.9995;
      let dd = len(v);
      if (dd > most) { short = Math.max(short, dd - most); dd = most; }
      const u = unit(v), knee = app(ry(c.foot[s].yaw * 0.7 + c.pelvis * 0.3), [0, 0, 1]), fwd = unit(sub(knee, scl(u, dot(knee, u)))), hinge = cross(fwd, u);
      const a1 = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), up = Math.sqrt(Math.max(0, l1 * l1 - a1 * a1)), kn = add(h, add(scl(u, a1), scl(fwd, up))), ft = add(h, scl(u, dd));
      const y1 = unit(sub(h, kn)), y2 = unit(sub(kn, ft));
      R['thigh' + s] = mul(fromCols(hinge, y1, cross(hinge, y1)), F.turn[s]); R['shin' + s] = mul(fromCols(hinge, y2, cross(hinge, y2)), F.turn[s]);
    }
    const place = (b: string) => { P[b] = b === 'hips' ? hips : add(P[T.parent[b]], app(R[T.parent[b]], off(b, T.parent[b]))); };
    for (const s of ['L', 'R'] as Side[]) girdle(s, c.clav[s], c.shrug?.[s] ?? 0);   // (each time from the punch's push alone)
    for (const b of T.bones) if (b !== 'root' && !/^(fore|hand)/.test(b)) place(b);
    // the gloves: at the guard (by his cheeks, his eyes over them: the lead one ahead, the rear one by the jaw) or on
    // the way to where they are sent
    const hc = add(P.head, app(R.head, F.head.c)), g = ry(c.chest * 0.5), far = F.head.r + F.glove;
    for (const s of ['L', 'R'] as Side[]) {
      const side = s === 'L' ? 1 : -1, A = F.arm[s], q = c.glove[s];
      const wide = c.spread ?? 0, o = c.hold?.[s] ?? GUARD[s], guard = add(hc, app(g, scl([o[0] + side * wide, o[1], o[2]], far)));
      let at = guard;
      // (a glove that rides the chest is where the shoulder is: found again each time the shoulder's rhythm moves it)
      const ridden = q.ride && q.s > 0 ? q.ride : null;
      const riding = (r: V3) => add(scl(guard, 1 - q.s), scl(add(P['upper' + s], app(R.chest, [r[0] * side, r[1], r[2]])), q.s));
      if (ridden) at = riding(ridden);
      else if (q.to && q.s > 0) {
        const t = q.s, bend = q.frame ? add(P['upper' + s], app(R.chest, [q.frame[0] * side, q.frame[1], q.frame[2]])) : q.by;
        at = bend ? add(add(scl(guard, (1 - t) * (1 - t)), scl(bend, 2 * t * (1 - t))), scl(q.to, t * t)) : add(scl(guard, 1 - t), scl(q.to, t));
      }
      // the arm: shoulder, elbow, and the forearm with its glove as one piece; solved again from where the shoulder's
      // rhythm puts the shoulder (the girdle following the upper arm), until it settles
      const pole = app(g, [c.pole[s][0] * side, c.pole[s][1], c.pole[s][2]]);
      const reachArm = () => {
        if (ridden) at = riding(ridden);
        const S = P['upper' + s], v = sub(at, S), dd = Math.min(Math.max(len(v), Math.abs(A.l1 - A.l2) + 1e-4), (A.l1 + A.l2) * 0.9995), u = unit(v);
        const e = unit(sub(pole, scl(u, dot(pole, u)))), X = unit(cross(u, e));
        const a1 = (A.l1 * A.l1 - A.l2 * A.l2 + dd * dd) / (2 * dd), up = Math.sqrt(Math.max(0, A.l1 * A.l1 - a1 * a1)), el = add(S, add(scl(u, a1), scl(e, up))), end = add(S, scl(u, dd));
        return { X, el, end, d1: unit(sub(el, S)) };
      };
      let arm = reachArm(), gy = 0, gl = 0;
      if (F.rhythm) for (let i = 0; i < RHYTHM.passes; i++) {
        const dc = app(tr(R.chest), arm.d1), up = Math.acos(Math.max(-1, Math.min(1, -dc[1]))) / DEG, out = Math.sin(up * DEG);
        const h = Math.atan2(dc[2], side * dc[0]) / DEG, Q = RHYTHM;
        gy = (h < Q.plane ? -Math.min(Q.most.back, Q.back * (Q.plane - h) * out) : Math.min(Q.most.front, Q.front * (h - Q.plane) * out)) * DEG;
        gl = Math.min(Q.most.lift, Q.lift * Math.max(0, up - Q.from)) * DEG;
        girdle(s, c.clav[s] + gy, gl + (c.shrug?.[s] ?? 0)); place('clav' + s); place('upper' + s); arm = reachArm();
      }
      girdles[s] = { yaw: gy, lift: gl };
      const { X, el, end, d1 } = arm, S = P['upper' + s], d2 = unit(sub(end, el)), y1 = scl(d1, -1);
      R['upper' + s] = fromCols(X, y1, cross(X, y1));
      // (the forearm's own line is a little off the line from the elbow to the glove's middle: it is that line that is put on d2)
      R['fore' + s] = R['hand' + s] = mul(fromCols(X, d2, cross(X, d2)), tr(A.frame));
      place('fore' + s); place('hand' + s);
      glove[s] = add(P['fore' + s], app(R['fore' + s], A.v)); reach[s] = len(sub(glove[s], S)) / (A.l1 + A.l2);
      elbow[s] = Math.acos(Math.max(-1, Math.min(1, dot(scl(d1, -1), unit(sub(P['hand' + s], P['fore' + s])))))) / DEG;
    }
    com = [0, 0, 0];
    let kg = 0;
    if (T.mass) for (const [b, m] of Object.entries(T.mass.bones)) { com = add(com, scl(add(P[b], app(R[b], m.com)), m.kg)); kg += m.kg; }
    com = kg ? scl(com, 1 / kg) : [hips[0], hips[1], hips[2]];
  };
  body();
  // the pelvis moved over the floor until his centre of mass is over where his weight is to be
  for (let i = 0; i < 4 && T.mass; i++) { hips = [hips[0] + over[0] - com[0], hips[1] + drop, hips[2] + over[2] - com[2]]; body(); }
  const local: Record<string, M3> = {};
  for (const b of T.bones) local[b] = b === 'root' ? I3() : mul(tr(R[T.parent[b]]), R[b]);
  return { move: sub(hips, ref('hips')), local, R, P, com, over, glove, reach, elbow, drop, short, girdle: girdles };
}

// ── time: a value told at moments (frames), and how it gets from one to the next ─────────────────────────────────────
/** io: off slowly, on slowly (least jerk); in: faster and faster, fastest as it arrives (a blow); out: slowing to a stop */
export type Ease = 'io' | 'in' | 'out';
export type Key = [at: number, value: number, ease?: Ease];
const eased = (u: number, e: Ease = 'io') => (e === 'in' ? u * u : e === 'out' ? 1 - (1 - u) * (1 - u) : u * u * u * (10 - 15 * u + 6 * u * u));
export const track = (keys: Key[]) => (t: number) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return a[1] + (b[1] - a[1]) * eased((t - a[0]) / (b[0] - a[0]), b[2]); }
  return keys[keys.length - 1][1];
};

/** The pendulum's law. The floor pushes him at press[t] (x, z; one a frame); his centre of mass, `height` above the
 *  floor, is pushed away from that point as fast as it is off it: c'' = (g / height) (c - p). Of all the paths that
 *  obey it one alone neither runs away before the action nor after it: p averaged over time with the weights
 *  e^(-w |t - s|), w = sqrt(g / height) (about a third of a second each way). So his weight leans into a step before
 *  the foot leaves the floor, as a man's does.
 *  He is to stand still at the first frame and at the last: two small shifts of the pressure, one in the quiet before
 *  frame quiet[0] and one after frame quiet[1], are solved to make it so. Returns the centre's path, the pressure, and
 *  how large those two shifts are at their most (`shift`: for x and for z, [before, after], metres). */
export function carry(press: [number, number][], fps: number, height: number, quiet: [number, number]) {
  const N = press.length, w = Math.sqrt(9.81 / height), pad = Math.ceil((7 / w) * fps), k: number[] = [];
  for (let d = 0; d <= N + 2 * pad; d++) k.push(Math.exp((-w * d) / fps));
  const smooth = (f: (s: number) => number, t: number) => {
    let a = 0, n = 0;
    for (let s = -pad; s < N + pad; s++) { const q = k[Math.abs(t - s)]; a += q * f(Math.min(N - 1, Math.max(0, s))); n += q; }
    return a / n;
  };
  const bump = (a: number, b: number) => (s: number) => (s > a && s < b ? Math.sin((Math.PI * (s - a)) / (b - a)) ** 2 : 0);
  const g0 = bump(0, quiet[0]), g1 = bump(quiet[1], N - 1);
  const r = [[smooth(g0, 0), smooth(g1, 0)], [smooth(g0, N - 1), smooth(g1, N - 1)]], det = r[0][0] * r[1][1] - r[0][1] * r[1][0];
  const P = press.map(q => [q[0], q[1]] as [number, number]), shift: [number, number][] = [];
  for (const i of [0, 1]) {
    const e0 = smooth(s => press[s][i], 0) - press[0][i], e1 = smooth(s => press[s][i], N - 1) - press[N - 1][i];
    const b = (-e0 * r[1][1] + e1 * r[0][1]) / det, d = (-e1 * r[0][0] + e0 * r[1][0]) / det;
    for (let s = 0; s < N; s++) P[s][i] += b * g0(s) + d * g1(s);
    shift.push([b, d]);
  }
  return { press: P, com: P.map((_, t) => [smooth(s => P[s][0], t), smooth(s => P[s][1], t)] as [number, number]), shift };
}

/** A step: the `lead` foot leaves the floor at `lift` and comes down at `land`, `d` (x, z) from where it was; the other
 *  foot follows from `off` to `on` by as much (a step and a drag: the stance is the same after it), or by `drag` if
 *  given, or stays where it is if `off` and `on` are not. Each foot rises at most `high` (a share of the leg scale) on
 *  the way. While a foot is off the floor it carries nothing. `spring`: it is up as soon as it leaves the floor and until it
 *  is down again, as a foot on the bounce is (otherwise it leaves and comes down slowly, hardly off the floor at either end). */
export interface Step { lead: Side; d: [number, number]; lift: number; land: number; off?: number; on?: number; drag?: [number, number]; high?: [number, number]; spring?: boolean }
/** A blow as the grammar writes it: when its fist leaves the guard and when it lands (frames from the start), with
 *  which hand, where, and the step it is thrown on (every blow steps: `steps[step]`). */
export interface Blow { name: string; hand: Side; starts: number; lands: number; to: V3; step: number }
export interface Written { name: string; frames: number; fps: number; blows: Blow[]; steps: Step[]; target: V3; at: (t: number) => Controls; said: Record<string, number>; marks?: { name: string; tick: number }[] }

/** The feet through the steps: where each ball is, how high, whether it is down. */
export function stepping(F: Fighter, steps: Step[]) {
  const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');
  const legs: Record<Side, { from: number; to: number; d: [number, number]; high: number; spring?: boolean }[]> = { L: [], R: [] };
  for (const q of steps) {
    const h = q.high ?? [0.03, 0.012];
    legs[q.lead].push({ from: q.lift, to: q.land, d: q.d, high: h[0] * F.k, spring: q.spring });
    if (q.off !== undefined && q.on !== undefined) legs[other(q.lead)].push({ from: q.off, to: q.on, d: q.drag ?? q.d, high: h[1] * F.k });
  }
  for (const s of ['L', 'R'] as Side[]) legs[s].sort((a, b) => a.from - b.from);
  return (s: Side, t: number) => {
    let x = F.ball[s][0], z = F.ball[s][1], lift = 0, down = true;
    for (const m of legs[s]) {
      const w = Math.max(0, Math.min(1, (t - m.from) / (m.to - m.from))), u = m.spring ? w * w * (3 - 2 * w) : eased(w);
      x += m.d[0] * u; z += m.d[1] * u;
      if (t > m.from && t < m.to) { lift = m.high * (m.spring ? Math.sin(Math.PI * w) : 4 * u * (1 - u)); down = false; }
    }
    return { at: [x, z] as [number, number], lift, down };
  };
}

/** The one-two and the lead hook, orthodox (left foot forward), thrown at the head of a man his own size, each blow
 *  on its own step:
 *    jab    a step in: the front foot goes forward under it and comes down just after it lands (he falls into it), the
 *           rear foot follows
 *    cross  the rear foot drives it, and the front foot slides on as it lands; the rear foot follows
 *    hook   the front foot steps out to the left (off his line: he takes an angle), comes down, and the hook turns on
 *           its ball; the rear foot follows
 *  The steps' lengths are told (7, 5 and 8 cm at pixel-boxer's size, times the fighter's scale: as short as still
 *  reads as a step, for the two before have to leave the hook its distance); the hook's step goes out to the left at
 *  the angle that leaves it that distance (90 degrees is straight to the side, more is a little back as well).
 *  The hook is thrown from its frame (`frame`: the upper arm out at the shoulder's height in the scapular plane, the
 *  elbow square, the forearm ahead and across): the bend of its path is that frame, in the chest's frame, so the arm
 *  rides the trunk and the trunk's turn carries the fist round (a bend fixed in the world left the arm behind as the
 *  chest turned, the elbow drawn back past the shoulder's range). It is loaded by the waist: as the fist leaves the
 *  guard the chest is wound further back against the pelvis (which goes on leading the turn), by as much (`wind`) as
 *  brings the waist's twist to `waist` (degrees; RANGE.waist, the top of a man's), and unwinds into the blow.
 *  The jab lands at `first` (frames), the cross `gaps[0]` after it, the hook `gaps[1]` after that. */
export function oneTwoHook(F: Fighter, first = 34, gaps: [number, number] = [18, 24], opts: { waist?: number } = {}): Written {
  const J = first, X = J + gaps[0], H = X + gaps[1], end = H + 34, N = end + 10, fps = 60, k = F.k, waist = opts.waist ?? RANGE.waist;
  const guard = { pelvis: -28, chest: -36, lean: 6, h: 0.9 };
  type Fit = { D: number; y: number; height: number; jab: number; cross: number; hook: number; out: number; turn: number; wind: number };
  // (each weight shift between the feet, from one coming down to the other leaving the floor, is given 3 frames)
  const stepsOf = (p: Fit): Step[] => [
    { lead: 'L', d: [0, p.jab], lift: J - 5, land: J + 2, off: J + 5, on: J + 10 },
    { lead: 'L', d: [0, p.cross], lift: X - 5, land: X + 2, off: X + 5, on: X + 10 },
    { lead: 'L', d: [Math.sin(p.out * DEG) * p.hook, Math.cos(p.out * DEG) * p.hook], lift: H - 11, land: H - 6, off: H + 3, on: H + 9 },
  ];
  const write = (p: Fit): ((t: number) => Controls) => {
    const { straight, round } = ends(p), st = stepsOf(p), foot = stepping(F, st);
    // the chain, link after link (degrees here): the pelvis leads, the chest follows, the fist comes last
    const pelvis = track([[J - 7, guard.pelvis], [J - 2, -36], [X - 10, -33], [X - 3, p.turn * 0.5], [X + 2, p.turn * 0.5], [H - 12, p.turn * 0.5 + 4], [H - 3, -40], [H + 3, -46], [end - 6, guard.pelvis]]);
    const chest = track([[J - 6, guard.chest], [J, -52], [X - 9, -46], [X - 1, p.turn - 4], [X + 2, p.turn], [H - 12, p.turn + 4], [H - 1, -58], [H + 3, -66], [end - 6, guard.chest]]);
    // (the waist wound for the hook: the chest turned further back on top of that, most as the fist leaves the guard,
    // and given back by the frame before it lands)
    const coil = track([[H - 14, 0], [H - 8, p.wind], [H - 1, 0]]);
    const lean = track([[J - 7, guard.lean], [J, 8], [X - 9, 8], [X, 12], [H - 10, 9], [H, 6], [end, guard.lean]]);
    const h = track([[X - 10, guard.h], [X - 5, 0.885], [X, 0.895], [H - 10, 0.88], [H, 0.9], [end, guard.h]]);
    // where the floor pushes him, as a share of the way from the rear ball to the front foot: all on the foot that is
    // down while the other is off the floor (so on the rear foot as it drives the jab and the cross), over the front
    // foot (0.75) to turn the hook on it; between steps it goes over as smoothly as the frames between them let it
    const [a, b, c] = st as (Step & { off: number; on: number })[];
    const share = track([[a.lift - 3, 0.5], [a.lift, 0], [a.land, 0], [a.off, 1], [a.on, 1],
      [b.lift, 0], [b.land, 0], [b.off, 1], [b.on, 1], [c.lift, 0], [c.land, 0], [H - 4, 0.75], [c.off, 1], [c.on, 1], [end - 12, 0.5]]);
    // the feet turning: the rear one on its ball behind the cross, the front one behind the hook once it is down
    const rearYaw = track([[X - 10, -48], [X - 1, -12], [X + 2, -12], [b.on + 4, -48]]), rearHeel = track([[X - 10, 10], [X - 1, 32], [X + 2, 32], [b.off, 10]]);
    const frontYaw = track([[c.land, -12], [H - 1, -48], [H + 3, -48], [H + 16, -12]]), frontHeel = track([[c.land, 0], [H - 1, 14], [H + 3, 14], [H + 16, 0]]);
    const feet = (t: number): Record<Side, Foot> => ({ L: { yaw: frontYaw(t) * DEG, heel: frontHeel(t) * DEG, ...foot('L', t) }, R: { yaw: rearYaw(t) * DEG, heel: rearHeel(t) * DEG, ...foot('R', t) } });
    // (the front foot's end of the line is a little behind its ball: under the foot while it is flat, and still on
    // the floor once its heel is raised)
    const press = (t: number): [number, number] => {
      const f = feet(t), s = f.L.down && !f.R.down ? 1 : f.R.down && !f.L.down ? 0 : share(t), r = f.R.at, q = [f.L.at[0], f.L.at[1] - 0.035 * k];
      return [r[0] + (q[0] - r[0]) * s, r[1] + (q[1] - r[1]) * s];
    };
    const C = carry(Array.from({ length: N }, (_, t) => press(t)), fps, p.height, [a.lift - 4, end - 10]);
    const clavL = track([[J - 4, 0], [J, 12], [J + 8, 0], [H - 6, 0], [H, 8], [H + 12, 0]]), clavR = track([[X - 5, 0], [X, 14], [X + 10, 0]]);
    // the fists: out fastest as they land, a little through, and back to the guard
    const jab = track([[J - 5, 0], [J, 1, 'in'], [J + 2, 1.07, 'out'], [J + 12, 0]]), cross_ = track([[X - 7, 0], [X, 1, 'in'], [X + 2, 1.06, 'out'], [X + 14, 0]]);
    const hook = track([[H - 9, 0], [H, 1, 'in'], [H + 3, 1.12, 'out'], [H + 18, 0]]);
    // (the elbow: down in the guard, turning out as a straight punch goes, out and up to the fist's height for the hook)
    const outL = track([[J - 5, 0], [J, 0.75], [J + 12, 0], [H - 9, 0], [H - 4, 1.6], [H + 3, 1.6], [H + 18, 0]]), outR = track([[X - 7, 0], [X, 0.75], [X + 14, 0]]);
    return (t: number): Controls => {
      const hooking = t > H - 9.5, sL = hooking ? hook(t) : jab(t), oL = outL(t), oR = outR(t), i = Math.max(0, Math.min(N - 1, Math.round(t)));
      return {
        pelvis: pelvis(t) * DEG, chest: (chest(t) + coil(t)) * DEG, lean: lean(t) * DEG, h: h(t), over: C.com[i], press: C.press[i], foot: feet(t),
        clav: { L: clavL(t) * DEG, R: clavR(t) * DEG },
        glove: { L: { s: sL, to: hooking ? round : straight, frame: hooking ? frame : null }, R: { s: cross_(t), to: straight } },
        pole: { L: oL > 1 ? [1.3, -1 + 2.4 * (oL - 1), -0.25 + 0.6 * (oL - 1)] : [0.3 + oL, -1, -0.25], R: [0.3 + oR, -1, -0.25] },
      };
    };
  };
  // where a fist lands: on the other man's head (a head and a glove like his own, pressed in by a fifth), a straight
  // punch on its front, the hook on its side toward the front (his cheek), coming round from the left
  const press = (F.head.r + F.glove) * 0.8;
  const ends = (q: { D: number; y: number }) => {
    const straight: V3 = [0, q.y, q.D - press], round: V3 = [press * 0.76, q.y - 0.02, q.D - press * 0.65];
    return { straight, round };
  };
  // the hook's frame, from the lead shoulder in the chest's frame: the upper arm out level in the scapular plane (30
  // degrees ahead of the side), the forearm square to it, ahead and across, a little up (most of each length: the bend
  // is a pull, the curve does not reach it)
  const c30 = Math.cos(30 * DEG), s30 = Math.sin(30 * DEG), l1 = F.arm.L.l1 * 0.95, l2 = F.arm.L.l2 * 0.9;
  const frame: V3 = [l1 * c30 - l2 * s30, l2 * 0.15, l1 * s30 + l2 * c30];
  const A = F.arm, bent = (s: Side, deg: number) => Math.sqrt(A[s].l1 ** 2 + A[s].l2 ** 2 - 2 * A[s].l1 * A[s].l2 * Math.cos(deg * DEG)) / (A[s].l1 + A[s].l2);
  let p: Fit = { D: 0.9 * k, y: 0, height: 1, jab: 0.07 * k, cross: 0.05 * k, hook: 0.08 * k, out: 90, turn: 36, wind: 0 };
  // the other man's head: his jaw as high as his own in the guard (a little under the joint between the ears)
  const g0 = solve(F, write(p)(0));
  p.y = g0.P.head[1] - 0.03 * k; p.height = g0.com[1];
  // as far as his jab lands with the arm not yet straight (0.95 of it: the rest is the push through)
  const far = () => {
    const s = solve(F, write(p)(J)), S = s.P.upperL, L = (A.L.l1 + A.L.l2) * 0.95, dx = -S[0], dy = p.y - S[1];
    p.D = S[2] + Math.sqrt(Math.max(0, L * L - dx * dx - dy * dy)) + press;
  };
  // (halved until the arm is as stretched as `goal` when the fist lands: `lo` is the end that leaves the shoulder
  // farther, `hi` the nearer)
  const fit = (key: 'turn' | 'out', at: number, side: Side, to: () => V3, goal: number, lo: number, hi: number) => {
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2, s = solve(F, write({ ...p, [key]: mid })(at));
      if (len(sub(to(), s.P['upper' + side])) / (A[side].l1 + A[side].l2) > goal) lo = mid; else hi = mid;
    }
    p = { ...p, [key]: (lo + hi) / 2 };
  };
  // the three are settled together: how far the chest turns through behind the cross (for it to land 0.92 stretched),
  // which way the hook's step goes (for the hook to land with the elbow near a right angle), how far the other man is
  for (let i = 0; i < 6; i++) { far(); fit('turn', X, 'R', () => ends(p).straight, 0.92, 10, 60); fit('out', H, 'L', () => ends(p).round, bent('L', 92), 135, 45); }
  far();
  // and the waist wound for the hook until its twist is at most `waist` (none if it is there already; the wind is gone
  // before the hook lands, so the three above stand)
  const twist = (q: Fit) => { const at = write(q); let most = 0; for (let t = 0; t < N; t++) { const c = at(t); most = Math.max(most, Math.abs(c.chest - c.pelvis) / DEG); } return most; };
  { let lo = 0, hi = 60; for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (twist({ ...p, wind: mid }) < waist) lo = mid; else hi = mid; } p = { ...p, wind: lo }; }
  const e = ends(p), steps = stepsOf(p);
  return { name: '1-2-3', frames: N, fps, steps, target: [0, p.y, p.D], at: write(p),
    said: { distance: p.D, height: p.y, stepJab: p.jab, stepCross: p.cross, stepHook: p.hook, stepHookAngle: p.out, turnCross: p.turn, centreHeight: p.height, wind: p.wind, waist: twist(p) },
    blows: [{ name: 'jab', hand: 'L', starts: J - 5, lands: J, to: e.straight, step: 0 }, { name: 'cross', hand: 'R', starts: X - 7, lands: X, to: e.straight, step: 1 },
      { name: 'hook', hand: 'L', starts: H - 9, lands: H, to: e.round, step: 2 }] };
}

/** The elbow in a punch (a standing rule, 2027-01-01): never raised over the level, nor over the way the fist swings. For every
 *  blow, from its start to 14 frames after it lands, in degrees (at most; less than 0: under):
 *    arm    the upper arm over the level (the elbow higher than the shoulder)
 *    swing  the elbow over the plane the fist goes in (its way, and the level across it), while it goes faster than 1.5 m/s */
export function elbowHeld(F: Fighter, W: Written) {
  const wrong: string[] = []; let arm = -90, swing = -90;
  for (const b of W.blows) {
    const S = Array.from({ length: b.lands + 17 - b.starts }, (_, i) => solve(F, W.at(Math.min(W.frames - 1, b.starts - 1 + i)))); let a = -90, w = -90;
    for (let i = 1; i < S.length - 1; i++) {
      const P = S[i].P, up = P[('upper' + b.hand) as 'upperL'], e = P[('fore' + b.hand) as 'foreL'], v = sub(S[i + 1].glove[b.hand], S[i - 1].glove[b.hand]), flat = Math.hypot(v[0], v[2]), l = sub(e, S[i].glove[b.hand]);
      a = Math.max(a, Math.atan2(e[1] - up[1], Math.hypot(e[0] - up[0], e[2] - up[2])) / DEG);
      if (len(v) * W.fps / 2 > 1.5 && flat > 1e-6) { const n: V3 = [-v[1] * v[0] / flat, flat, -v[1] * v[2] / flat]; w = Math.max(w, Math.asin(Math.max(-1, Math.min(1, dot(l, n) / (len(l) * len(n))))) / DEG); }
    }
    if (a > 0) wrong.push(`the ${b.name}'s upper arm is raised ${a.toFixed(1)} deg over the level`);
    if (w > 0) wrong.push(`the ${b.name}'s elbow is ${w.toFixed(1)} deg over the way the fist goes`);
    arm = Math.max(arm, a); swing = Math.max(swing, w);
  }
  return { wrong, arm, swing };
}
/** how high the elbow is carried in the hook (its pole's height: 0 level with the line from the shoulder to the fist): a little
 *  under that line, the forearm rising to the fist */
const HOOK_ELBOW = -0.15;
/** The one-two and the lead hook as pixel-boxer throws them (its 1-2-3, 60 frames a second), with this grammar's fists.
 *  Kept from pixel-boxer (his frame numbers; lengths times the fighter's scale):
 *    feet    the rhythm bounce he throws out of and comes back to (half beats, a foot off the floor at a time); the
 *            jab's step (front foot 7.4 cm ahead, 37-41: down before the jab lands); the long step in for the hook
 *            (front foot 13.7 cm ahead and 2.7 to the left: it leaves the floor as the cross lands, his 53, here 55,
 *            and is down before the hook, his 64, here 61); the front foot's hop back home after the hook
 *    beat    the jab lands at 44, the cross at 55, the hook at 69 (11 and 14 frames apart); each fist leaves its guard
 *            5 frames before (the hook's arm opens from 61); the hips' rise and fall
 *    trunk   how the pelvis and the chest turn under each blow, and when: the chest fastest as the cross and the hook
 *            land and on through them (the cross's turn is the hook's load: there is no wind-up apart from it), the jab
 *            snapped by the chest two frames before it lands
 *  This grammar's: where the fists go and how. The straight punches along a line to the other man's head, as far as
 *  the jab reaches (`far`), the chest turned through behind the cross as far as lands it 0.92 stretched; the hook on
 *  his cheek from the left with the arm in its frame. The hook's fist rides the chest (Glove.ride): from three frames
 *  before it lands the arm keeps its shape and the trunk's turn alone carries the fist, through the head and on until
 *  the chest has turned through. The cross's turn goes on until the waist is twisted `waist` (degrees): that is the
 *  hook's load. The shoulder line tips with a blow at the head: the punching shoulder rises (the trunk bent to the
 *  side, and that shoulder raised).
 *  What the floor's law changes of pixel-boxer's feet (the pendulum's rule, and tools/motion/clip_qc.py's: the floor
 *  pushes from inside a sole that is down, he is not outside his feet over 0.3 s):
 *    - a foot of the bounce is in the air 13 frames of a half beat, not 21 to 26: both feet are down 8 frames between,
 *      his weight goes over in the middle of them (two frames), 3 frames after the foot it goes to has landed and 3
 *      before the foot it leaves is lifted;
 *    - the rear foot stays where it is through the three blows, turning on its ball behind the cross: pixel-boxer's
 *      slides 6.1 cm up under the cross (50-54) and 5.2 cm back under the hook (60-67) while it carries him, and is
 *      off the floor together with the front foot afterwards (68-96). So the cross is thrown as the hook's step
 *      leaves the floor: the two blows share that step;
 *    - his body does not lunge 18 cm in a quarter of a second between the jab and the cross: it goes in with the
 *      hook's step (about 12 cm from the jab to the hook), so the three blows share the distance: the jab lands 0.9
 *      to 0.95 stretched, the cross 0.92, the hook with its elbow at `elbow` degrees;
 *    - his hit-stop (the frames he stands frozen as a blow is blocked) is left out: the body goes on through them.
 *  He stands still at the first frame and the last (the pendulum's rule), so the clip begins 22 frames before his
 *  frame 0 and ends 10 after his last. */
export function oneTwoHookBounce(F: Fighter, opts: { waist?: number; spread?: number; jab?: number; elbow?: number; even?: boolean; lift?: number; clear?: number } = {}): Written {
  // (`even`: the hips' rise and fall made less, and sunk ahead of where the legs would not reach (as src/footwork.ts does),
  // until his weight falls no faster than a dropped stone: `amp` of pixel-boxer's rise, `sunk` lower frame by frame)
  let amp = 1, sunk: number[] = [];
  // (`o`: his frame 0 is this clip's frame 22, for the stand and the bounce's first half beat before it)
  const o = 22, J = o + 44, X = o + 55, H = o + 69, N = o + 166, fps = 60, k = F.k, waist = opts.waist ?? RANGE.waist, lift = opts.lift ?? HOOK_ELBOW, clear = 1 - (opts.clear ?? 0);
  const guard = { pelvis: -28, chest: -36, lean: 6, h: 0.9 };
  type Fit = { D: number; y: number; height: number; turn: number; ride: V3 | null; stood: [number, number]; long: number };
  // the feet (see above): two half beats of the bounce, the jab's short step, the front foot out to the left as the
  // cross lands and down for the hook, the hop back, two half beats more
  const steps: Step[] = [
    { lead: 'L', d: [0, 0], lift: o - 5, land: o + 8, high: [0.043, 0] },
    { lead: 'R', d: [0, 0], lift: o + 16, land: o + 29, high: [0.044, 0] },
    { lead: 'L', d: [0, 0.074 * k], lift: o + 37, land: o + 41, high: [0.012, 0] },
    { lead: 'L', d: [0.027 * k, 0.137 * k], lift: o + 55, land: o + 61, high: [0.038, 0.006] },
    { lead: 'L', d: [-0.027 * k, -0.211 * k], lift: o + 90, land: o + 103, high: [0.06, 0] },
    { lead: 'R', d: [0, 0], lift: o + 111, land: o + 124, high: [0.05, 0] },
    { lead: 'L', d: [0, 0], lift: o + 132, land: o + 145, high: [0.043, 0] },
  ];
  const foot = stepping(F, steps);
  // where the floor pushes him, as a share of the way from the rear ball to the front foot while both are down (under
  // the one that is down while the other is off the floor). It goes over in two frames, 3 frames after the foot it
  // goes to has landed and 3 before the foot it leaves is lifted: onto the front foot for the rear one's half beat,
  // back for the jab's step, onto the front foot as the jab lands, back under the cross (the rear foot drives it, the
  // front one steps out), onto the front foot three frames before the hook lands, and back for the hop
  // (how he stands at the first frame and the last, `s0` and `s1`, is not told: see `stood`)
  const share = (s0: number, s1: number) => track(([[-22, s0], [-11, s0], [-8, 0], [11, 0], [13, 1], [32, 1], [34, 0], [44, 0], [46, 1], [50, 1], [52, 0], [64, 0], [66, 1], [85, 1], [87, 0], [106, 0], [108, 1], [127, 1], [129, 0], [148, 0], [154, s1], [165, s1]] as Key[]).map(([t, v]) => [o + t, v] as Key));
  // the hips' height: pixel-boxer's own rise and fall (his hips' height in metres at his size, about its middle;
  // but at frame 61 his rise again, 0.911: here the front foot lands a long step ahead of a body that is not yet over
  // it, and the hips sink into the step instead)
  const rise = track(([[-22, 0.875], [-10, 0.875], [-4, 0.845], [10, 0.911], [18, 0.861], [28, 0.905], [36, 0.874], [40, 0.846], [51, 0.913], [56, 0.895], [61, 0.87], [69, 0.845], [75, 0.838], [81, 0.874], [87, 0.856],
    [93, 0.839], [99, 0.879], [106, 0.855], [116, 0.9], [127, 0.86], [139, 0.89], [149, 0.855], [158, 0.875], [165, 0.875]] as Key[]).map(([t, y]) => [o + t, guard.h + (y - 0.875) / SOURCE.leg] as Key));
  // the shoulder line: the punching shoulder up with a blow at the head
  const tilt = track([[J - 5, 0], [J, 5], [J + 4, 5], [X - 4, 0], [X, -7], [X + 3, -7], [H - 6, 0], [H, 4], [H + 6, 4], [H + 20, 0]]);
  const shrugL = track([[J - 5, 0], [J, 8], [J + 3, 8], [J + 9, 0], [H - 6, 0], [H, 6], [H + 8, 6], [H + 20, 0]]), shrugR = track([[X - 5, 0], [X, 10 * clear], [X + 4, 10 * clear], [X + 12, 0]]);
  const clavL = track([[J - 4, 0], [J, 12], [J + 3, 12], [J + 9, 0]]), clavR = track([[X - 5, 0], [X, 14 * clear], [X + 4, 14 * clear], [X + 12, 0]]);
  // the fists: out fastest as they land, a little through, and back to the guard (the jab's hand is back at its guard as the
  // cross's leaves: later they meet, both crossing in front of his face; the cross's comes back under the hook); the hook's arm opens to its frame, is there three frames before it lands and stays in it until the chest has turned
  // through (it comes back to the guard as the chest comes back: before, the elbow is left behind the shoulder)
  const jab = track([[J - 5, 0], [J, 1, 'in'], [J + 2, 1.06, 'out'], [J + 3, 1.05], [J + 8, 0]]), cross_ = track([[X - 5, 0], [X, 1, 'in'], [X + 4, 1.06, 'out'], [X + 12, 0]]);
  const hook = track([[H - 8, 0], [H - 3, 1], [H + 8, 1], [H + 24, 0]]);
  // (the guard opens as the jab's hand comes back and the cross's leaves: the lead glove's guard is carried across
  // his face by the chest's turn, into the cross's way, and comes back wide of it)
  const wide = track([[J + 3, 0], [J + 7, 0.45], [X - 1, 0.45], [X + 4, 0]]);
  // (`clear`, 0 to 1: for a man whose shoulder comes up into his chin behind the cross (tools/mesh/chin_qc.py): so much less of the
  // shoulder's own lift and push there, and the chin tucked up to 10 degrees more: it is the corner of the jaw that meets it)
  const tuck = track([[X - 7, 0], [X - 1, 10 * (1 - clear)], [X + 9, 10 * (1 - clear)], [X + 18, 0]]);
  const outL = track([[J - 5, 0], [J, 0.75], [J + 9, 0], [H - 8, 0], [H - 4, 1.6], [H + 3, 1.6], [H + 20, 0]]), outR = track([[X - 5, 0], [X, 0.75], [X + 12, 0]]);
  // the feet turning on their balls: the rear one behind the cross, the front one under the hook and on through it
  const rearYaw = track([[X - 5, -48], [X, -12], [X + 3, -12], [H - 2, -48]]), rearHeel = track([[X - 5, 10], [X, 32], [X + 3, 32], [H - 2, 16], [H + 8, 22], [H + 24, 10]]);
  const frontYaw = track([[H - 5, -12], [H, -40, 'in'], [H + 6, -52, 'out'], [H + 19, -52], [H + 33, -12]]), frontHeel = track([[H - 6, 0], [H - 3, 10], [H, 14], [H + 14, 14], [H + 19, 0]]);
  const feet = (t: number): Record<Side, Foot> => ({ L: { yaw: frontYaw(t) * DEG, heel: frontHeel(t) * DEG, ...foot('L', t) }, R: { yaw: rearYaw(t) * DEG, heel: rearHeel(t) * DEG, ...foot('R', t) } });
  // (the front foot's end of that line: a little behind its ball, under the foot while it is flat; on the ball and toes
  // under the hook, his heel raised and his weight thrown onto it)
  const toes = track([[H - 6, -0.035], [H - 3, 0.025], [H + 15, 0.025], [H + 19, -0.035]]);
  const pressed = (s0: number, s1: number) => {
    const sh = share(s0, s1);
    return Array.from({ length: N }, (_, t): [number, number] => {
      const f = feet(t), s = f.L.down && !f.R.down ? 1 : f.R.down && !f.L.down ? 0 : sh(t), r = f.R.at, q = [f.L.at[0], f.L.at[1] + toes(t) * k];
      return [r[0] + (q[0] - r[0]) * s, r[1] + (q[1] - r[1]) * s];
    });
  };
  // he stands still before and after with his weight where the pendulum leaves it: shared between his feet so that
  // the pressure needs no shift ahead or back to hold him there (halved until `carry`'s shifts along z are none)
  const stood = (height: number): [number, number] => {
    let a: [number, number] = [0.5, 0.5];
    for (let pass = 0; pass < 2; pass++) for (const e of [0, 1]) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2, q: [number, number] = e ? [a[0], mid] : [mid, a[1]]; if (carry(pressed(q[0], q[1]), fps, height, [o - 11, o + 154]).shift[1][e] < 0) lo = mid; else hi = mid; }
      a = e ? [a[0], (lo + hi) / 2] : [(lo + hi) / 2, a[1]];
    }
    return a;
  };
  const write = (p: Fit): ((t: number) => Controls) => {
    // (the trunk tipped forward: into the cross most)
    const lean = track([[J - 5, guard.lean], [J, 9], [X - 5, 9], [X, 20], [H - 8, 14], [H, 12], [H + 6, 10], [H + 24, guard.lean]]);
    // (the lead shoulder pushed forward behind the hook: not, for a man who hooks long)
    const pushL = track([[H - 5, 0], [H, 14 * (1 - p.long)], [H + 8, 14 * (1 - p.long)], [H + 20, 0]]);
    const { straight, rear } = ends(p), C = carry(pressed(p.stood[0], p.stood[1]), fps, p.height, [o - 11, o + 154]);
    // the trunk: the pelvis 33 degrees behind the chest as the cross lands; the chest goes on through it (12 degrees,
    // to 80 at most) while the pelvis is already coming back for the hook, as far as twists the waist `waist`: that
    // is the hook's load. Then both unwind into the hook, fastest as it lands, and on through it
    const px = p.turn - 33, cl = Math.min(p.turn + 12, 80), pl = cl - waist + 0.5;
    const pelvis = track([[J - 5, guard.pelvis], [J - 1, -40, 'out'], [X - 4.5, -38], [X + 1, px + 2], [X + 4, pl], [H, -48, 'in'], [H + 8, -65, 'out'], [H + 24, guard.pelvis, 'out']]);
    const chest = track([[J - 5, guard.chest], [J - 4, guard.chest + 5], [J, -72, 'out'], [X - 5, -70], [X, p.turn, 'in'], [X + 4, cl, 'out'], [H, -75 + 15 * p.long, 'in'], [H + 8, -106, 'out'], [H + 24, guard.chest, 'out']]);
    return (t: number): Controls => {
      const hooking = t > H - 8.5, oL = outL(t), oR = outR(t), i = Math.max(0, Math.min(N - 1, Math.round(t)));
      return {
        pelvis: pelvis(t) * DEG, chest: chest(t) * DEG, lean: lean(t) * DEG, h: guard.h + (rise(t) - guard.h) * amp - (sunk[i] ?? 0), over: C.com[i], press: C.press[i], foot: feet(t),
        clav: { L: (clavL(t) + pushL(t)) * DEG, R: clavR(t) * DEG }, tilt: tilt(t) * DEG, shrug: { L: shrugL(t) * DEG, R: shrugR(t) * DEG }, nod: tuck(t) * DEG, spread: (opts.spread ?? 0) + wide(t),
        glove: { L: hooking ? { s: hook(t), to: null, ride: p.ride } : { s: jab(t), to: straight }, R: { s: cross_(t), to: rear } },
        pole: { L: oL > 1 ? [1.3, -1 + (1 + lift) * ((oL - 1) / 0.6), -0.25 + 0.6 * (oL - 1)] : [0.3 + oL, -1, -0.25], R: [0.3 + oR, -1, -0.25] },
      };
    };
  };
  // where a fist lands (as oneTwoHook's): a straight punch on the front of the other man's head, the hook on his cheek
  const far_ = (F.head.r + F.glove) * 0.8;
  // (`clear`: the cross at the chin rather than the mouth, his shoulder being lower behind it: the upper arm not over the level)
  const LOW = 0.017, ends = (q: { D: number; y: number }) => ({ straight: [0, q.y, q.D - far_] as V3, rear: [0, q.y - LOW * (1 - clear) * k, q.D - far_] as V3, round: [far_ * 0.76, q.y - 0.02, q.D - far_ * 0.65] as V3 });
  const A = F.arm;
  let p: Fit = { D: 0.9 * k, y: 0, height: 1, turn: 43, ride: null, stood: stood(1), long: 0 };
  const g0 = solve(F, write(p)(0));
  p.y = g0.P.head[1] - 0.03 * k; p.height = g0.com[1]; p.stood = stood(p.height);
  // how far the other man is: as far as the jab lands with the arm `stretch` of its length; how far the chest turns
  // through behind the cross, for it to land 0.92 stretched (65 degrees at most: more stretched then); the hook's
  // arm: where the fist is from the lead shoulder, in the chest's frame, with the glove on his cheek as the hook lands
  // (the shoulder's rhythm settles with the arm, so a few passes)
  const fitted = (stretch: number, long = 0): Fit => {
    let q = { ...p, long };
    { const s = solve(F, write(q)(J)), S = s.P.upperL, L = (A.L.l1 + A.L.l2) * stretch, dx = -S[0], dy = q.y - S[1]; q.D = S[2] + Math.sqrt(Math.max(0, L * L - dx * dx - dy * dy)) + far_; }
    { let lo = 10, hi = 72;
      for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2, s = solve(F, write({ ...q, turn: mid })(X)); if (len(sub(ends(q).rear, s.P.upperR)) / (A.R.l1 + A.R.l2) > 0.92) lo = mid; else hi = mid; }
      q = { ...q, turn: (lo + hi) / 2 }; }
    for (let i = 0; i < 3; i++) {
      const c = write(q)(H), s = solve(F, { ...c, glove: { ...c.glove, L: { s: 1, to: ends(q).round } } });
      q = { ...q, ride: app(tr(s.R.chest), sub(ends(q).round, s.P.upperL)) };
    }
    return q;
  };
  // the jab lands 0.95 stretched, or less (0.9 at the least) if the hook's elbow would be opener than `elbow` for it:
  // his body cannot follow his front foot in as fast as pixel-boxer's does (the pendulum's law), so the three blows
  // share the distance between them. And if the hook's elbow is closer than `elbow` with the jab at 0.95 (a long-armed
  // man asked to hook long), he hooks long (`long`, 0 to 1): the shoulder not pushed forward behind it and the chest
  // turned less as it lands (15 degrees at the most), so the fist is further from him
  const bend = (q: Fit) => solve(F, write(q)(H)).elbow.L, goal = opts.elbow ?? 100;
  let stretch = opts.jab ?? 0.95;
  const fitAll = () => {
  stretch = opts.jab ?? 0.95;
  p = fitted(stretch);
  if (opts.jab === undefined && bend(p) > goal) {
    let lo = 0.9, hi = 0.95;
    for (let i = 0; i < 10; i++) { const mid = (lo + hi) / 2; if (bend(fitted(mid)) > goal) hi = mid; else lo = mid; }
    stretch = (lo + hi) / 2; p = fitted(stretch);
  } else if (bend(p) < goal - 1) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; if (bend(fitted(stretch, mid)) > goal) hi = mid; else lo = mid; }
    p = fitted(stretch, (lo + hi) / 2);
  }
  };
  fitAll();
  if (opts.even) for (amp = 0.95; amp > 0.3; amp -= 0.05) {
    sunk = []; fitAll();
    const c = write(p), drop = Array.from({ length: N }, (_, t) => solve(F, c(t)).drop / (SOURCE.leg * k)); sunk = ahead(drop, 6); fitAll();   // (and the blows found again from the lower hips)
    const d = write(p); if (falls(Array.from({ length: N }, (_, t) => solve(F, d(t)).com[1]), fps)[0] <= 0.97) break;
  }
  const at = write(p), e = ends(p), sH = solve(F, at(H));
  let most = 0;
  for (let t = 0; t < N; t++) { const c = at(t); most = Math.max(most, Math.abs(c.chest - c.pelvis) / DEG); }
  return { name: '1-2-3', frames: N, fps, steps, target: [0, p.y, p.D], at,
    said: { ...(opts.even ? { amp } : {}), distance: p.D, height: p.y, stepJab: steps[2].d[1], stepCross: Math.hypot(...steps[3].d), stepHook: Math.hypot(...steps[3].d), stepHookAngle: Math.atan2(steps[3].d[0], steps[3].d[1]) / DEG, sharedStep: 1, turnCross: p.turn,
      centreHeight: p.height, wind: Math.min(p.turn + 12, 80) - p.turn, waist: most, elbowHook: sH.elbow.L, stretchJab: stretch, longHook: p.long, stoodFirst: p.stood[0], stoodLast: p.stood[1] },
    blows: [{ name: 'jab', hand: 'L', starts: J - 5, lands: J, to: e.straight, step: 2 }, { name: 'cross', hand: 'R', starts: X - 5, lands: X, to: e.rear, step: 3 },
      { name: 'hook', hand: 'L', starts: H - 8, lands: H, to: e.round, step: 3 }] };
}

/** What the hips have to be lowered by at each frame (`need`), begun and ended over `n` frames: the most needed within n
 *  frames either way, evened over as many (never less than what is needed). */
export function ahead(need: number[], n: number): number[] {
  const N = need.length, near = need.map((_, t) => Math.max(...need.slice(Math.max(0, t - n), t + n + 1)));
  return near.map((_, t) => { let a = 0, w = 0; for (let j = -n; j <= n; j++) { const q = 1 + Math.cos((Math.PI * j) / (n + 1)); a += q * near[Math.max(0, Math.min(N - 1, t + j))]; w += q; } return a / w; });
}

/** The floor pushes him up and never pulls him down: his centre of mass cannot fall faster than a dropped stone. The most it
 *  is told to (g, evened over 7 frames as tools/motion/clip_qc.py evens it), and the frame. (The pendulum's rule is about
 *  where he goes over the floor; this one about how he bounces on it.) */
export function falls(ys: number[], fps: number): [number, number] {
  // (the second derivative of a cubic fitted over 7 frames)
  const c = [5, 0, -3, -4, -3, 0, 5]; let most = 0, at = 0;
  for (let t = 3; t < ys.length - 3; t++) { const a = -(c.reduce((s, q, j) => s + q * ys[t + j - 3], 0) / 42) * fps * fps / 9.81; if (a > most) { most = a; at = t; } }
  return [most, at];
}

/** The rule every attack is held to: it is thrown on a step, and the step is under it (a foot leaves the floor within
 *  10 frames before the fist leaves the guard, or while it is on its way, and the step has length). Returns what is wrong. */
export function steppedBlows(W: Written): string[] {
  const bad: string[] = [];
  for (const b of W.blows) {
    const q = W.steps[b.step];
    if (!q) { bad.push(`${b.name}: no step`); continue; }
    if (Math.hypot(q.d[0], q.d[1]) < 0.02) bad.push(`${b.name}: its step is ${(Math.hypot(q.d[0], q.d[1]) * 100).toFixed(1)} cm`);
    if (q.lift < b.starts - 10 || q.lift > b.lands) bad.push(`${b.name}: its step leaves the floor at ${q.lift}, the fist goes ${b.starts}-${b.lands}`);
  }
  return bad;
}

/** Where a foot can be pushed by the floor: its sole on the floor (x, z corners), from the heel to the tip of the shoe
 *  (pixel-boxer's sole, 27 cm by 10 cm, at the fighter's scale) or, once the heel is raised, the ball and toes only. */
export function sole(F: Fighter, f: Foot): [number, number][] {
  const k = F.k, d = [Math.sin(f.yaw), Math.cos(f.yaw)], n = [d[1], -d[0]], back = f.heel > 6 * DEG ? 0.04 * k : 0.21 * k, ahead = 0.06 * k, w = 0.05 * k;
  return [[-back, w], [-back, -w], [ahead, -w], [ahead, w]].map(([a, c]) => [f.at[0] + d[0] * a + n[0] * c, f.at[1] + d[1] * a + n[1] * c] as [number, number]);
}
/** How far inside the convex hull of `pts` the point q is (negative: outside). */
export function inside(pts: [number, number][], q: [number, number]): number {
  const P = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], hi: [number, number][] = [];
  for (const p of P) { while (lo.length > 1 && turn(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of P.reverse()) { while (hi.length > 1 && turn(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  const H = lo.slice(0, -1).concat(hi.slice(0, -1));
  let least = Infinity;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length], e = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(e[0], e[1]);
    // (the hull goes round counter-clockwise: inside is to the left of each edge)
    least = Math.min(least, ((q[1] - a[1]) * e[0] - (q[0] - a[0]) * e[1]) / l);
  }
  return least;
}

/** The rule every written action is held to, as it steps (and every attack steps): the pendulum's.
 *    - his centre of mass is not told: it is the pendulum's path (`carry`) of the pressure the action tells
 *    - that pressure is under the soles that are down, every frame (under the one foot that is down while the other
 *      is off the floor)
 *    - he is still at the first frame and at the last
 *  Returns what is wrong (and the least room the pressure has inside the soles, metres). */
export function pendulumHeld(F: Fighter, W: Written): { wrong: string[]; room: number } {
  const wrong: string[] = [], N = W.frames, C = Array.from({ length: N }, (_, t) => W.at(t));
  const again = carry(C.map(c => c.press), W.fps, W.said.centreHeight, [Math.floor(N / 3), Math.ceil((2 * N) / 3)]).com;
  let worst = 0, at = 0, room = Infinity, where = 0;
  for (let t = 0; t < N; t++) {
    const c = C[t], d = Math.hypot(c.over[0] - again[t][0], c.over[1] - again[t][1]);
    if (!(d <= worst)) { worst = d; at = t; }
    const soles = (['L', 'R'] as Side[]).filter(s => c.foot[s].down).flatMap(s => sole(F, c.foot[s]));
    const r = soles.length ? inside(soles, c.press) : -Infinity;
    if (r < room) { room = r; where = t; }
  }
  if (!(worst < 1e-4)) wrong.push(`his centre of mass is told, not the pendulum's: ${(worst * 100).toFixed(2)} cm from it at frame ${at}`);
  if (room < -1e-3) wrong.push(`the floor pushes him outside the soles that are down: ${(-room * 100).toFixed(1)} cm out at frame ${where}`);
  // (still: not moving, and right over where the floor pushes him, or the pendulum would carry him off)
  for (const [a, b, e] of [[0, 1, 0], [N - 2, N - 1, N - 1]]) {
    const v = Math.hypot(C[b].over[0] - C[a].over[0], C[b].over[1] - C[a].over[1]) * W.fps, p = Math.hypot(C[e].over[0] - C[e].press[0], C[e].over[1] - C[e].press[1]);
    if (v > 0.005 || p > 0.001) wrong.push(`he is not still at frame ${e}: moving ${(v * 100).toFixed(1)} cm/s, ${(p * 100).toFixed(1)} cm off the pressure`);
  }
  return { wrong, room };
}

/** The rule every written action is held to, as a body: inside its ranges (RANGE), every frame solved.
 *    - neither upper arm points more than `behind` behind its shoulder girdle's plane (the angle between the arm and
 *      that plane, on its back side; the girdle as the shoulder's rhythm leaves it)
 *    - the chest is not turned more than `waist` against the pelvis
 *  Returns what is wrong, and the most of each (degrees, and the frame). */
export function rangesHeld(F: Fighter, W: Written, most: { behind?: number; waist?: number } = {}) {
  const behind = most.behind ?? RANGE.behind, waist = most.waist ?? RANGE.waist, wrong: string[] = [];
  const arm = { L: [-90, 0], R: [-90, 0] } as Record<Side, [number, number]>, twist: [number, number] = [0, 0];
  for (let t = 0; t < W.frames; t++) {
    const c = W.at(t), s = solve(F, c);
    for (const sd of ['L', 'R'] as Side[]) {
      const g = app(tr(s.R['clav' + sd]), unit(sub(s.P['fore' + sd], s.P['upper' + sd]))), a = Math.asin(Math.max(-1, Math.min(1, -g[2]))) / DEG;
      if (a > arm[sd][0]) arm[sd] = [a, t];
    }
    const w = Math.abs(c.chest - c.pelvis) / DEG;
    if (w > twist[0]) [twist[0], twist[1]] = [w, t];
  }
  for (const sd of ['L', 'R'] as Side[]) if (arm[sd][0] > behind) wrong.push(`the ${sd === 'L' ? 'left' : 'right'} upper arm ${arm[sd][0].toFixed(0)} deg behind its girdle at frame ${arm[sd][1]} (at most ${behind})`);
  if (twist[0] > waist + 0.5) wrong.push(`the waist twisted ${twist[0].toFixed(0)} deg at frame ${twist[1]} (at most ${waist})`);
  return { wrong, arm, twist };
}
