/* The Tyson shift (타이슨 시프트, docs/shift-rework-plan.md: it takes the place of docs/moves-plan-5.md §4.4): a clean great
   one's and a clean legend's (4명 and 5명), a technique his head picks (game/techniques.mjs shift) in place of a combination
   started with a power punch. Round the other man two cells (90 degrees) to his lead-hand side, to take his side and start
   punching from there (the user's words of 2026-11-28: "팔방위 두 칸 정도 축 이동이 들어가 상대의 90도 옆을 잡고 때리기
   시작하는 게 포인트"; the card shift-order: "Pivoting(90도) 포함 모션 재구축"):
     0  the rear hand's straight at the head (it hides the feet: landed, blocked or gone by, he goes on);
     ①  as its shoulder fires, the rear foot comes off the canvas and is walked through, past the lead foot, to come down
        outside the other man's lead foot; the lead foot turns on its ball and stays. The stance is changed over;
     ②  the foot left behind comes off the canvas and is brought round behind the new lead foot, the body turning on that
        foot's ball (the pivot) as it goes, into the cell at the other man's side;
     ③  the new lead foot one step further round, low, as the lead hand's hook to the body (moves.mjs shiftHook, thrown as a
        rear hand's: the left side is behind him now) is pressed and winds, the other foot drawn in on its ball behind it: the
        hook gets there with him 90 degrees round, at the other man's lead-hand side (his ribs);
     ④  the rear hand's uppercut out of the knees (moves.mjs upperIn),
   down low in it all, on both knees and over at the waist, the gloves at his chest; and back round: the lead foot brought
   round to the front past the rear one, his centre over it, square to him again, in the orthodox stance he always stands in.
   The engine's boxer always stands with his left foot and hand ahead (moves.mjs GUARD; there is no southpaw). The stance
   changed over is this one action's: his feet are put where it says for as long as it lasts, and he comes back out of it to his
   own stance. A blow in the middle of it puts his feet back (the lead foot comes through under him as he is knocked back).

   What is whose. The bout (game/bout.mjs: f.shift) decides it all on the canvas: when each punch goes (it presses them: the
   body hook by where he is, the uppercut by the clock), where his centre goes and when, where each foot comes down (a spot on
   the canvas, chased while the foot is in the air and fixed as it comes down), and when he comes back; it tells the body,
   every step, in his own terms (view.shift). This module has the geometry both use, and the body's side:
     shiftOf(level)                 a grade's shift (skill.mjs: shift), or null: that grade has none
     shiftTimes(sv, off, shell)     seconds after the press that the rear foot goes (off) and ①, ② and ③ come down
     around(s, O, deg, r)           the point on the canvas `deg` degrees round a man standing at O from the line he faced
                                    the shifting man on as it started (s: the bout's f.shift; + to his lead hand), `r` metres
                                    from him; roundOf(s, O, p): where p is round him, [deg, r]
     spotOf(s, C, deg, o)           the spot `o` ([metres to his right, ahead]) of a man at C facing the man `deg` round whom he is
     pathAt(s, O, t)                where his centre is to be `t` seconds after the press, round the other man at O: the smooth
                                    curve through where he started and the grade's path at the three moments the feet come down
     createShift()                  the body's own state of it
     shiftHold(st, s)               each frame, before his beat: whether his feet are the shift's (and the beat chooses none to
                                    step), its start and its end; a foot in the air as it starts is put down where it is; as
                                    it ends, the feet are let go of where they are, or, if they are out of place (a blow in
                                    the middle of it), brought back under him over `settle` seconds
     shiftFoot(st, side, s)         where a foot of his is: { at (the ball, his own terms), lift, pitch } or null (his own)
     shiftBody(c, st, s)            the crouch and the turn of the hips with the stance changed over, the gloves at his chest,
                                    the feet turned as the stance changes over; the punches are their own */
import { MOVES } from './moves.mjs';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = x => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));
const ease = u => ((u = clamp(u, 0, 1)), u * u * u * (10 + u * (6 * u - 15))); // leaves and lands at rest

