/* The wave (파도, docs/wave-rework-plan.md; first built as docs/moves-plan-5.md §4.1): a clean great one's and a clean legend's
   own way round the other man, at 4명 and 5명 only (skill.mjs: wave). He turns side on to him, both the hips and the chest
   (the user's word of 2026-11-28: "아예 옆으로 돌아 어깨선을 맞춰 뒷걸음질로"), the lead shoulder pointing at him and the
   head turned to him as far as the neck goes, the hands let down by his thighs; and he walks backwards round him, his back
   going first the way he goes, so that walking backwards is going round. The feet keep to two lanes, the lead foot on the one
   nearer him and the rear foot on the one further out, and pass each other in turn without crossing (a man facing the way he
   goes can only spread his feet and draw them together; a man side on to it walks): one foot down every half beat (4명 0.23 s,
   5명 0.22 s, a legend's long and short), a little hop at each (both feet off the canvas together), and each foot put down
   on its toes, skimmed in over the last few centimetres a centimetre off the canvas (the slick back's slide, a foot in the
   air; no planted foot slides). His head still rises and falls over four half beats (the wave of its name). Round him at 1.8
   m/s (4명) or 2.2 (5명): two to four cells (45 degrees each) at a time, as many as his head asks (the control value
   `{ away: 'wave', side, cells }`, game/techniques.mjs), and then he stops on the foot on the side he went and turns square
   to him again. The other way round (side -1, round to the other man's lead hand) he turns side on the other way, mirrored:
   the right shoulder at him (a 4명 squares up first and then turns, two half beats; a 5명 swaps his feet over in the air, one).
   A punch coming at him while he is in it, he lies off it to the side away from the other man (the slick back): a body
   moving, not a judgment, and a punch that still reaches his head lands.

   What is whose. The bout (game/bout.mjs: f.wave) has him on the canvas: how fast he goes round (gathered and shed at
   WAVE.accel, a walk's), in the band he keeps to, how far round he has gone, and where he stops (so many cells, or as long
   as it is held and two cells at the least); the ropes ahead of him are the end of it. His body (the animator, every frame)
   has his feet and the rest of him: which foot is down and which in the air, where each comes down (a spot on the canvas:
   its lane, ahead by half a half beat's going), how high it goes, how he turns into it and back out of it.
     WAVE                        the bout's numbers: the band he keeps (near, far), the ropes, how fast he gathers speed
     waveOf(level)               a grade's wave (skill.mjs: wave), or null: that grade cannot, and gets the circle out instead
     wavePlan(wv, seed, k)       wave k of his head's: { n (half beats), depth (metres the head goes down), shoulder (a lead
                                 shoulder feinted in it) }, the same every time asked (a legend's dice: his seed and k)
     -- the bout's side --
     waveStart(side, cells, wv)  the bout's record of a wave begun now (f.wave)
     waveTravel(f, other, dt, coming)   how fast his wave is taking him over the canvas this step: [x, z] metres a second
     waveTurn(f, other, dt)      how fast the line to the other man is turning as he goes round him, radians a second
     waveBlocked(f, other, half, way)   the ropes in the way he is going (or would go)
     waveView(f)                 what the body is told of it each step (view.wave)
     -- the animator's side --
     createWave()                his wave as his body keeps it
     waveHold(w, s)              each frame, before his beat: whether his feet are the wave's (the beat chooses none to
                                 step while they are), and each step's start and end
     waveFoot(w, side, s)        where a foot of his is: { at (the ball, his own terms), lift, pitch }, or null
     waveBody(c, w, s)           the rest of him: side on, upright, the hands let down, the head's wave, the slick back
   His own facing (f.yaw, the bout's) stays on the other man all the way round: it is only his body that is turned (the
   animator's channels), so where he is in the other man's eight bearings, his head's reading and the aim of his jab are as
   they are for anyone. */
import { dice } from './stance.mjs';
import { GUARD } from './moves.mjs';
import { FOOT } from '../rig/body.mjs';
import * as M from '../rig/m3.mjs';

const G = 9.81;
const DEG = 180 / Math.PI;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = x => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));
const ease = u => ((u = clamp(u, 0, 1)), u * u * u * (10 + u * (6 * u - 15))); // leaves and lands at rest
const bump = x => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/* near, far: metres centre to centre he keeps to (in nearer, he goes out; further, in), and how fast he puts it right
   (inward: of the error a second, outward: metres a second at the most); rope: metres of canvas he must have ahead of him the
   way he is going, or the wave is over; accel: metres a second a second his going round gathers speed and sheds it by (a
   walk's: game/bout.mjs RULES.accel); start: seconds the hands take to go down, end: to come back up; least: cells he goes
   round however short the press (two); cell: degrees a cell; gone: metres a second under which he has stopped */
