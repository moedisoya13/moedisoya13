/* The leaping hook (도약 훅, docs/leaping-hook.md): down onto both knees, then out of them forward, the rear leg driving first
   and the lead leg last, and the lead hand's hook let go of by that last push: it lands just after the lead foot has left the
   canvas, on a body going forward with nothing under it to hold it back (phys/chain.mjs carry), and the feet come down again
   under him in his own stance, the lead foot first. At every grade the rear foot kicks off the canvas in the drive, off the
   ball of it, and is up in the air going in (the user's answer, 2026-11-28: "뛰어들어갈 때 뒷발이 지면에서 떨어져야"); how
   high, how long and how long the two feet are off it together is the grade's (skill.mjs leap): a clean great one's and a
   clean legend's are off it together for six frames, the rear foot first and 3 to 3.5 cm up; a dirty one's drives in low,
   the rear foot first but 2 cm up and the two off together only as long as the lead foot's short flight; a pro's (who
   steps rather than leaps) puts the lead foot out first and the rear foot kicks off as it is coming down, the least of all:
   1.6 cm, and the two off together for a frame or two.

   What is whose. The bout (game/bout.mjs: f.leap) has it on the canvas: when he starts down (his grade's moment), where his
   centre goes and how fast (gathered evenly to `speed` by the time the lead foot leaves, kept as it is in the air, and shed
   once the lead foot is down (a dirty man's at `keep`, a moment later); set for where the other man is as the chain fires, and fixed then), when each foot leaves and
   where it comes down (a spot on the canvas: where his guard puts it at the end); it tells the body, every step, in his own
   terms as he is this step (view.leap). This module is the body's side:
     leapOf(level)              a grade's leap (skill.mjs: leap), or null: that grade has none
     profile(lv)                his height through it, worked out once a grade: the times and amounts of each part (below)
     heightAt(p, t)             metres his hips are down (negative) or up from his guard, t seconds after he starts down
     travelled(lv, t)           how far his centre has gone by then, for each metre a second it is going as the lead foot
                                leaves (and the whole of it: travelled(lv, Infinity)); speed(lv, t): how fast, the same
     createLeap()               the body's own state of it
     leapHold(st, s)            each frame, before his beat: whether his feet are the leap's (and the beat chooses none to
                                step), its start and its end; a foot in the air as it starts is put down where it is; as it
                                ends, the feet are let go of where they are, or, if they are out of place (a blow in the
                                middle of it), brought back under him over SETTLE.time, as the Tyson shift's are (shift.mjs)
     leapFoot(st, side, s)      where a foot of his is while it is off the canvas: { at (the ball, his own terms), lift,
                                pitch }, or null (planted, his own)
     leapBody(c, st, s)         the crouch, the drive and his height through it; the punch is its own

   His height (heightAt). Nothing pulls him down but gravity (anim/animator.mjs FALL: 1.3 g down, 3 g up, as he is drawn; the
   audit's 1.5 and 4, src/audit.mjs, are not widened): down into the crouch at DOWN.a for as long as it takes and stopped at
   the bottom, in `down` seconds (so no deeper than 4.14 t^2 can be asked of it); driven up and on out of it from `push`, at
   PUSH.a at the most, to his speed up as the lead foot leaves (a velocity that brings him back to that height as it comes
   down: the time in the air at 1 g); in the air exactly 1 g; landed, taken on the knees at LAND.a and then back up into his
   guard by `back` seconds after the lead foot came down. A pro, who steps (his lead foot out first and the rear one driving him
   until it kicks off, a moment before the lead one is down), comes up out of it as the lead foot steps and stands. */
import { MOVES } from './moves.mjs';

const G = 9.81;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = x => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));
const ease = u => ((u = clamp(u, 0, 1)), u * u * u * (10 + u * (6 * u - 15))); // leaves and lands at rest