export const shiftOf = level => (level && level.shift) || null;
// (seconds to bring feet that are out of place back under him once it is over: a blow in the middle of it)
export const SETTLE = { time: 0.3, far: 0.05, lift: 0.04 };


// ---- where he goes round the other man (the bout's and the tools' as well as the body's)
const RAD = Math.PI / 180;
export function shiftTimes(sv, off, shell) {
  const T = [off],
    cut = shell ? sv.shell : 0;
  sv.steps.forEach((st, i) => T.push(T[i] + st.wait + st.air - (i < 2 ? cut : 0)));
  return T;
}
// (s: { fa (the line from the shifting man to him as it started), right (to the shifting man's right: the other man's lead hand) })
export function around(s, O, deg, r) {
  const b = deg * RAD,
    x = Math.sin(b) * r,
    y = -Math.cos(b) * r;
  return [O[0] + x * s.right[0] + y * s.fa[0], O[1] + x * s.right[1] + y * s.fa[1]];
}
export function roundOf(s, O, p) {
  const d = [p[0] - O[0], p[1] - O[1]],
    x = d[0] * s.right[0] + d[1] * s.right[1],
    y = -(d[0] * s.fa[0] + d[1] * s.fa[1]);
  return [Math.atan2(x, y) / RAD, Math.hypot(x, y)];
}
export function spotOf(s, C, deg, o) {
  const b = deg * RAD,
    c = Math.cos(b),
    n = Math.sin(b),
    ahead = [c * s.fa[0] - n * s.right[0], c * s.fa[1] - n * s.right[1]],
    right = [c * s.right[0] + n * s.fa[0], c * s.right[1] + n * s.fa[1]];
  return [C[0] + o[0] * right[0] + o[1] * ahead[0], C[1] + o[0] * right[1] + o[1] * ahead[1]];
}
// (a monotone curve through the knots, at rest at both ends: Fritsch and Carlson's slopes)
function pchip(ts, ys, t) {
  const n = ts.length;
  if (t <= ts[0]) return ys[0];
  if (t >= ts[n - 1]) return ys[n - 1];
  const h = [],
    d = [];
  for (let i = 0; i < n - 1; i++) h.push(ts[i + 1] - ts[i]), d.push((ys[i + 1] - ys[i]) / h[i]);
  const m = ys.map((_, i) => {
    if (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0) return 0;
    const w1 = 2 * h[i] + h[i - 1],
      w2 = h[i] + 2 * h[i - 1];
    return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  });
  let i = 0;
  while (t > ts[i + 1]) i++;
  const u = (t - ts[i]) / h[i],
    u2 = u * u,
    u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h[i] * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h[i] * m[i + 1];
}
/* (s also: { from (where his centre was as it started), T (shiftTimes), go (seconds after the press his centre sets off: the
   straight got there, or the rear foot gone, whichever is the later), sv }) */
export function pathAt(s, O, t) {
  const [b0, r0] = roundOf(s, O, s.from),
    ts = [Math.max(s.T[0], s.go ?? s.T[0]), ...s.T.slice(1)],
    bs = [b0, ...s.sv.path.map(p => p[0])],
    rs = [r0, ...s.sv.path.map(p => p[1])];
  return around(s, O, pchip(ts, bs, t), pchip(ts, rs, t));
}

export const createShift = () => ({ on: false, id: null, settle: null, square: 0 });

/* s: { view (the bout's view.shift, or null), planted ({ L, R }: the balls of his feet, where they are put, his own terms),
   swing (his beat's step: { side, from, to }), drawn ({ L, R }: where each ball was drawn last frame), ball ({ L, R }: where
   each is in his guard), drift (a spot on the canvas, carried back as the canvas goes by under him this frame), dt }
   -> true while his feet are the shift's */