export const WAVE = { near: 1.55, far: 1.85, inward: 3, outward: 0.5, rope: 0.6, accel: 17, start: 0.12, end: 0.2, least: 2, cell: 45, gone: 0.002 };
/* (the two lanes his feet keep to, in his own terms: the ball of the foot on the near one this far ahead of him, toward the
   other man, and on the far one this far behind; and the way each foot's toes point, side on (degrees, - to his right)) */
export const LANES = { near: 0.09, far: -0.13, toes: { near: -72, far: -88 } };
/* (squaring up at the end: a foot more than this far from its place in his guard steps back to it (metres: the far foot, the
   near one), each in so much of a half beat) */
const CLOSE = { far: 0.08, near: 0.03, each: 0.8 };
// (metres a second a blow knocks him back at, past which his feet are his own again: animator.mjs view.shoved)
const SHOVED = 0.3;
// (half beats the head's wave takes going down; the rest of it, coming up)
const HEAD_DOWN = 2;
// (seconds the head's wave is let go of over as he stops, and the most of a g his hop's settling may ask)
const DIP_END = 0.38,
  HOP_END = 0.6;
// (seconds his hands wait, as he stops, before they come up: his chest has begun to turn back square under them)
const HANDS_LATE = 0.02;
// (seconds a hand that has thrown a jab out of it takes to be let down again)
const HAND_BACK = 0.3;

export const waveOf = level => (level && level.wave) || null;

/* Wave k of his head's (the knees going down and up over so many half beats, across his steps), as the grade makes it. A
   clean great one's are all the same; a legend's are his own dice (thrown from his seed and k, so the same bout goes the same
   way): four to six half beats long, as deep as they come, and a lead shoulder feinted in one now and then. */
export function wavePlan(wv, seed, k) {
  const lo = wv.loose;
  if (!lo) return { k, n: wv.head.halves, depth: wv.head.depth, shoulder: false };
  const r = dice(seed * 7349 + k * 92821 + 3),
    n = lo.halves[0] + Math.floor(r() * (lo.halves[1] - lo.halves[0] + 1)),
    depth = lo.depth[0] + (lo.depth[1] - lo.depth[0]) * r(),
    shoulder = r() < lo.shoulder;
  return { k, n, depth, shoulder };
}

// ---------------------------------------------------------------------------------------------------- the bout's side

// the line from him to the other man on the canvas, its length, and his left of it
const lineOf = (f, other) => {
  const dx = other.x - f.x,
    dz = other.z - f.z,
    d = Math.hypot(dx, dz) || 1;
  return { n: [dx / d, dz / d], left: [dz / d, -dx / d], d };
};
// (where he is round the other man: the angle of the line from him to the other man's place, radians; + is round to his own left)
const roundOf = (f, other) => Math.atan2(f.z - other.z, f.x - other.x);

/* A wave begun now: side (+1 round to his own left, his back going first: the way he turns side on; -1 the other way, turned
   side on mirrored), cells (how many to go round, or null: as long as it is held), wv (his grade's). */
export function waveStart(side, cells, wv, t) {
  return { id: t, side, cells: cells || null, mirror: side < 0, v: 0, held: true, blocked: false, seen: t, t: 0, turned: 0, at: null, stopped: null, wv };
}

/* How far round he is to go: so many cells; or, held, on and on; let go of, as far as he has gone (and two cells at the
   least). Radians. */
const target = s => (s.cells ? s.cells * WAVE.cell : s.held ? Infinity : Math.max(WAVE.least * WAVE.cell, (s.turned * DEG))) / DEG;

/* How fast his wave takes him over the canvas this step: round the other man at his grade's speed (and, turning side on the
   other way, only so fast while he turns: wv.mirror), gathered and shed at WAVE.accel, slowing in time to stop where it is to
   stop (a constant slowing: the speed the distance left allows); at once to a stop with the ropes in the way; and in or out
   of the band he keeps to. f.wave: the bout's record of it (waveStart); coming: a punch of the other man's on its way (he
   lies off it instead of putting the band right, his feet going on round). */
