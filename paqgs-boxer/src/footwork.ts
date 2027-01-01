// The fighters' footwork and blocks, written in the motion grammar (src/motion.ts): nothing here is thrown, everything is
// done on the bounce, and the same rules hold (the pendulum's, the body's ranges).
//   beats   pixel-boxer's own time (its rhythm bounce and its pendulum step): the feet take turns, one foot always on its way:
//           14 frames in the air, both down for 4, 17 from one to the next; his weight goes over in the middle of those 4. Not all
//           as long: of a step's two feet the first hangs (19) and the second is snapped after it (13), a gallop; a rock on the
//           spot is as long as the first: long-short, long-short, long (`HANG`, `SNAP`)
//   steps   a beat that goes somewhere: the foot on the side he goes to first, the other after it, never past it (pixel-boxer's
//           pendulum step: the lead foot in 0.26 m, the rear after it 0.31, the lead a little on, and out the same way)
//   spring  a foot is up as soon as it leaves the floor and until it is down; its heel rises before it goes, is kicked up
//           behind it and comes down last; the knees give as he lands, short and hard, he is thrown up off them and hangs over
//           the next step as a thrown ball does (`SPRING`): the longer the beat the higher, a long one 7 cm, a short one 3, and the higher he was the deeper he is caught; never
//           falling faster than a body can (`falls`). His trunk bends and his shoulders and gloves sink a little after his hips do
//   weight  not told: the pendulum's path of the pressure under the feet, so he leans into a step before it is taken
//   trunk   bent forward over the bounce, tipped the way he moves by how fast (`TIP`), and with every beat loaded over the foot he
//           stands on (`LOAD`), from the floor up, each part a little after the one under it: the pelvis turns to that side, the
//           chest after it and further, that side's shoulder goes down and the other comes up and forward, the head goes off
//           the line over the foot (his weight stays where the pendulum has it, so the hips go the other way under it); the
//           gloves go with the face, last, the lead one reaching out as he steps in. No two beats quite as big (`UNEVEN`).
//           (Until 2027-01-01 the trunk hardly moved: the chest turned 6 degrees in all, the head went 3 cm to the side. How
//           much and in what order: read off a recorded side step and two drawn slips in a public set of sports motions; only
//           measured, nothing of it is here: docs/handoff.md)
//   slips   the head taken off the line between steps, and under it from one side to the other (a weave): `SLIPS`
//   blocks  the gloves held where the blow would come (HOLDS), up in 13 frames, as a foot comes down and both are under him
import { type V3, add, scl } from './m3.ts';
import { type Fighter, type Side, type Step, type Written, type Controls, type Foot, type Key, GUARD, solve, track, carry, stepping, ahead, falls } from './motion.ts';

/** pixel-boxer's man's leg (m): F.k is a fighter's over it */
const SOURCE_LEG = 0.83;
const DEG = Math.PI / 180, AIR = 14, BOTH = 3, FIRST = 17;
/** the bounce: caught in `push` of the beat's length, and for the rest falling at `fall` g, up and over as a thrown ball; `sink`: how
 *  much of the height he fell from he is caught under the line; how much further he bends forward on it, and how much more as he is caught (degrees) */
const SPRING = { push: 0.3, fall: 0.76, sink: 0.3 }, BENT = 8, GIVE = 3;
const MOSTFALL = 0.96;
const HANG = { air: 15, both: 4 }, SNAP = { air: 10, both: 3 }, ROCK = { air: 14, both: 5 };
/** the trunk's tip and side bend for each metre a second his centre of mass goes (degrees) */
const TIP = { ahead: 11, aside: 12 };
/** the trunk over the foot he stands on: degrees to either side, and how many frames after the feet */
const LOAD = { pelvis: [6, 0], chest: [10, 3], tilt: [7, 4], shrug: [3.5, 5], clav: [5, 5], glove: [0.11, 6] } as const;
const MOST = 20;
const UNEVEN = [1, 0.86, 1.1, 0.93, 1.06, 0.84, 1.04];

/** one foot off the floor and down again, `d` (x, z; pixel-boxer's size, metres) from where it was (`air`, `both`: how long it
 *  is off the floor and both are down after it, frames) */
