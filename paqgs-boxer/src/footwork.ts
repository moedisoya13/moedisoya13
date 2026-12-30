// The fighters' footwork and blocks, written in the motion grammar (src/motion.ts): nothing here is thrown, everything is
// done on the bounce, and the same rules hold (the pendulum's, the body's ranges).
//   beats   pixel-boxer's time: the feet take turns, one foot off the floor at a time (13 frames), both down 8 frames
//           between, his weight going over in the middle of those (as oneTwoHookBounce's bounce; his own feet are in the air
//           16 to 20 frames, which the floor's law does not allow a body that is outside its feet meanwhile)
//   steps   a beat that goes somewhere: the foot on the side he goes to first, the other after it by as much, never past
//           it (pixel-boxer's: 0.31 and 0.28 m in and out, 0.24 m and more to the side a step)
//   weight  not told: the pendulum's path of the pressure under the feet, so he leans into a step before it is taken
//   trunk   tipped the way he moves, by how fast (`TIP`); the pelvis turned a little with the foot in the air, the chest
//           against it; the hips sunk as a foot comes down and risen under the next, the gloves a little late behind them
//   blocks  the gloves held where the blow would come (HOLDS), up in 13 frames, as a foot comes down and both are under him
import { type V3, add, scl } from './m3.ts';
import { type Fighter, type Side, type Step, type Written, type Controls, type Foot, type Key, GUARD, solve, track, carry, stepping } from './motion.ts';

/** pixel-boxer's man's leg (m): F.k is a fighter's over it */
const SOURCE_LEG = 0.83;
const DEG = Math.PI / 180, AIR = 13, BOTH = 8, FIRST = 17;
/** the trunk's tip and side bend for each metre a second his centre of mass goes (degrees) */
const TIP = { ahead: 7, aside: 6 };

/** one foot off the floor and down again, `d` (x, z; pixel-boxer's size, metres) from where it was */
export interface Beat { foot: Side; d?: [number, number]; high?: number }
/** What the arms and the trunk do in a block (all added to the guard's): the gloves from the head's middle (as GUARD), the
 *  elbows' side, the trunk's side bend (left shoulder up) and turn, tipped forward, the chin tucked (degrees), the hips
 *  lowered (a share of the legs) */
export interface Hold { L?: V3; R?: V3; poleL?: V3; poleR?: V3; tilt?: number; turn?: number; lean?: number; nod?: number; crouch?: number }
export interface Held { name: string; from: number; up: number; till: number; down: number; hold: Hold }

/** the blocks. cover: both gloves on the brow, the elbows in front of the ribs, the chin down behind them. sideL / sideR:
 *  one glove against the temple, its elbow out over the shoulder's front, for a hook. ribsL / ribsR: the elbow brought down
 *  to the hip by the trunk's side bend and the arm, the glove under the chin, for a hook to the body. parryR / parryL: the glove
 *  taps a straight punch across, a hand's breadth ahead of the face, and is back */
export const HOLDS: Record<'cover' | 'sideL' | 'sideR' | 'ribsL' | 'ribsR' | 'parryR' | 'parryL', Hold> = {
  cover: { L: [0.5, -0.5, 0.95], R: [-0.54, -0.52, 0.88], poleL: [0.05, -1, 0.15], poleR: [0.05, -1, 0.15], lean: 6, nod: 9, crouch: 0.045 },
  sideL: { L: [1.06, -0.12, 0.32], poleL: [0.75, -0.85, 0.35], tilt: 5, turn: 8, nod: 5, crouch: 0.02 },
  sideR: { R: [-1.06, -0.12, 0.32], poleR: [0.75, -0.85, 0.35], tilt: -5, turn: -8, nod: 5, crouch: 0.02 },
  ribsL: { L: [0.7, -1.75, 0.75], poleL: [0.15, -1, -0.3], tilt: -22, turn: 12, lean: 7, nod: 6, crouch: 0.055 },
  ribsR: { R: [-0.8, -1.7, 0.6], poleR: [0.15, -1, -0.3], tilt: 22, turn: -10, lean: 7, nod: 6, crouch: 0.055 },
  parryR: { R: [0.12, -0.5, 1.5], turn: -7, nod: 2 },
  parryL: { L: [-0.2, -0.45, 1.55], turn: 7, nod: 2 },
};

/** An action on the beat: the feet as `beats` say, one after the other from frame 17, and the blocks of `held` over them.
 *  He stands still before the first and after the last. */