export function waveTravel(f, other, dt, coming) {
  const s = f.wave,
    wv = s.wv,
    { n, left, d } = lineOf(f, other),
    now = roundOf(f, other);
  // (how far round he has gone so far, his way)
  if (s.at !== null) s.turned += wrap(now - s.at) * s.side;
  s.at = now;
  const rest = (target(s) - s.turned) * d,
    top = wv.speed * (s.mirror && s.t < wv.mirror.time ? wv.mirror.speed : 1),
    want = s.blocked || s.stopped !== null ? 0 : s.side * Math.min(top, Math.sqrt(2 * WAVE.accel * Math.max(0, rest))),
    most = WAVE.accel * dt;
  s.v += clamp(want - s.v, -most, most);
  s.aim = Math.abs(want);
  if (s.stopped === null && want === 0 && Math.abs(s.v) < WAVE.gone) (s.stopped = s.t), (s.v = 0);
  // (in the band, nothing; out of it, back to its edge; and nothing once he has stopped: his feet are setting him square)
  /* (and round him on the circle, not off it along the tangent: a step's way along the tangent takes him out by (v dt)^2 / 2d,
     3 cm in two seconds, which is put back toward him as he goes) */
  const to = clamp(d, WAVE.near + 0.02, WAVE.far - 0.02),
    radial = (coming || s.stopped !== null ? 0 : clamp((to - d) * WAVE.inward, -WAVE.outward, WAVE.outward)) - (s.v * s.v * dt) / (2 * d);
  return [left[0] * s.v - n[0] * radial, left[1] * s.v - n[1] * radial];
}

/* How fast the line to the other man turns as he goes round him (his own going, the other man standing): the facing is
   carried round with it, and only what is left is put right by turning to him. */
export function waveTurn(f, other, dt) {
  const rx = other.x - f.x,
    rz = other.z - f.z,
    vx = (f.x - f.px) / dt,
    vz = (f.z - f.pz) / dt;
  return (rz * -vx - rx * -vz) / (rx * rx + rz * rz || 1);
}

/* The ropes in the way: so far ahead of him the way he is going round (or would go: way, +1 to his left), off the canvas he
   can stand on. */
export function waveBlocked(f, other, half, way) {
  if (!way && (!f.wave || Math.abs(f.wave.v) < 0.05)) return false;
  const { left } = lineOf(f, other),
    s = way || Math.sign(f.wave.v),
    x = f.x + left[0] * s * WAVE.rope,
    z = f.z + left[1] * s * WAVE.rope;
  return Math.abs(x) > half || Math.abs(z) > half;
}

// what his body is told of it, each step (view.wave): his grade's, which way, how long it has gone, and whether he has stopped
export const waveView = (f, other) => ({ id: f.wave.id, d: other ? Math.hypot(other.x - f.x, other.z - f.z) : null, aim: f.wave.aim ?? null, side: f.wave.side, mirror: f.wave.mirror, held: f.wave.held, blocked: f.wave.blocked, level: f.wave.wv, t: f.wave.t, cells: f.wave.cells, stopped: f.wave.stopped === null ? null : f.wave.t - f.wave.stopped });


// --------------------------------------------------------------------------------------------------- the animator's side

// (where each foot's ball is in his guard, his own terms)
const ballOf = side => {
  const g = GUARD.feet[side],
    b = M.app(M.ry(g.yaw), FOOT.ball);
  return [g.at[0] + b[0], 0, g.at[2] + b[2]];
};
const BALL = { L: ballOf('L'), R: ballOf('R') };

export function createWave() {
  return { on: false, id: null, t: 0, lv: null, side: 1, mirror: false, seed: 0, near: 'L', far: 'R', steps: [], next: 0, air: { L: null, R: null }, last: null, ending: null, done: false, open: 0, w: 0, k: 0, phi: 0, plan: null, heading: null, slick: 0, clear: 0, hand: { L: 1, R: 1 }, hopY: undefined, hopV: undefined, aim: null, d: null };
}

/* The steps, in his body's terms: each { side, lane ('near' | 'far'), lift, land (seconds into the wave: when it leaves the
   canvas and when it comes down) }. A foot comes down every half beat (a legend's long and short in turn: wv.swing); each
   leaves the canvas `air` seconds before the other comes down (both off it then: the hop), and no sooner than `stand` of a
   half beat after it came down itself. Setting off: the foot on the side he goes first, onto the near lane, short (half a half
   beat), and the other off the canvas only as it comes down, onto the far lane. Turning side on the other way (mirrored), the
   lead foot goes back onto the far lane and the rear foot round onto the near one: a 4명's one after the other (squared up
   first, then turned: wv.mirror.time for both), a 5명's together, in the air. */