export interface Beat { foot: Side; d?: [number, number]; high?: number; air?: number; both?: number }
/** What the arms and the trunk do in a block (all added to the guard's): the gloves from the head's middle (as GUARD), the
 *  elbows' side, the trunk's side bend (left shoulder up) and turn, tipped forward, the chin tucked (degrees), the hips
 *  lowered (a share of the legs) */
export interface Hold { L?: V3; R?: V3; poleL?: V3; poleR?: V3; tilt?: number; turn?: number; lean?: number; nod?: number; crouch?: number; roll?: number }
export interface Held { name: string; from: number; up: number; till: number; down: number; hold: Hold }
/** what is held, told by the beats: when the i-th foot leaves the floor and is down (frames) */
export type Plan = (lift: (i: number) => number, down: (i: number) => number) => Held[];

/** the blocks. cover: both gloves on the brow, the elbows in front of the ribs, the chin down behind them. sideL / sideR:
 *  one glove against the temple, its elbow out over the shoulder's front, for a hook. ribsL / ribsR: the elbow brought down
 *  to the hip by the trunk's side bend and the arm, the glove under the chin, for a hook to the body. parryR / parryL: the glove
 *  taps a straight punch across, a hand's breadth ahead of the face, and is back */
export const HOLDS: Record<'cover' | 'sideL' | 'sideR' | 'ribsL' | 'ribsR' | 'parryR' | 'parryL', Hold> = {
  cover: { L: [0.5, -0.5, 0.95], R: [-0.54, -0.52, 0.88], poleL: [0.05, -1, 0.15], poleR: [0.05, -1, 0.15], lean: 6, nod: 9, crouch: 0.045 },
  sideL: { L: [1.04, -0.12, 0.46], poleL: [0.75, -0.85, 0.35], tilt: 5, turn: 8, nod: 5, crouch: 0.02 },
  sideR: { R: [-1.04, -0.12, 0.46], poleR: [0.75, -0.85, 0.35], tilt: -5, turn: -8, nod: 5, crouch: 0.02 },
  ribsL: { L: [0.7, -1.75, 0.75], poleL: [0.15, -1, -0.3], tilt: -22, turn: 12, lean: 7, nod: 6, crouch: 0.055 },
  ribsR: { R: [-0.8, -1.7, 0.6], poleR: [0.15, -1, -0.3], tilt: 22, turn: -10, lean: 7, nod: 6, crouch: 0.055 },
  parryR: { R: [0.02, -0.2, 1.7], L: [0.72, -1.05, 1.1], turn: -7, nod: 2 },
  parryL: { L: [-0.2, -0.45, 1.55], turn: 7, nod: 2 },
};

/** the head off the line: to his right (outside the other man's jab: the right shoulder down over the right hip, the left one
 *  coming forward) and to his left; the gloves stay by the face */
export const SLIPS: Record<'right' | 'left', Hold> = {
  right: { tilt: 15, roll: 7, turn: -9, lean: 6, nod: 4, crouch: 0.03 },
  left: { tilt: -15, roll: -7, turn: 16, lean: 7, nod: 4, crouch: 0.03 },
};
/** An action on the beat: the feet as `beats` say, one after the other from frame 17, and the blocks of `held` over them.
 *  He stands still before the first and after the last. `stride`: how long the steps are against pixel-boxer's at his size
 *  (less for a man who stands on less of his feet); `sway`: how far he goes from side to side with every beat (1: `LOAD`) */