export function shiftHold(st, s) {
  const v = s.view;
  if (v && (!st.on || st.id !== v.id)) {
    // (a foot in the air as it starts is put down where it is: he does not finish a step of his beat)
    if (s.swing.side && s.drawn[s.swing.side]) s.planted[s.swing.side] = s.drawn[s.swing.side].slice();
    s.swing.side = s.swing.from = s.swing.to = null;
    Object.assign(st, { on: true, id: v.id, settle: null, square: 0 });
  } else if (!v && st.on) {
    st.on = false;
    // (let go of where they are; or, out of place, brought back under him)
    const far = side => Math.hypot(s.drawn[side][0] - s.ball[side][0], s.drawn[side][2] - s.ball[side][2]);
    for (const side of ['L', 'R']) if (s.drawn[side]) s.planted[side] = s.drawn[side].slice();
    if (s.drawn.L && s.drawn.R && Math.max(far('L'), far('R')) > SETTLE.far) st.settle = { t: 0, from: { L: s.drawn.L.slice(), R: s.drawn.R.slice() } };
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

/* s: { view, planted, ball } -> { at, lift, pitch } for a foot the shift has, or null */
export function shiftFoot(st, side, s) {
  const v = s.view;
  if (st.settle) {
    // (back under him: the lead foot stepped through, the rear dragged)
    const u = st.settle.t / SETTLE.time,
      e = ease(u),
      from = st.settle.from[side],
      to = s.ball[side];
    return { at: [from[0] + (to[0] - from[0]) * e, to[1], from[2] + (to[2] - from[2]) * e], lift: side === 'L' ? SETTLE.lift * Math.sin(Math.PI * clamp(u, 0, 1)) : 0.005 * Math.sin(Math.PI * clamp(u, 0, 1)), pitch: side === 'L' ? 10 * Math.sin(2 * Math.PI * clamp(u, 0, 1)) : 4 };
  }
  if (!v) return null;
  const back = v.back === null || v.back <= 0 ? null : clamp(v.back, 0, 1);
  if (back !== null) {
    // back round: the lead foot brought round to the front, the rear turning on its ball and drawn as far as it must be
    const e = ease(back),
      from = side === 'L' ? v.L0 : v.Rb,
      to = s.ball[side],
      at = [from[0] + (to[0] - from[0]) * e, to[1], from[2] + (to[2] - from[2]) * e];
    if (back >= 1) s.planted[side] = at.slice();
    return side === 'L' ? { at, lift: v.lift * Math.pow(Math.sin(Math.PI * back), 1.3), pitch: 12 * Math.sin(2 * Math.PI * back) } : { at, lift: 0.006 * Math.sin(Math.PI * back), pitch: 8 };
  }
  /* the last of its movements to have started: ① or ③ for the right foot, ② or the draw after ③ for the left; through the air
     from where it left to its spot (a step), or along the canvas on its ball (the draw), and there once it is down; before the
     first of them, where it was put (his own) */
  const mv = v.moves.filter(m => m.side === side && m.u !== null && m.u > 0).pop();
  if (!mv || !mv.from || !mv.to) return null;
  /* (a long step's foot goes along late, `lag` of it, so that it is not out past what his leg reaches before his body has come
     over toward it: it comes down where and when it does all the same) */
  const u = clamp(mv.u, 0, 1),
    e = ease(Math.pow(u, 1 + (mv.lag || 0))),
    at = [mv.from[0] + (mv.to[0] - mv.from[0]) * e, s.ball[side][1], mv.from[2] + (mv.to[2] - mv.from[2]) * e];
  if (u >= 1) s.planted[side] = at.slice();
  return mv.draw ? { at, lift: 0.004 * Math.sin(Math.PI * u), pitch: 6 } : { at, lift: mv.lift * Math.pow(Math.sin(Math.PI * u), 1.3), pitch: 18 * Math.sin(Math.PI * u) * (1 - u) + 6 };
}

/* The rest of him (c: the channels; s: { view, action (what he is doing), shelled (how far he is still in the shell's crouch:
   clean.mjs shellBody), dt }): down into the crouch, the hips turned to face the other man with the stance changed over, the
   gloves drawn in to his chest as he goes in, the feet turned on their balls; all of it undone as he comes back round. The
   crouch is the uppercut's wind-up: it gives way to it as it winds up. */
export function shiftBody(c, st, s) {
  const v = s.view;
  if (!v) return 0;
  const sv = v.sv,
    t = v.t,
    a = s.action,
    back = v.back === null ? 0 : smooth(v.back),
    // (out of the shell he is down in it already: its crouch is handed on to this one as it lets go)
    down = v.shell ? clamp(1 - (s.shelled || 0), 0, 1) : v.off === null ? 0 : smooth((t - v.off - sv.down[0]) / (sv.down[1] - sv.down[0])),
    // (the uppercut's own wind-up and drive take the knees over as it goes)
    upper = a && a.name === 'upperIn' && a.chain && a.shifted ? clamp(Math.max(a.chain.coil.q, a.chain.q[0]), 0, 1) : 0,
    crouch = down * (1 - upper) * (1 - back),
    // (how far ① and ② are through: the stance changing over)
    one = v.moves[0].u === null ? 0 : smooth(v.moves[0].u),
    two = v.moves[1].u === null ? 0 : smooth(v.moves[1].u),
    // (squared up to him as the rear foot comes through, once the straight has got there: it has turned him already)
    straight = a && a.name === 'cross' && a.chain && (a.chain.phase === 'coil' || a.chain.phase === 'throw' || a.chain.phase === 'hold');
  st.square += ((straight ? 0 : one * (1 - back)) - st.square) * (1 - Math.exp(-s.dt * 25));
  const square = st.square;
  /* (out of the shell, the straight is thrown from its crouch, handed on to this one: only `first` of the knees and the hips let
     down until it has got there and he sets off, then the rest; under it, the straight would go from other knees: a straight
     into the guard 10 → 124 N·s, the 5명's) */
  const set = v.go === null ? 0 : smooth((t - v.go) / 0.1),
    first = v.shell && sv.first ? sv.first : null,
    knees = k => (first ? first.knees[k] + (sv.knees[k] - first.knees[k]) * set : sv.knees[k]),
    sink = first ? first.sink + (sv.sink - first.sink) * set : sv.sink;
  c.lkf += knees(0) * crouch;
  /* (the right knee, in front now, once its foot is down, over a tenth of a second: the weight coming onto it; as the foot goes,
     let go over a tenth of a second, not at once: out of the shell it is bent already, and the straight thrown from it would go
     off a knee giving way under it) */
  const r1 = v.moves[0];
  c.rkf += knees(1) * crouch * (r1.u === null ? 1 : r1.u < 1 ? 1 - smooth((r1.u * r1.air) / 0.1) : smooth(((r1.u - 1) * r1.air) / 0.1));
  /* (over at the waist and the hips back once the straight has got there and he sets off: it goes from his knees alone, and
     out of the shell, from the crouch, it is the later; bent over as it goes, it would come in round his guard) */
  const over = crouch * (v.go === null ? 0 : smooth((t - v.go) / 0.1));
  c.lean += sv.waist * over;
  // (and the hips let down between his feet, whatever the stride: the knees bend as they must under it)
  c.hy -= sink * crouch;
  // (the hips back over his heels: the head is not put in his guard; the more once ② goes, as he comes round outside his lead arm)
  c.hz -= sv.seat[0] * over + sv.seat[1] * crouch * two;
  c.hp -= 0.4 * sv.waist * over; // (the eyes kept up on him)
  c.yaw += sv.square * square;
  // the gloves drawn in to his chest as he goes in (not the one that is punching)
  const busy = a && a.chain && a.chain.phase !== 'done' && MOVES[a.name] ? MOVES[a.name].hand : null,
    k = smooth(t / 0.15) * (1 - back) * (1 - upper);
  if (busy !== 'L') (c.lx += sv.hand[0] * k), (c.ly += sv.hand[1] * k), (c.lz += sv.hand[2] * k);
  if (busy !== 'R') (c.rx -= sv.hand[0] * k), (c.ry += sv.hand[1] * k), (c.rz += sv.hand[2] * k);
  // the feet turned as the stance changes over, each in the air: the right in ①, the left in ②; and back
  c.lfw += sv.pivot[0] * two * (1 - back);
  c.rfw += sv.pivot[1] * one * (1 - back);
  return crouch;
}