function plan(w, k) {
  const lv = w.lv,
    T = lv.half,
    len = j => T * (lv.swing === 1 ? 1 : j % 2 === 0 ? (2 * lv.swing) / (1 + lv.swing) : 2 / (1 + lv.swing)),
    steps = w.steps;
  while (steps.length <= k) {
    const j = steps.length,
      prev = steps[j - 1],
      before = steps[j - 2],
      mt = lv.mirror.time;
    let s = null;
    if (j < 2) {
      if (!w.mirror) s = j === 0 ? { side: w.near, lane: 'near', lift: 0, land: T / 2 } : { side: w.far, lane: 'far', lift: prev.land, land: prev.land + len(j) };
      else if (lv.mirror.air) s = j === 0 ? { side: w.far, lane: 'far', lift: lv.mirror.lift, land: mt - 1 / 60, swap: true } : { side: w.near, lane: 'near', lift: lv.mirror.lift * 0.5, land: mt, swap: true };
      else s = j === 0 ? { side: w.far, lane: 'far', lift: 0, land: mt / 2, swap: true } : { side: w.near, lane: 'near', lift: prev.land, land: mt, swap: true };
    } else {
      const land = prev.land + len(j);
      s = { side: before.side, lane: before.lane, lift: Math.max(before.land + lv.stand * T, land - len(j) - lv.air), land };
    }
    steps.push(s);
  }
  return steps[k];
}

/* s: { view (the bout's view.wave, or null), planted ({ L, R }: the balls of his feet, where they are put, his own terms),
   swing (his beat's step), drawn ({ L, R }: where each ball was drawn last frame), drift (a spot on the canvas, carried back as
   the canvas goes by under him this frame), seed, stun (a blow has stopped him), shoved (metres a second a blow is knocking him
   back at), dt }. -> true while his feet are the wave's (his beat chooses none to step) */
export function waveHold(w, s) {
  const v = s.view;
  if (v && (!w.on || w.id !== v.id)) {
    // (a foot in the air as it starts is put down where it is: he does not finish a step of his beat, or of a wave before)
    if (s.swing.side && s.drawn[s.swing.side]) s.planted[s.swing.side] = s.drawn[s.swing.side].slice();
    for (const side of ['L', 'R']) if (w.air[side] && s.drawn[side]) s.planted[side] = s.drawn[side].slice();
    s.swing.side = s.swing.from = s.swing.to = null;
    const near = v.side > 0 ? 'L' : 'R';
    Object.assign(w, createWave(), { on: true, id: v.id, lv: v.level, side: v.side, mirror: !!v.mirror, seed: s.seed || 0, near, far: near === 'L' ? 'R' : 'L' });
  }
  if (!w.on) return false;
  if (w.done && !v) return void Object.assign(w, createWave()), false;
  // (his clock is the bout's: how long the wave has gone; once the bout has let go of it, his own; and how far he is from him)
  w.t = v ? v.t : w.t + s.dt;
  if (v && v.d) w.d = v.d;
  if (v) w.aim = v.aim;
  // (it ends as he stops, or at once, the bout having let go of it: a power punch out of it)
  if (w.ending === null && (!v || v.stopped !== null)) w.ending = { at: v ? v.t - v.stopped : w.t, cut: !v, closed: false, gave: false };
  /* (and a blow that stops him or knocks him back takes his feet from it at once, where they are: his beat skids them under
     him as he goes (animator.mjs); held by the wave where it had put them, a man hit in it was knocked 11 to 30 cm off his
     feet and left there for a third of a second, in matches) */
  if ((s.stun || (s.shoved || 0) > SHOVED) && !(w.ending && w.ending.gave)) {
    for (const side of ['L', 'R']) if (w.air[side] && s.drawn[side]) (s.planted[side] = s.drawn[side].slice()), (w.air[side] = null);
    w.ending = Object.assign(w.ending || { at: w.t }, { cut: true, closed: true, gave: true, queue: [] });
  }
  // (where each foot that has left the canvas left it from: a spot on the canvas, carried back as it goes by)
  for (const side of ['L', 'R']) {
    const a = w.air[side];
    if (!a) continue;
    for (const q of a.to ? [a.from, a.to] : [a.from]) {
      const d = s.drift(q);
      q[0] += d[0];
      q[2] += d[1];
    }
  }
  // (the steps that start now; none after he has stopped)
  while (!w.ending) {
    const st = plan(w, w.next);
    if (w.t + 1e-9 < st.lift) break;
    w.next++;
    if (w.air[st.side]) continue;
    w.air[st.side] = { from: s.planted[st.side].slice(), t0: st.lift, t1: st.land, lane: st.lane, h: st.swap ? w.lv.hop + 0.01 : w.next === 1 ? w.lv.lift * 0.6 : w.lv.lift };
  }
  /* (stopped, with his feet down: back into his guard, a foot at a time, the near one last (and turned the other way, the far
     one first, round past the other to the front again; a 5명 both together in the air); each only if it is out of its place.
     And so too a wave cut short, by a punch of his or one that stopped him: left on its lanes for his beat to put right, his
     feet were under him side on while he squared up over them, his centre of mass 15 to 30 cm outside them for a third of a
     second and more, several times a round in matches) */
  const flying = !!(w.air.L || w.air.R);
  if (w.ending && !w.ending.closed && !flying) {
    w.ending.closed = true;
    const off = side => Math.hypot(s.planted[side][0] - BALL[side][0], s.planted[side][2] - BALL[side][2]),
      T = w.lv.half,
      go = [];
    if (off(w.far) > CLOSE.far) go.push(w.far);
    if (off(w.near) > CLOSE.near || (go.length && w.last !== w.near)) go.push(w.near);
    const together = w.mirror && w.lv.mirror.air && go.length === 2;
    w.ending.queue = go.map((side, i) => ({ side, t0: w.t + (together ? i * 0.03 : i * CLOSE.each * T), t1: w.t + (together ? CLOSE.each * T : (i + 1) * CLOSE.each * T) }));
  }
  if (w.ending && w.ending.queue)
    while (w.ending.queue.length && w.t + 1e-9 >= w.ending.queue[0].t0) {
      const q = w.ending.queue.shift();
      w.air[q.side] = { from: s.planted[q.side].slice(), t0: q.t0, t1: q.t1, lane: 'guard', h: w.lv.lift * 0.5 };
    }
  if (w.ending && w.ending.closed && !(w.air.L || w.air.R) && !(w.ending.queue && w.ending.queue.length)) w.ending.gave = true;
  // (and once he is square again, it is over)
  if (w.ending && w.ending.gave && w.t - w.ending.at >= Math.max(WAVE.end, w.lv.half, DIP_END)) w.done = true;
  return !(w.ending && w.ending.gave);
}