export function onBeats(F: Fighter, name: string, beats: Beat[], plans: Plan[] = [], opts: { spread?: number; stride?: number; upper?: number; sway?: number } = {}): Written {
  // (the same foot twice running would leave him on the other for half a second, falling away from it)
  beats.forEach((b, i) => { if (i && b.foot === beats[i - 1].foot) throw new Error(`${name}: the ${b.foot} foot twice running (beats ${i - 1} and ${i}): the feet take turns`); });
  const stride = opts.stride ?? 1, k = F.k, fps = 60, guard = { pelvis: -28, chest: -36, lean: 6, h: 0.9 };
  const lifts: number[] = []; beats.forEach((b, i) => lifts.push(i ? lifts[i - 1] + (beats[i - 1].air ?? AIR) + (beats[i - 1].both ?? BOTH) : FIRST));
  const steps: Step[] = beats.map((b, i) => ({ lead: b.foot, d: [(b.d?.[0] ?? 0) * k * stride, (b.d?.[1] ?? 0) * k * stride], lift: lifts[i], land: lifts[i] + (b.air ?? AIR), high: [b.high ?? 0.042 + 0.05 * Math.min(1, Math.hypot(...(b.d ?? [0, 0])) / 0.26), 0], spring: true }));
  const held = plans.flatMap(p => p(i => steps[i].lift, i => steps[i].land));
  const last = steps[steps.length - 1].land, N = last + 22, quiet: [number, number] = [11, last + 9], foot = stepping(F, steps);
  // where the floor pushes him (a share of the way from the rear foot to the front one): over the foot that stays, going
  // over to the next from one frame to the next in the middle of the four while both are down
  const on = (b: Beat) => (b.foot === 'L' ? 0 : 1);
  const share = (s0: number, s1: number) => {
    const K: Key[] = [[0, s0], [quiet[0], s0], [quiet[0] + 3, on(beats[0])]];
    steps.forEach((q, i) => { const m = q.land + Math.max(1, Math.floor((beats[i].both ?? BOTH) / 2)); K.push([m, on(beats[i])]); if (i + 1 < beats.length) K.push([m + 1, on(beats[i + 1])]); });
    K.push([quiet[1], s1], [N - 1, s1]); return track(K);
  };
  // the heels: down after the foot is, up again as his weight leaves it, kicked up behind it as it goes, and down (the front
  // foot's a little under its toes) before it lands
  const heelOf = (s: Side) => {
    const rest = s === 'L' ? 3 : 10, mine = steps.map((q, i) => ({ q, far: Math.min(1, Math.hypot(...(beats[i].d ?? [0, 0])) / 0.26) })).filter(x => x.q.lead === s), kick = s === 'L' ? [12, 20] : [16, 26];
    if (!mine.length) return () => rest;
    return track([[0, s === 'L' ? 0 : 10], [FIRST - 4, rest], ...mine.flatMap(({ q, far }, i): Key[] => {
      const next = mine[i + 1]?.q; return [[q.lift, rest + 5 + 9 * far], [q.lift + 4, rest + kick[0] + (kick[1] - kick[0]) * far], [q.land, s === 'L' ? -2 : 6], [q.land + 5, rest], ...(next ? [[next.lift - 5, rest]] as Key[] : [])]; }), [N - 6, s === 'L' ? 0 : 10]]);
  };
  const heel = { L: heelOf('L'), R: heelOf('R') };
  const feet = (t: number): Record<Side, Foot> => ({ L: { yaw: -12 * DEG, heel: heel.L(t) * DEG, ...foot('L', t) }, R: { yaw: -48 * DEG, heel: heel.R(t) * DEG, ...foot('R', t) } });
  const pressed = (s0: number, s1: number) => {
    const sh = share(s0, s1);
    return Array.from({ length: N }, (_, t): [number, number] => {
      const f = feet(t), s = f.L.down && !f.R.down ? 1 : f.R.down && !f.L.down ? 0 : sh(t), r = f.R.at, q = f.L.at;
      return [r[0] + (q[0] - r[0]) * s, r[1] + (q[1] - r[1]) * s];
    });
  };
  // (on the ball of the front foot, as of the rear one: the middle of the soles as they are, measured on the five; one of them
  // has shoes that stand on their front half alone)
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
  const W = held.map(q => ({ ...q, w: track([[q.from, 0], [q.up, 1], [q.till, 1], [q.down, 0]]) }));
  // the hips: lowest as the foot has left the floor and the other has taken him; from there thrown up and over the step to the
  // next low (`SPRING`): up hard for half of `push`, falling at `fall` g the rest, caught for the other half; begun and ended over the
  // first beat and the last, and less while a block holds him
  const on_ = track([[quiet[0] - 4, 0], [FIRST + 5, 1], [last - 5, 1], [quiet[1] + 4, 0]]), legs_ = SOURCE_LEG * k;
  const lows = [...steps.map(q => q.lift + 2), last + (beats[beats.length - 1].both ?? BOTH) + 2];
  const high = (i: number) => (SPRING.fall * spring[i] * 9.81 * ((lows[i + 1] - lows[i]) / fps) ** 2 * (1 - SPRING.push)) / 8, under = (i: number) => -SPRING.sink * (i > 0 ? high(i - 1) : 0);
  const thrown = (t: number): [number, number] => {                    // (how high he is over the line, m; and 1 as he is caught, -1 at the top)
    let i = 0; while (i + 1 < lows.length - 1 && t >= lows[i + 1]) i++;
    const T = (lows[i + 1] - lows[i]) / fps, u = Math.max(0, Math.min(1, (t - lows[i]) / fps / T)), p = SPRING.push, a = SPRING.fall * spring[i] * 9.81, h = high(i), m = Math.min(u, 1 - u);
    const y = m < p / 2 ? (a * (1 - p) / p) * (m * T) ** 2 / 2 : h - (a * ((0.5 - m) * T) ** 2) / 2, e = u * u * (3 - 2 * u);
    return [y + under(i) + (under(Math.min(i + 1, lows.length - 2)) - under(i)) * e, 1 - (2 * y) / h];
  };
  const spring: number[] = lows.map(() => 1);                          // (how much of it he can do, beat by beat: see below)
  const blocked = (t: number) => Math.min(1, W.reduce((a, q) => a + (q.hold.L || q.hold.R ? q.w(t) : 0), 0));
  const MID = 0.022, rise = (t: number) => guard.h + (on_(t) * (1 - 0.35 * blocked(t)) * (thrown(t)[0] - MID)) / legs_;
  const caught = (t: number) => on_(t) * (1 - 0.35 * blocked(t)) * thrown(t)[1];
  // the load: 1 while he stands on the rear foot, -1 on the front one, going over in the middle of the two down; each beat as big
  // as `UNEVEN` has it, the slow ones bigger than the quick
  const upper = opts.upper ?? 1, sway = opts.sway ?? 1, most = MOST * (sway > 1 ? 1.15 : 1), edge = (i: number) => (i <= 0 ? lifts[0] - 1.5 : steps[i - 1].land + (beats[i - 1].both ?? BOTH) / 2);
  const load = (t: number) => {
    for (let i = 0; i < steps.length; i++) { const a = edge(i), b = edge(i + 1); if (t >= a && t < b) return (beats[i].foot === 'L' ? 1 : -1) * UNEVEN[i % UNEVEN.length] * Math.min(1.25, (b - a) / (AIR + BOTH)) * Math.sin((Math.PI * (t - a)) / (b - a)); }
    return 0;
  };
  // (evened over the change of feet)
  const loaded = (t: number, late: number) => { let a = 0; for (let j = -2; j <= 2; j++) a += load(t - late + j); return (upper * a) / 5; };
  // the lead glove reaching as the lead foot steps in
  const into = steps.filter(q => q.lead === 'L' && q.d[1] > 0.12 * k), reach = (t: number) => into.reduce((a, q) => a + Math.max(0, Math.sin((Math.PI * (t - q.lift - 2)) / (AIR + 12))) * (t > q.lift + 2 && t < q.land + 14 ? 1 : 0), 0);
  const sum = (t: number, f: (h: Hold) => number | undefined) => W.reduce((a, q) => a + q.w(t) * (f(q.hold) ?? 0), 0);
  const mixed = (t: number, base: V3, f: (h: Hold) => V3 | undefined) => W.reduce((a, q) => { const to = f(q.hold); return to ? add(a, scl([to[0] - base[0], to[1] - base[1], to[2] - base[2]], q.w(t))) : a; }, base);
  const write = (height: number, st: [number, number], sunk: number[] = []) => {
    const C = carry(pressed(st[0], st[1]), fps, height, quiet), at = (t: number) => C.com[Math.max(0, Math.min(N - 1, Math.round(t)))];
    // (his speed over the floor, m/s, evened over 6 frames)
    const v = (t: number, i: 0 | 1) => ((at(t + 3)[i] - at(t - 3)[i]) / 6) * fps, far = F.head.r + F.glove, legs = SOURCE_LEG * k;
    // (two gloves cannot be in one place: where the holds would put them into each other they are moved apart, each as far,
    // to either side)
    const apart = (L: V3, R: V3): Record<Side, V3> => {
      const dx = L[0] - R[0], rest = (L[1] - R[1]) ** 2 + (L[2] - R[2]) ** 2, need = (2.12 * F.glove) / far, more = (Math.sqrt(Math.max(0, need * need - rest)) - dx) / 2;
      return more > 0 ? { L: [L[0] + more, L[1], L[2]], R: [R[0] - more, R[1], R[2]] } : { L, R };
    };
    return (t: number): Controls => {
      const i = Math.max(0, Math.min(N - 1, Math.round(t))), pole: V3 = [0.3, -1, -0.25], free = 1 - 0.7 * blocked(t);
      const by = (q: keyof typeof LOAD) => free * LOAD[q][0] * (q === 'tilt' ? sway : 1 + (sway - 1) / 2) * loaded(t, LOAD[q][1]);
      // (the three that tip him, his way, the beat and a slip, together no further than `MOST`, evenly; a block's own bend on top)
      const slips = (t: number) => W.reduce((a, q) => a + (q.hold.L || q.hold.R ? 0 : q.w(t) * (q.hold.tilt ?? 0)), 0), bent = (t: number) => sum(t, h => h.tilt) - slips(t);
      const tipped = (t: number) => bent(t) + most * Math.tanh((-TIP.aside * v(t - 2, 0) + free * sway * LOAD.tilt[0] * loaded(t, LOAD.tilt[1]) + slips(t)) / most), eased = 1 - 0.75 * Math.min(1, Math.abs(slips(t)) / 15);
      // (the gloves a little late behind the head as it goes up and down and from side to side: half of where it was 3 frames before;
      // but never into the face: the one he goes toward goes with him, and neither comes back at it)
      const late = ((rise(t - 4) - rise(t)) * legs) / far, sunkIn = free * caught(t - 3), side = (0.5 * 0.45 * k * Math.sin((tipped(t) - tipped(t - 3)) * DEG)) / far, g = by('glove');
      const hold = (s: Side): V3 => { const h = mixed(t, GUARD[s], q => q[s]), a = s === 'L' ? 1 : -1; return [h[0] + (s === 'L' ? Math.max(0, side) : Math.min(0, side)), h[1] + late - 0.06 * sunkIn + a * g, h[2] + Math.max(-0.05, a * g * 1.2) + (s === 'L' ? 0.28 * upper * free * reach(t) : 0)]; };
      return {
        pelvis: (guard.pelvis - by('pelvis') + 0.35 * sum(t, h => (h.L || h.R ? 0 : h.turn))) * DEG, chest: (guard.chest - by('chest') + sum(t, h => h.turn)) * DEG, h: rise(t) - sum(t, h => h.crouch) - (sunk[i] ?? 0),
        lean: (guard.lean + BENT * on_(t) + GIVE * caught(t - 2) + TIP.ahead * v(t - 2, 1) + sum(t, h => h.lean)) * DEG, tilt: tipped(t) * DEG, roll: (0.3 * (tipped(t) - sum(t, h => h.tilt)) + sum(t, h => h.roll)) * DEG, nod: sum(t, h => h.nod) * DEG,
        over: C.com[i], press: C.press[i], foot: feet(t), clav: { L: eased * by('clav') * DEG, R: -eased * by('clav') * DEG }, shrug: { L: (eased * by('shrug') - 2 * sunkIn) * DEG, R: (-eased * by('shrug') - 2 * sunkIn) * DEG }, spread: (opts.spread ?? 0) * (1 - blocked(t)),
        glove: { L: { s: 0, to: null }, R: { s: 0, to: null } }, hold: apart(hold('L'), hold('R')), pole: { L: mixed(t, pole, q => q.poleL), R: mixed(t, pole, q => q.poleR) },
      };
    };
  };
  let st = stood(1);
  const height = solve(F, write(1, st)(0)).com[1];
  st = stood(height);
  // where the legs do not reach the height told (a foot a long step from under him), `solve` lowers the hips just as far as
  // they must be, with a jerk at each end: the hips are told lower there instead, sinking into it and out of it (`ahead`)
  // (and every beat's bounce as big as it can be with his weight never falling faster than `MOSTFALL` g there: a long step sinks him on
  // top of it, and the longer his legs the more; a beat that asks too much is made smaller, and the next a little with it)
  let sunk: number[] = [];
  for (let pass = 0; pass < 24; pass++) {
    const a = write(height, st); sunk = ahead(Array.from({ length: N }, (_, t) => solve(F, a(t)).drop / (SOURCE_LEG * k)), 9);
    const b = write(height, st, sunk), y = Array.from({ length: N }, (_, t) => solve(F, b(t)).com[1]), over = new Set<number>();
    for (let t = 3; t < N - 3; t++) if (falls(y.slice(t - 3, t + 4), fps)[0] > MOSTFALL) { let i = 0; while (i + 1 < lows.length - 1 && t >= lows[i + 1]) i++; over.add(i); }
    if (!over.size) break;
    for (const i of over) { spring[i] *= 0.9; if (i + 1 < spring.length && !over.has(i + 1)) spring[i + 1] *= 0.97; if (i > 0 && !over.has(i - 1)) spring[i - 1] *= 0.97; }
  }
  const gone = steps.filter(q => q.lead === 'L').reduce((a, q) => [a[0] + q.d[0], a[1] + q.d[1]], [0, 0]);
  return { name, frames: N, fps, steps, target: [0, 0, 0], at: write(height, st, sunk), blows: [], marks: held.filter(q => q.name).map(q => ({ name: q.name, tick: q.up })),
    said: { centreHeight: height, wind: 0, waist: 0, stoodFirst: st[0], stoodLast: st[1], goneX: gone[0], goneZ: gone[1], longest: Math.max(...steps.map(q => Math.hypot(...q.d))), spring: Math.min(...spring) } };
}