export const leapOf = level => (level && level.leap) || null;
// (down into the crouch: falling at `a` at the most, and stopped at the bottom; driven up out of it at `a` at the most;
// taken on the knees as he lands at `a`; and the centre's speed on the canvas shed at `stop` once the lead foot is down)
export const DOWN = { a: 1.2 * G, share: 0.75 };
export const PUSH = { a: 2.5 * G };
export const LAND = { a: 0.7 * G };
export const STOP = { a: 2.6 * G };
// (seconds to bring feet that are out of place back under him once it is over: a blow in the middle of it)
export const SETTLE = { time: 0.3, far: 0.05, lift: 0.04 };

/* does he leap off his lead foot (the rear foot off first, the lead foot the last to leave)? A pro does not: he steps, the lead
   foot out first and the rear one driving him until it kicks off as the lead foot comes down. */
export const flies = lv => lv.rearOff <= lv.off;

const profiles = new WeakMap();
export function profile(lv) {
  if (profiles.has(lv)) return profiles.get(lv);
  // down: falling at a1 for t1, stopped at a2 over the rest of `down`
  const D = lv.down,
    d = lv.dip;
  let a1 = DOWN.a,
    t1 = (2 * d) / (a1 * D);
  if (t1 > DOWN.share * D) (t1 = DOWN.share * D), (a1 = (2 * d) / (t1 * D));
  const a2 = (a1 * t1) / (D - t1);
  /* up and out of it, from `push` to the lead foot leaving, to the speed up that the time in the air brings back to that height:
     velocity t/P of it, and as much again as a half sine on top, PUSH.a at the most at the start. A pro's, who steps: up out of
     it until his lead foot is down, the moment his rear foot is off before that (a frame or two) taken as the top of his rise,
     not as a flight (made a flight, his hips came up 3 cm instead of 5 and his hook landed 2.7 cm lower, 1.046 of his hook's
     impulse for 1.079) */
  const fly = flies(lv),
    end = fly ? lv.off : lv.land,
    P = Math.max(0.02, end - lv.push),
    air = fly ? lv.land - lv.off : 0,
    vOff = (G * air) / 2,
    A = Math.max(0, ((PUSH.a - vOff / P) * P) / Math.PI),
    rise = (vOff * P) / 2 + (2 * A * P) / Math.PI,
    // landed: from coming down at vOff, taken on the knees at LAND.a, and then back up into his guard by `back`
    ta = vOff / LAND.a,
    sag = (vOff * vOff) / (2 * LAND.a),
    low = -d + rise - sag,
    Tb = Math.max(0.12, lv.back - ta);
  const p = { D, d, a1, t1, a2, push: lv.push, end, P, A, vOff, rise, air, ta, sag, low, Tb, land: lv.land };
  profiles.set(lv, p);
  return p;
}
export function heightAt(p, t) {
  if (t <= 0) return 0;
  if (t <= p.t1) return -0.5 * p.a1 * t * t;
  if (t <= p.D) {
    const v1 = p.a1 * p.t1,
      u = t - p.t1;
    return -0.5 * p.a1 * p.t1 * p.t1 - v1 * u + 0.5 * p.a2 * u * u;
  }
  if (t <= p.push) return -p.d;
  if (t <= p.end) {
    const u = t - p.push;
    return -p.d + (p.vOff * u * u) / (2 * p.P) + ((p.A * p.P) / Math.PI) * (1 - Math.cos((Math.PI * u) / p.P));
  }
  const top = -p.d + p.rise;
  if (t <= p.land) {
    const u = t - p.end;
    return top + p.vOff * u - 0.5 * G * u * u;
  }
  const u = t - p.land;
  if (u <= p.ta) return top - p.vOff * u + 0.5 * LAND.a * u * u;
  const w = (u - p.ta) / p.Tb;
  return w >= 1 ? 0 : (p.low * (1 + Math.cos(Math.PI * w))) / 2;
}