/* Where a foot of his comes down: its lane (his own terms, now), ahead of where he is the way he is going, by how far that
   takes him in the time it has left in the air and half the time it will be down (the plan's half a half beat, a walk's: but
   his feet are down only a half beat less `air` seconds, between hops; put down half a half beat ahead, the foot was down from 21 cm
   ahead of him to 4 behind, braking him all the way, his centre of mass 16 to 24 cm outside it): centred under him as he goes
   over it. The last steps, squaring up, to their places in his guard. */
function landingOf(w, a, s) {
  if (a.lane === 'guard') return BALL[a.side || w.near].slice();
  const z = a.lane === 'near' ? LANES.near : LANES.far,
    k = Math.max(0, a.t1 - w.t) + (w.lv.half - w.lv.air) / 2,
    // (and how fast he will be going on the way: gathering or shedding speed at WAVE.accel toward what the bout is taking him to)
    sp = Math.hypot(s.move[0], s.move[1]),
    by = sp > 0.05 && w.aim !== null && w.aim !== undefined ? ahead(sp, w.aim, k) / (sp * k || 1) : 1,
    mv = [s.move[0] * by, s.move[1] * by],
    r = w.d || 1.6,
    // (round him so far by then, and his facing carried round with it: where he will be, and which way the lanes will lie)
    th = (mv[0] * k) / r,
    c = [r * Math.sin(th) - Math.sin(th) * mv[1] * k, r * (1 - Math.cos(th)) + Math.cos(th) * mv[1] * k];
  return [c[0] - Math.sin(th) * z, 0, c[1] + Math.cos(th) * z];
}

/* s: { planted, ball ({ L, R }: where each is in his guard), move ([left, ahead] metres a second he is going, his own terms)
   } -> { at, lift, pitch } for a foot while the wave holds his feet: one in the air on its way from where it left the canvas to
   where it comes down (up off the ball as the other comes down, up to `lift` as it goes by the other foot, and skimmed in over
   the last `skim` metres a centimetre off the canvas, onto the toes); one down, on its toes. */