const L: Beat = { foot: 'L' }, R: Beat = { foot: 'R' };
const go = (a: Side, d: [number, number]): Beat[] => [{ foot: a, d }, { foot: a === 'L' ? 'R' : 'L', d }];
const block = (name: string, hold: Hold, i: number, stay = 12, off = 20): Plan => (_, down) => [{ name, from: down(i) - 14, up: down(i) - 1, till: down(i) + stay, down: down(i) + stay + off, hold }];
const tap = (name: string, hold: Hold, i: number): Plan => (_, down) => [{ name, from: down(i) - 6, up: down(i), till: down(i) + 2, down: down(i) + 12, hold }];

/** a slip on beat i, out over the foot he stands on and back in the next; a weave, out to one side on beat i and under to the other on
 *  the next */
const NAME = { right: '슬립(오른쪽)', left: '슬립(왼쪽)' } as const;
const slip = (i: number, side: keyof typeof SLIPS): Plan => (lift, down) => [{ name: NAME[side], from: lift(i) - 3, up: down(i) - 5, till: down(i) - 3, down: down(i) + 12, hold: SLIPS[side] }];
const weave = (i: number, a: keyof typeof SLIPS): Plan => (lift, down) => [{ name: '위빙', from: lift(i) - 3, up: down(i) - 5, till: down(i) - 3, down: down(i) + 9, hold: SLIPS[a] },
  { name: '위빙', from: down(i) - 3, up: down(i + 1) - 5, till: down(i + 1) - 3, down: down(i + 1) + 12, hold: SLIPS[a === 'right' ? 'left' : 'right'] },
  { name: '', from: down(i) - 10, up: down(i) + 5, till: down(i) + 6, down: down(i) + 24, hold: { lean: 8, crouch: 0.02 } }];   // (and under it between the two)