export function onBeats(F: Fighter, name: string, beats: Beat[], held: Held[] = [], opts: { spread?: number } = {}): Written {
  const k = F.k, fps = 60, guard = { pelvis: -28, chest: -36, lean: 6, h: 0.9 };
  const steps: Step[] = beats.map((b, i) => ({ lead: b.foot, d: [(b.d?.[0] ?? 0) * k, (b.d?.[1] ?? 0) * k], lift: FIRST + i * (AIR + BOTH), land: FIRST + i * (AIR + BOTH) + AIR, high: [b.high ?? (b.d ? 0.05 : 0.044), 0] }));
  const last = steps[steps.length - 1].land, N = last + 22, quiet: [number, number] = [11, last + 9], foot = stepping(F, steps);
  // where the floor pushes him (a share of the way from the rear foot to the front one): over the foot that stays, going
  // over to the next in the two middle frames while both are down
  const on = (b: Beat) => (b.foot === 'L' ? 0 : 1);
  const share = (s0: number, s1: number) => {
    const K: Key[] = [[0, s0], [quiet[0], s0], [quiet[0] + 3, on(beats[0])]];
    steps.forEach((q, i) => { K.push([q.land + 3, on(beats[i])]); if (i + 1 < beats.length) K.push([q.land + 5, on(beats[i + 1])]); });
    K.push([quiet[1], s1], [N - 1, s1]); return track(K);
  };
  const air = (s: Side) => { const mine = steps.filter(q => q.lead === s); return (t: number) => { const q = mine.find(q => t > q.lift && t < q.land); return q ? Math.sin((Math.PI * (t - q.lift)) / (q.land - q.lift)) : 0; }; };
  const up = { L: air('L'), R: air('R') };
  const feet = (t: number): Record<Side, Foot> => ({ L: { yaw: -12 * DEG, heel: 10 * up.L(t) * DEG, ...foot('L', t) }, R: { yaw: -48 * DEG, heel: (10 + 8 * up.R(t)) * DEG, ...foot('R', t) } });
  const pressed = (s0: number, s1: number) => {
    const sh = share(s0, s1);
    return Array.from({ length: N }, (_, t): [number, number] => {
      const f = feet(t), s = f.L.down && !f.R.down ? 1 : f.R.down && !f.L.down ? 0 : sh(t), r = f.R.at, q = [f.L.at[0], f.L.at[1] - 0.035 * k];
      return [r[0] + (q[0] - r[0]) * s, r[1] + (q[1] - r[1]) * s];
    });
  };
  // (he stands before and after with his weight where the pendulum leaves it, as in oneTwoHookBounce)
  const stood = (height: number): [number, number] => {
    let a: [number, number] = [0.5, 0.5];
    for (let pass = 0; pass < 2; pass++) for (const e of [0, 1]) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2, q: [number, number] = e ? [a[0], mid] : [mid, a[1]]; if (carry(pressed(q[0], q[1]), fps, height, quiet).shift[1][e] < 0) lo = mid; else hi = mid; }
      a = e ? [a[0], (lo + hi) / 2] : [(lo + hi) / 2, a[1]];
    }
    return a;
  };
  // the hips: sunk as his weight goes over, risen as the foot in the air comes down (less over a long step, which the legs
  // have to reach), as pixel-boxer's do
  const long = (q: Step) => Math.min(1, Math.hypot(q.d[0], q.d[1]) / (0.3 * k));
  const rise = track([[0, guard.h], [quiet[0] - 3, guard.h], ...steps.flatMap((q): Key[] => [[q.lift + 1, guard.h - 0.03 - 0.008 * long(q)], [q.land - 1, guard.h + 0.034 - 0.04 * long(q)]]), [quiet[1] - 1, guard.h - 0.02], [N - 6, guard.h]]);
  const W = held.map(q => ({ ...q, w: track([[q.from, 0], [q.up, 1], [q.till, 1], [q.down, 0]]) }));
  const sum = (t: number, f: (h: Hold) => number | undefined) => W.reduce((a, q) => a + q.w(t) * (f(q.hold) ?? 0), 0);
  const mixed = (t: number, base: V3, f: (h: Hold) => V3 | undefined) => W.reduce((a, q) => { const to = f(q.hold); return to ? add(a, scl([to[0] - base[0], to[1] - base[1], to[2] - base[2]], q.w(t))) : a; }, base);
  const write = (height: number, st: [number, number], sunk: number[] = []) => {
    const C = carry(pressed(st[0], st[1]), fps, height, quiet), at = (t: number) => C.com[Math.max(0, Math.min(N - 1, Math.round(t)))];
    // (his speed over the floor, m/s, evened over 6 frames)
    const v = (t: number, i: 0 | 1) => ((at(t + 3)[i] - at(t - 3)[i]) / 6) * fps, far = F.head.r + F.glove, legs = SOURCE_LEG * k;
    return (t: number): Controls => {
      const i = Math.max(0, Math.min(N - 1, Math.round(t))), swing = up.L(t) - up.R(t), later = up.L(t - 3) - up.R(t - 3), pole: V3 = [0.3, -1, -0.25];
      const late = ((rise(t - 4) - rise(t)) * legs) / far, hold = (s: Side): V3 => { const h = mixed(t, GUARD[s], q => q[s]); return [h[0], h[1] + late * 0.7, h[2]]; };
      return {
        pelvis: (guard.pelvis - 3 * swing) * DEG, chest: (guard.chest + 2.5 * later + sum(t, h => h.turn)) * DEG, h: rise(t) - sum(t, h => h.crouch) - (sunk[i] ?? 0),
        lean: (guard.lean + TIP.ahead * v(t, 1) + sum(t, h => h.lean)) * DEG, tilt: (-TIP.aside * v(t, 0) + sum(t, h => h.tilt)) * DEG, nod: sum(t, h => h.nod) * DEG,
        over: C.com[i], press: C.press[i], foot: feet(t), clav: { L: 0, R: 0 }, spread: (opts.spread ?? 0) * (1 - Math.min(1, W.reduce((a, q) => a + q.w(t), 0))),
        glove: { L: { s: 0, to: null }, R: { s: 0, to: null } }, hold: { L: hold('L'), R: hold('R') }, pole: { L: mixed(t, pole, q => q.poleL), R: mixed(t, pole, q => q.poleR) },
      };
    };
  };
  let st = stood(1);
  const height = solve(F, write(1, st)(0)).com[1];
  st = stood(height);
  // where the legs do not reach the height told (a foot a long step from under him), `solve` lowers the hips just as far as
  // they must be, with a jerk at each end: the hips are told lower there instead, sinking into it over `EVEN` frames and out
  // of it (the most within that many frames, evened over as many: never less than what is needed)
  const EVEN = 6, legs = SOURCE_LEG * k, first = write(height, st), drop = Array.from({ length: N }, (_, t) => solve(F, first(t)).drop / legs);
  const near = drop.map((_, t) => Math.max(...drop.slice(Math.max(0, t - EVEN), t + EVEN + 1))), win = Array.from({ length: 2 * EVEN + 1 }, (_, i) => 1 + Math.cos((Math.PI * (i - EVEN)) / (EVEN + 1)));
  const sunk = near.map((_, t) => { let a = 0, n = 0; for (let j = -EVEN; j <= EVEN; j++) { a += win[j + EVEN] * near[Math.max(0, Math.min(N - 1, t + j))]; n += win[j + EVEN]; } return a / n; });
  const gone = steps.filter(q => q.lead === 'L').reduce((a, q) => [a[0] + q.d[0], a[1] + q.d[1]], [0, 0]);
  return { name, frames: N, fps, steps, target: [0, 0, 0], at: write(height, st, sunk), blows: [], marks: held.map(q => ({ name: q.name, tick: q.up })),
    said: { centreHeight: height, wind: 0, waist: 0, stoodFirst: st[0], stoodLast: st[1], goneX: gone[0], goneZ: gone[1], longest: Math.max(...steps.map(q => Math.hypot(...q.d))) } };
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