export function waveFoot(w, side, s) {
  if (!w.on) return null;
  const a = w.air[side],
    heel = w.lv.heel * w.open;
  if (!a) return { at: s.planted[side], lift: 0, pitch: heel };
  a.side = side;
  /* (where it comes down: as it is foreseen now, while it is early in the air; and, coming down, the spot on the canvas that
     was foreseen, kept there as the canvas goes by: foreseen to the last, it went on along the canvas with his turning, 1.4 cm
     in the frame it came down) */
  const u = clamp((w.t - a.t0) / Math.max(1e-3, a.t1 - a.t0), 0, 1),
    p = landingOf(w, a, s),
    keep = 1 - smooth(u / 0.7);
  if (!a.to) a.to = p.slice();
  else for (const i of [0, 2]) a.to[i] += (p[i] - a.to[i]) * keep;
  const to = a.to,
    e = ease(u),
    from = a.from,
    at = [from[0] + (to[0] - from[0]) * e, 0, from[2] + (to[2] - from[2]) * e];
  if (u >= 1 - 1e-9) {
    // (down: planted where it came down)
    s.planted[side] = at.slice();
    w.air[side] = null;
    w.last = side;
    return { at, lift: 0, pitch: heel };
  }
  const lv = w.lv,
    len = Math.hypot(to[0] - from[0], to[2] - from[2]),
    sk = lv.skim,
    us = len > sk[0] * 1.5 ? skimAt(1 - sk[0] / len) : 0.85,
    // (up off the ball fast, the hop; to its height going by; down to the skim; and in along it)
    lift = u < 0.5 ? a.h * smooth(u / 0.5) + lv.hop * (1 - smooth(u / 0.5)) * smooth(u / 0.12) : u < us ? sk[1] + (a.h - sk[1]) * (1 - smooth((u - 0.5) / Math.max(1e-3, us - 0.5))) : sk[1] * (1 - ((u - us) / Math.max(1e-3, 1 - us)) ** 4),
    pitch = lv.heel + lv.kick * Math.sin(Math.PI * clamp(u / us, 0, 1));
  return { at, lift: Math.max(0, lift), pitch: pitch * Math.max(w.open, 0.5) };
}
// (metres gone in k seconds from v0, gathering or shedding speed at WAVE.accel toward vt)
function ahead(v0, vt, k) {
  const t1 = Math.min(k, Math.abs(vt - v0) / WAVE.accel),
    a = Math.sign(vt - v0) * WAVE.accel;
  return v0 * t1 + (a * t1 * t1) / 2 + vt * (k - t1);
}
// (the share of the time at which ease() has gone `x` of the way)
function skimAt(x) {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (ease(m) < x) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/* His height over his steps (metres from where he stands): off the canvas exactly as anything is, at 1 g, while both feet are
   off it; taken on the toes and pushed back up evenly while one is down (from the speed he lands at to the speed he leaves
   at: a parabola, the push as even as the landing); and, out of the last, back to rest. The flights: from the moment the
   second foot is off the canvas to the moment the first is down again, of the steps he has taken (and the next, going on). */
function hopHeight(w) {
  const t = w.t,
    T = w.lv.half,
    last = w.ending ? w.next - 1 : w.next;
  let b = 0,
    vin = 0;
  for (let k = 1; k <= last + 1; k++) {
    const st = plan(w, k),
      pr = plan(w, k - 1),
      fa = Math.max(st.lift, pr.lift),
      fb = Math.min(st.land, pr.land),
      taken = k <= last;
    if (!taken || fb <= fa) {
      if (!taken) break;
      continue;
    }
    if (t < fa) {
      // (on his toes, between the last flight and this)
      const S = fa - b,
        vout = (G * (fb - fa)) / 2,
        u = clamp((t - b) / S, 0, 1);
      return S * (-vin * (u * u * u - 2 * u * u + u) + vout * (u * u * u - u * u));
    }
    if (t <= fb) return ((G * (fb - fa)) / 2) * (t - fa) - 0.5 * G * (t - fa) ** 2;
    (b = fb), (vin = (G * (fb - fa)) / 2);
  }
  // (after the last: down onto his toes and back to rest)
  const S = Math.max(0.6 * T, (2 * vin) / (0.7 * G)),
    u = clamp((t - b) / S, 0, 1);
  return S * -vin * (u * u * u - 2 * u * u + u);
}

/* (the hop as it is let go of: from the height and speed he had as it ended (the steps he would have gone on with no longer
   there to hop from: going straight from the one to the other, his hips jumped 5 g in a frame), back to rest over as long as
   takes no more than HOP_END of a g either way) */
function hopOut(w, dt) {
  let y = hopHeight(w);
  if (w.ending) {
    if (!w.ending.hop) {
      /* (a wave's own height and speed: the last wave's left in his state, a second one begun as the first was let go of took
         its hips 10 cm down as a speed of 6 m/s up, and threw him 58 cm into the air in a match) */
      const y0 = clamp(w.hopY ?? y, -0.05, 0.05),
        v0 = clamp(w.hopV ?? 0, -1, 1),
        most = HOP_END * G,
        fits = S => Math.max(Math.abs(-6 * y0 - 4 * S * v0), Math.abs(6 * y0 + 2 * S * v0)) / (S * S) <= most;
      w.ending.hop = { t: w.t, y0, v0, S: [0.6 * w.lv.half, 0.2, 0.25, 0.3, 0.4, 0.5, 0.7].find(fits) || 0.7 };
    }
    const h = w.ending.hop,
      u = clamp((w.t - h.t) / h.S, 0, 1);
    y = h.y0 * (2 * u * u * u - 3 * u * u + 1) + h.S * h.v0 * (u * u * u - 2 * u * u + u);
  }
  if (dt > 0) w.hopV = w.hopY === undefined ? 0 : (y - w.hopY) / dt;
  w.hopY = y;
  return y;
}

/* The body (c: the channels; s: { view (the animator's view; its wave.eta: how soon a punch thrown at him will be there, and
   wave.clear: how clear of its way his head is), punching (the hand of a jab out of it, or null), move, rest (his chest in
   his guard: { p, R }, his own terms), dt }). wv (skill.mjs:
   wave): turn ({ hips, chest: degrees side on, from the line to the other man; waist: degrees it turns against the legs; open:
   degrees the hips follow the way he is really going }), upright, chin (degrees), hands ({ near, far }: [out, up, ahead]
   where each wrist hangs, as his chest sees it, up as he stands; the near hand is the one on the near lane's side), sway (metres they swing
   with the steps), lag (seconds a legend's waist and hands are behind his feet), head ({ halves, depth, top }), slick { eta,
   side, back, knee, go, home, just }, shoulder (degrees of a lead shoulder feint). -> how far the hands are let down, 0..1 */
export function waveBody(c, w, s) {
  const wv = w.lv;
  if (!w.on || !wv) return 0;
  const sign = w.mirror ? -1 : 1,
    T = wv.half,
    // (turned side on as he sets off, over a half beat and a half (mirrored: as his feet swap over), and back square over a
    // half beat once he has stopped)
    into = w.mirror ? smooth((w.t - wv.mirror.time * 0.2) / (wv.mirror.time * 0.8)) : smooth(w.t / (1.5 * T)),
    back = w.ending ? smooth((w.t - w.ending.at) / T) : 0,
    open = into * (1 - back),
    handsAll = smooth(w.t / WAVE.start) * (w.ending ? 1 - smooth((w.t - w.ending.at - HANDS_LATE) / WAVE.end) : 1);
  w.open = open;
  w.w = handsAll;
  // (the hips' back to the way he is really going: side on to the line round him, less as he goes out of the band, more in)
  const mv = s.move || [0, 0],
    sp = Math.hypot(mv[0], mv[1]),
    out = sp > 0.3 && !w.ending ? clamp(Math.atan2(-mv[1], Math.abs(mv[0])) * DEG, -wv.turn.open, wv.turn.open) : 0;
  w.heading = w.heading === null ? out : w.heading + (out - w.heading) * (1 - Math.exp(-(s.dt || 0) * 8));
  // ---- side on: the hips and the chest turned to his right (mirrored, to his left), the chest a touch further
  const hips = sign * (wv.turn.hips + w.heading),
    chest = sign * (wv.turn.chest + w.heading);
  c.yaw += (hips - GUARD.yaw) * open;
  c.twist += (chest - hips - GUARD.twist) * open;
  /* (the waist against the legs, a walk's turn: the hips one way as one foot goes by and the other way as the other does,
     and the chest against them, as much each, `waist` degrees between them; a legend's late. All of it in the chest, the
     face went 16 degrees off him: his neck turned as far as it goes already) */
  const ph = stepPhase(w, wv.lag),
    across = Math.sin(Math.PI * ph.u) * (ph.side === w.near ? 1 : -1) * open;
  c.yaw += (sign * wv.turn.waist * across) / 2;
  c.waist -= sign * wv.turn.waist * across;
  // ---- upright, the chin up a touch over the lead shoulder
  c.lean -= wv.upright * open;
  c.hp -= wv.chin * open;
  // ---- the head's wave: down on both knees over so many half beats and back up, across his steps
  /* (down over the first two half beats of it and up over the rest: a legend's long one comes up slowly, so that from one
     bottom to the next is as long as the wave, not the mean of two) */
  const hd = headWave(w),
    down = HEAD_DOWN / hd.plan.n,
    Y = hd.phi < down ? (1 - Math.cos((Math.PI * hd.phi) / down)) / 2 : (1 + Math.cos((Math.PI * (hd.phi - down)) / (1 - down))) / 2;
  w.k = hd.k;
  w.phi = hd.phi;
  w.plan = hd.plan;
  /* (and, as he stops, the wave let go of over DIP_END: brought up from the bottom of one in the half beat he squares up in, his
     centre of mass went down 1.4 g as it came to rest) */
  c.hy -= (hd.plan.depth * Y - wv.head.top) * into * (w.ending ? 1 - smooth((w.t - w.ending.at) / DIP_END) : 1);
  // ---- and his height over his steps: the hop (as he stops, from where he is and as fast as he is going, back to rest)
  c.hy += hopOut(w, s.dt || 0);
  // ---- the hands let down by his thighs, swinging a little with the steps, each with the other leg
  /* (hung from his shoulders: carried with his chest wherever it goes (the chest lock, lc and rc), each where wv.hands has it
     as his chest sees it; so that as he turns side on and back square they are turned with him, and the far hand comes up
     from beside his hip at the side of him, not from behind him through his trunk: sent so from his own front, it went into
     his trunk as he squared up, and the solver held it there and let it go 35 cm in two frames) */
  /* (and a hand that has thrown a jab out of it is let down again over HAND_BACK, from where the jab left it: sent at once,
     the arm came down through a straight elbow and the solver turned it round 130 degrees in a frame, in matches) */
  const rest = s.rest;
  for (const [side, k] of [['L', 'l'], ['R', 'r']]) {
    if (s.punching === side) w.hand[side] = 0;
    else w.hand[side] = Math.min(1, w.hand[side] + (s.dt || 0) / HAND_BACK);
    if (s.punching === side || !rest) continue;
    const near = side === w.near,
      hands = handsAll * smooth(w.hand[side]),
      h = near ? wv.hands.near : wv.hands.far,
      g = GUARD.hands[side],
      o = M.add(rest.p, M.app(rest.R, [(near ? sign : -sign) * h[0], h[1] - rest.p[1], h[2] + wv.sway * across * (near ? -1 : 1)]));
    c[k + 'x'] += (o[0] - g[0]) * hands;
    c[k + 'y'] += (o[1] - g[1]) * hands;
    c[k + 'z'] += (o[2] - g[2]) * hands;
    c[k + 'c'] += (1 - c[k + 'c']) * hands;
    c[k + 'e'] -= 0.2 * hands;
  }
  // ---- the slick back: a punch thrown at him that will be there soon (the bout's view.wave.eta: game/bout.mjs): off it to
  // the side away from him, the hips back over the far foot, onto its knee; only as far as it takes
  const eta = s.view.wave ? s.view.wave.eta : null,
    path = eta !== null && eta !== undefined && eta <= wv.slick.eta;
  if (path) w.clear = wv.slick.home;
  else w.clear = Math.max(0, w.clear - s.dt);
  const want = (path || w.clear > wv.slick.home - 0.05) && !w.ending ? 1 : 0,
    clear = s.view.wave ? s.view.wave.clear : null,
    enough = clear !== null && clear !== undefined && clear >= wv.slick.just;
  w.slick = want > w.slick ? (enough ? w.slick : Math.min(1, w.slick + s.dt / wv.slick.go)) : Math.max(0, w.slick - s.dt / wv.slick.home);
  const sl = smooth(w.slick) * open;
  c.side -= sign * wv.slick.side * sl;
  c.hz -= wv.slick.back * sl;
  c[w.far === 'L' ? 'lkf' : 'rkf'] += wv.slick.knee * sl;
  c.hp += 4 * sl;
  // (a legend's lead shoulder feinted at him in the middle of a wave, now and then)
  /* (side on, the lead shoulder is shown him by leaning it at him, `shoulder` degrees: turned at the waist as a man facing him
     turns it, it went across him instead and his face 9 degrees further off him) */
  if (hd.plan.shoulder && wv.shoulder) {
    const k = bump((hd.phi - 0.3) / 0.4) * open * (1 - sl);
    c.side += sign * wv.shoulder * k;
  }
  // ---- the feet turned side on, on their balls (or in the air): toes to his right (mirrored, his left), and back square
  const toes = { [w.near]: sign * LANES.toes.near, [w.far]: sign * LANES.toes.far };
  c.lfw += (toes.L - GUARD.feet.L.yaw) * open;
  c.rfw += (toes.R - GUARD.feet.R.yaw) * open;
  return handsAll;
}

// (the step his body is in: the foot on its way down next, and how far from the last coming down to that one; a legend's lag)
function stepPhase(w, lag) {
  const t = w.t - (lag || 0);
  let was = 0;
  for (let k = 0; k < 600; k++) {
    const st = plan(w, k);
    if (t < st.land) return { side: st.side, u: clamp((t - was) / Math.max(1e-3, st.land - was), 0, 1) };
    was = st.land;
  }
  return { side: w.near, u: 0 };
}

// (the head's wave now: which, and how far through it, by the half beats of his steps since the first came down)
function headWave(w) {
  const T = w.lv.half;
  let t = (w.t - T / 2) / T,
    k = 0;
  if (t < 0) return { k: 0, phi: 0, plan: wavePlan(w.lv, w.seed, 0) };
  for (;;) {
    const p = wavePlan(w.lv, w.seed, k);
    if (t < p.n || k > 400) return { k, phi: t / p.n, plan: p };
    t -= p.n;
    k++;
  }
}