/** pixel-boxer's pendulum step, once in and out: six half beats, the feet only ever taking turns. The lead foot steps in and the
 *  rear follows it, he rocks on the lead; the rear steps out and the lead follows it, he rocks on the rear */
const rock = (foot: Side, d?: [number, number]): Beat => ({ foot, d, ...ROCK }), hang = (foot: Side, d: [number, number]): Beat => ({ foot, d, ...HANG }), snap = (foot: Side, d: [number, number]): Beat => ({ foot, d, ...SNAP });
/** (in and out a little aside, `x`: in to his left and out to his right, the foot on that side going first) */
const swing = (x: number): Beat[] => [hang('L', [x, 0.26]), snap('R', [x, 0.31]), rock('L', [0, 0.05]), hang('R', [-x, -0.26]), snap('L', [-x, -0.31]), rock('R', [0, -0.05])];
/** two in, two out, two to the left, two to the right, a rock between */
const pair = (a: Side, d: [number, number]): Beat[] => [hang(a, d), snap(a === 'L' ? 'R' : 'L', d)], two = (a: Side, d: [number, number]) => [...pair(a, d), ...pair(a, d)];
const CHAIN: Beat[] = [rock('L'), rock('R'), ...two('L', [0, 0.24]), rock('L'), ...two('R', [0, -0.24]), rock('R'), ...two('L', [0.2, 0]), rock('L'), ...two('R', [-0.2, 0]), rock('R'), rock('L')];
const ASIDE: Beat[] = [rock('L'), rock('R'), ...pair('L', [0.26, 0]), rock('L'), ...pair('R', [-0.26, 0]), rock('R'), ...pair('L', [0.26, 0]), rock('L'), ...pair('R', [-0.26, 0]), rock('R')];
const INOUT: Beat[] = [rock('L'), rock('R'), ...swing(0.1), ...swing(0.06), rock('L'), rock('R')];
/** the actions: the pendulum step in and out, swaying from side to side all the way; the same to the left and back; one step on another
 *  (two in, two out, two to the left, two to the right, a rock between, where he turns); the blocks on the bounce */