const L: Beat = { foot: 'L' }, R: Beat = { foot: 'R' };
const go = (a: Side, d: [number, number]): Beat[] => [{ foot: a, d }, { foot: a === 'L' ? 'R' : 'L', d }];
const IN = go('L', [0, 0.3]), OUT = go('R', [0, -0.3]), LEFT = go('L', [0.26, 0]), RIGHT = go('R', [-0.26, 0]);
/** when beat i's foot is down (frames), for a block to be up by */
const down = (i: number) => FIRST + i * (AIR + BOTH) + AIR;
const block = (name: string, hold: Hold, i: number, stay = 12, off = 20): Held => ({ name, from: down(i) - 14, up: down(i) - 1, till: down(i) + stay, down: down(i) + stay + off, hold });
const tap = (name: string, hold: Hold, i: number): Held => ({ name, from: down(i) - 6, up: down(i), till: down(i) + 2, down: down(i) + 12, hold });

/** the actions: the steps in and out, to either side, one on another without a bounce between; the blocks on the bounce */
export const FOOTWORK = {
  'step-inout': (F: Fighter, o = {}) => onBeats(F, 'step-inout', [L, R, ...IN, L, R, ...OUT, L], [], o),
  'step-side': (F: Fighter, o = {}) => onBeats(F, 'step-side', [R, ...LEFT, L, R, L, ...RIGHT, L], [], o),
  'step-chain': (F: Fighter, o = {}) => onBeats(F, 'step-chain', [L, R, ...IN, ...IN, ...LEFT, ...OUT, ...OUT, L, ...RIGHT, L], [], o),
  cover: (F: Fighter, o = {}) => onBeats(F, 'cover', [L, R, L, ...go('R', [0, -0.08]), R, L, R], [{ name: '커버', from: down(1) - 12, up: down(1) - 1, till: down(5) + 4, down: down(5) + 18, hold: HOLDS.cover }], o),
  block: (F: Fighter, o = {}) => onBeats(F, 'block', [L, R, L, R, L, R, L], [block('왼쪽 블록', HOLDS.sideL, 1), block('오른쪽 블록', HOLDS.sideR, 4)], o),
  'block-body': (F: Fighter, o = {}) => onBeats(F, 'block-body', [L, R, L, R, L, R, L], [block('왼쪽 바디 블록', HOLDS.ribsL, 1), block('오른쪽 바디 블록', HOLDS.ribsR, 4)], o),
  parry: (F: Fighter, o = {}) => onBeats(F, 'parry', [L, R, L, R, L, R], [tap('뒷손 패리', HOLDS.parryR, 1), tap('앞손 패리', HOLDS.parryL, 4)], o),
} satisfies Record<string, (F: Fighter, o?: { spread?: number }) => Written>;
export type FootworkName = keyof typeof FOOTWORK;