/* His centre on the canvas, for each metre a second it is going as the lead foot leaves: gathered evenly from the start,
   kept in the air, and shed once the lead foot is down at STOP.a (the speed of `speed`, at his grade's). -> metres */
export const stopTime = lv => lv.speed / STOP.a;
// (until `keep`: as the lead foot comes down, or, a dirty man's, a little after, the rear foot dragged on behind him)
const keepOf = lv => lv.keep ?? lv.land;
export function speedAt(lv, t) {
  if (t <= 0) return 0;
  if (t <= lv.off) return t / lv.off;
  if (t <= keepOf(lv)) return 1;
  return Math.max(0, 1 - (t - keepOf(lv)) / stopTime(lv));
}
export function travelled(lv, t) {
  if (t <= 0) return 0;
  const T = stopTime(lv),
    K = keepOf(lv);
  if (t <= lv.off) return (t * t) / (2 * lv.off);
  if (t <= K) return lv.off / 2 + (t - lv.off);
  const u = Math.min(t - K, T);
  return lv.off / 2 + (K - lv.off) + u - (u * u) / (2 * T);
}

export const createLeap = () => ({ on: false, id: null, settle: null, from: { L: null, R: null }, down: { L: false, R: false } });

/* s: { view (the bout's view.leap, or null), planted ({ L, R }: the balls of his feet, where they are put, his own terms),
   swing (his beat's step), drawn ({ L, R }: where each ball was drawn last frame), ball ({ L, R }: where each is in his
   guard), drift (a spot on the canvas, carried back as the canvas goes by under him this frame), dt } -> true while his feet
   are the leap's */
export function leapHold(st, s) {
  const v = s.view;
  if (v && (!st.on || st.id !== v.id)) {
    // (a foot in the air as it starts is put down where it is: he does not finish a step of his beat)
    if (s.swing.side && s.drawn[s.swing.side]) s.planted[s.swing.side] = s.drawn[s.swing.side].slice();
    s.swing.side = s.swing.from = s.swing.to = null;
    Object.assign(st, { on: true, id: v.id, settle: null, from: { L: null, R: null }, down: { L: false, R: false } });
  } else if (!v && st.on) {
    st.on = false;
    // (let go of where they are; or, out of place, brought back under him)
    const far = side => Math.hypot(s.drawn[side][0] - s.ball[side][0], s.drawn[side][2] - s.ball[side][2]);
    for (const side of ['L', 'R']) if (s.drawn[side]) s.planted[side] = s.drawn[side].slice();
    if (s.drawn.L && s.drawn.R && Math.max(far('L'), far('R')) > SETTLE.far) st.settle = { t: 0, from: { L: s.drawn.L.slice(), R: s.drawn.R.slice() } };
  }
  // (where each foot that has left the canvas left it from: a spot on the canvas, carried back as it goes by)
  for (const side of ['L', 'R'])
    if (st.from[side]) {
      const d = s.drift(st.from[side]);
      st.from[side][0] += d[0];
      st.from[side][2] += d[1];
    }
  if (st.settle) {
    st.settle.t += s.dt;
    for (const side of ['L', 'R']) {
      const d = s.drift(st.settle.from[side]);
      st.settle.from[side][0] += d[0];
      st.settle.from[side][2] += d[1];
    }
    if (st.settle.t >= SETTLE.time) {
      for (const side of ['L', 'R']) s.planted[side] = s.ball[side].slice();
      st.settle = null;
    }
  }
  return st.on || !!st.settle;
}