export const FOOTWORK = {
  'step-inout': (F: Fighter, o = {}) => onBeats(F, 'step-inout', INOUT, [], { sway: 2, ...o }),
  'step-side': (F: Fighter, o = {}) => onBeats(F, 'step-side', ASIDE, [], o),
  'step-chain': (F: Fighter, o = {}) => onBeats(F, 'step-chain', CHAIN, [], o),
  // the same three with the head off the line where he rocks or turns: over the foot he stands on, under to the other side as he leaves
  // (in and out: a slip, and a weave as he goes out; then a weave as he comes in, and another as he goes)
  'slip-inout': (F: Fighter, o = {}) => onBeats(F, 'slip-inout', INOUT, [weave(4, 'right'), weave(8, 'right'), weave(10, 'right')], { sway: 2, ...o }),
  'slip-side': (F: Fighter, o = {}) => onBeats(F, 'slip-side', ASIDE, [slip(4, 'right'), slip(7, 'left'), weave(10, 'right')], o),
  'slip-chain': (F: Fighter, o = {}) => onBeats(F, 'slip-chain', CHAIN, [slip(6, 'right'), slip(11, 'left'), weave(16, 'right')], o),
  cover: (F: Fighter, o = {}) => onBeats(F, 'cover', [L, R, L, ...go('R', [0, -0.08]), R, L, R], [(_, down) => [{ name: '커버', from: down(1) - 12, up: down(1) - 1, till: down(5) + 2, down: down(5) + 26, hold: HOLDS.cover }]], o),
  block: (F: Fighter, o = {}) => onBeats(F, 'block', [L, R, L, R, L, R, L], [block('왼쪽 블록', HOLDS.sideL, 1), block('오른쪽 블록', HOLDS.sideR, 4)], o),
  'block-body': (F: Fighter, o = {}) => onBeats(F, 'block-body', [L, R, L, R, L, R, L], [block('왼쪽 바디 블록', HOLDS.ribsL, 1), block('오른쪽 바디 블록', HOLDS.ribsR, 4)], o),
  parry: (F: Fighter, o = {}) => onBeats(F, 'parry', [L, R, L, R, L, R], [tap('뒷손 패리', HOLDS.parryR, 1), tap('앞손 패리', HOLDS.parryL, 4)], o),
} satisfies Record<string, (F: Fighter, o?: { spread?: number; stride?: number; upper?: number; sway?: number }) => Written>;
export type FootworkName = keyof typeof FOOTWORK;