/* s: { view, planted, drawn, ball } -> { at, lift, pitch } for a foot the leap has off the canvas, or null */
export function leapFoot(st, side, s) {
  if (st.settle) {
    // (back under him: the lead foot stepped, the rear dragged)
    const u = st.settle.t / SETTLE.time,
      e = ease(u),
      from = st.settle.from[side],
      to = s.ball[side];
    return { at: [from[0] + (to[0] - from[0]) * e, to[1], from[2] + (to[2] - from[2]) * e], lift: side === 'L' ? SETTLE.lift * Math.sin(Math.PI * clamp(u, 0, 1)) : 0.005 * Math.sin(Math.PI * clamp(u, 0, 1)), pitch: side === 'L' ? 10 * Math.sin(2 * Math.PI * clamp(u, 0, 1)) : 4 };
  }
  const v = s.view;
  if (!v || st.down[side]) return null;
  const f = v.feet[side];
  if (!f || f.off === null || v.t < f.off - 1e-9) return null;
  /* (it has left the canvas: from where it was planted, as the canvas has gone by under him this frame. Taken from where it was
     drawn last frame, it went a frame of his travel forward along the canvas as it left, 3.5 to 4 cm, 1 cm up) */
  if (!st.from[side]) st.from[side] = s.planted[side].slice();
  const u = clamp((v.t - f.off) / (f.down - f.off), 0, 1),
    e = ease(u),
    from = st.from[side],
    to = f.to || s.ball[side],
    at = [from[0] + (to[0] - from[0]) * e, s.ball[side][1], from[2] + (to[2] - from[2]) * e];
  if (u >= 1) {
    // (down: planted where it came down, his own from the next frame on)
    st.down[side] = true;
    s.planted[side] = at.slice();
    st.from[side] = null;
    return { at, lift: 0, pitch: 0 };
  }
  /* (a foot in the air goes up and down on its way, kicked up off the ball as it leaves (the rear one already on it, its heel
     up from the drive: leapBody), the lead one's toes pointed down as it leaves and the ball first as either comes down. No
     foot is dragged along the canvas: the user's answer of 2026-11-28, a dirty man's rear foot as well) */
  const lift = f.lift * Math.pow(Math.sin(Math.PI * u), 0.5),
    pitch = side === 'L' ? 18 * (1 - u) + 6 : 12 * Math.sin(Math.PI * u) + 6;
  return { at, lift, pitch };
}

/* The rest of him (c: the channels; s: { view, action (what he is doing), dt }): down into the crouch, over at the waist and
   to the lead side, the hips ahead over the lead foot, the eyes kept up on the other man, the lead glove down by his hip and
   his waist wound the further his grade winds it; the rear heel up as he goes down onto its ball and driving; up through the
   drive and into the air at his height (heightAt), and back up into his guard once he is down. The hook is its own (moves.mjs
   leapHook: its wind-up and its chain). -> how far down in it he is, 0..1 */
export function leapBody(c, st, s) {
  const v = s.view;
  if (!v || v.t <= 0) return 0;
  const lv = v.lv,
    t = v.t,
    p = profile(lv),
    a = s.action,
    down = smooth(t / lv.down),
    back = v.landed === null ? 0 : smooth((t - lv.land) / lv.back),
    held = down * (1 - back);
  c.hy += heightAt(p, t);
  c.lean += lv.lean * held;
  c.side += lv.side * held;
  c.hz += lv.hz * held;
  c.hx += lv.hx * held;
  c.hp += lv.hp * held;
  // (the rear foot onto its ball as he goes down, and its heel up as it drives, until it leaves the canvas)
  const drive = smooth((t - lv.push) / Math.max(0.03, lv.rearOff - lv.push));
  c.rfp += (14 * down + 18 * drive) * (1 - back);
  // (his grade's wind-up past a pro's: the waist, and the glove's way down; with the punch's own wind-up, as it goes)
  const punch = a && a.chain && MOVES[a.name] && MOVES[a.name].leap ? a.chain : null;
  if (punch) {
    const q = punch.coil.q,
      base = MOVES[a.name].coil;
    c.waist += (lv.coil[1] - base.waist) * q;
    c.lx += (lv.hand[0] - base.lx) * q;
    c.ly += (lv.hand[1] - base.ly) * q;
    c.lz += (lv.hand[2] - base.lz) * q;
  }
  return held;
}
