/* The clean great ones' own techniques (docs/moves-plan-5.md §4): at 4명 and 5명 only, as a show-off's are at 4암 and 5암
   (show.mjs). Layers of numbers on the animator's channels, and rules the bout reads; whether anything lands is the bout's to
   judge by real contact. Grades without them (skill.mjs: their keys are left out) run none of this.

   ---- The wave (파도, §4.1) is its own module now: anim/wave.mjs (docs/wave-rework-plan.md: side on, walking backwards round
   him). Its names are given again here for whoever still asks this module for them. */
import { headTo } from './stance.mjs';
import { GUARD } from './moves.mjs';
export { WAVE, waveOf, wavePlan, waveTravel, waveTurn, waveBlocked } from './wave.mjs';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = x => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));

// ---------------------------------------------------------------------------------------------------- the down parry
/* ---- The down parry and counter (다운패링 카운터, §4.2): his guard put up fresh to press the punch down, not to turn it aside.
   A technique of its own (game/techniques.mjs: parryDown, his head's to pick; the parry he puts up otherwise is as it was),
   at 4명 and 5명 only (skill.mjs: pat). The rear glove goes out in front of his chin, above the line the glove comes in on,
   waits there for it, and comes down on it as it comes; the bout judges the glove it comes down on as pressed down (game/
   bout.mjs: only while it is coming down, and only from above), and the man who threw it is held there, the arm down where
   it was met (moves.mjs: patted). The counter goes from the hand that pressed it, from where it is: it does not go back to
   the guard first.
     patOf(level)                a grade's down parry (skill.mjs: pat), or null
     presses(pat, name)          whether it presses down a punch of this name (a jab; a legend's, a cross too)
     -- the animator's side --
     createPat()                 his down parry as his body keeps it
     patDown(c, p, s)            the rear glove out, down on the glove coming in, held, and home (or on into his counter);
                                 -> whether it is coming down now (animator.patting: what the bout judges it by)
     pattedArm(c, action, drop)  the man pressed down: his arm held where it was met and let down, and given back */
export const patOf = level => (level && level.pat) || null;
export const presses = (pat, name) => !!pat && pat.presses.includes(name);

export function createPat() {
  return { id: null, pat: null, t: 0, t0: null, met: null, home: null, w: 0 };
}

/* s = { view (view.pat, the bout's: { id (the guard it is), pat (his grade's), met (seconds since it met the glove, or null),
   fresh (his guard is still young enough to do it: as a parry's), eta (seconds until the glove coming in, if it is one it
   presses down, would be on his rear glove, or null) } | null), hand (the hand of a punch he is throwing, or null), phase (its
   chain's), dt }. The rear glove is put where the pat says, over what the guard has it doing (its channels taken there by
   how far the pat is on), so that it is where it means to be however far up the guard is. */
export function patDown(c, p, s) {
  const v = s.view.pat;
  if (v && v.id !== p.id) Object.assign(p, createPat(), { id: v.id, pat: v.pat });
  const pat = p.pat;
  if (!pat || (p.home !== null && p.t - p.home >= pat.back)) return false;
  p.t += s.dt;
  if (v && v.met !== null && p.met === null) p.met = p.t - v.met;
  // (down as the glove comes: once it will be on it within `go`, his guard still fresh; once a guard)
  if (p.t0 === null && p.home === null && v && v.fresh && v.eta !== null && v.eta <= pat.go) p.t0 = p.t;
  const d = p.t0 === null ? 0 : smooth((p.t - p.t0) / pat.fall),
    // (his counter, thrown from it: the pressing hand's punch, on its way)
    going = s.hand === 'R' && (s.phase === 'coil' || s.phase === 'throw');
  /* home: once it has kept the glove down long enough (or the punch it went on into is out), once it has come down on
     nothing, or his guard has grown old with nothing come down on, or the bout has let go of it (a blow, the guard down) */
  if (p.home === null) {
    const missed = p.met === null && ((p.t0 !== null && p.t - p.t0 >= pat.fall + 0.05) || (p.t0 === null && !(v && v.fresh))),
      kept = p.met !== null && (s.hand === 'R' ? !going : p.t - p.met >= pat.hold);
    if (!v || missed || kept) p.home = p.t;
  }
  const w = smooth(p.t / pat.set) * (p.home === null ? 1 : 1 - smooth((p.t - p.home) / pat.back)),
    T = { rx: pat.at[0], ry: pat.at[1] - pat.down * d, rz: pat.at[2] + pat.out * d, re: pat.elbow };
  p.w = w;
  for (const ch in T) c[ch] += (T[ch] - c[ch]) * w;
  /* (the lead glove back to his temple, out of the way of the glove coming in, while it is not punching: the first thing he
     does, as the guard comes up under it, in half the time the rear glove takes to get out) */
  const lead = (p.home === null ? smooth((p.t * 2) / pat.set) : w) * (s.hand === 'L' ? 0 : 1);
  (c.lx += pat.lead[0] * lead), (c.ly += pat.lead[1] * lead), (c.lz += pat.lead[2] * lead);
  return p.t0 !== null && p.met === null && p.home === null && p.t >= pat.set - 1 / 120 && p.t - p.t0 <= pat.fall + 1 / 60;
}

/* The man pressed down: the glove that was met held where it was met (action.held: the wrist, in his own space, as it was
   drawn then: the animator keeps it) and pressed down `drop` metres in 0.06 s, [down, and back toward him as the arm gives],
   his own carriage of it let go of (its channels are where it is in the room), and given back over the end of the move.
   -> how much of it is held */
export function pattedArm(c, action, drop) {
  if (!action.held) return 0;
  const side = action.hand === 'R' ? 'R' : 'L',
    k = side === 'L' ? 'l' : 'r',
    g = GUARD.hands[side],
    down = smooth(action.t / 0.06),
    w = 1 - smooth((action.t - 0.24) / 0.16),
    T = [action.held[0] - g[0], action.held[1] - drop[0] * down - g[1], action.held[2] - drop[1] * down - g[2]];
  c[k + 'x'] += (T[0] - c[k + 'x']) * w;
  c[k + 'y'] += (T[1] - c[k + 'y']) * w;
  c[k + 'z'] += (T[2] - c[k + 'z']) * w;
  c[k + 'c'] *= 1 - w;
  c[k + 'g'] += (1 - c[k + 'g']) * w;
  return w;
}

// ---------------------------------------------------------------------------------------------------- block and fire
/* ---- Block and fire (블록 & 파이어, §4.3): a clean great one's and a clean legend's counter off the elbow block (game/techniques.mjs
   blockFire, his head's to pick; skill.mjs: fire, 4명 and 5명 only). The hook to his body met by his elbow, the crunch of the
   block (anim/body.mjs coverLow: the elbow down at his side, the trunk bent down over it on that knee) is the wind-up of the
   punch the blocking arm fires (game/bout.mjs: fired, preloaded as far as the grade's `load`): off the rear elbow the
   uppercut, off the lead elbow the lead hook. The fist comes off his side at his belt, waits there the grade's `wait` as the
   elbow brushes past his ribs, and goes up between them; the knee on that side drives straight through it; the other glove
   stays at his temple all the way. A legend's other hand's hook follows (the bout presses it).
     fireOf(level)               a grade's block and fire (skill.mjs: fire), or null
     fireBody(c, action, move)   the punch fired off the block, this frame, on top of its own chain: the fist low at his belt
                                 while it waits, the knee on that side driven straight, the other glove kept at his temple */
export const fireOf = level => (level && level.fire) || null;
export function fireBody(c, action, move) {
  const L = action.loaded,
    F = L && L.fired && L.fired.fire,
    chain = action.chain;
  if (!F || !chain) return 0;
  const k = move.hand === 'L' ? 'l' : 'r',
    o = move.hand === 'L' ? 'r' : 'l',
    s = move.hand === 'L' ? 1 : -1,
    // (on the chain's own clock: seconds since it went, negative while it waits)
    go = (chain.wait || 0) + chain.coilTime + (chain.pause || 0),
    since = chain.t - go,
    low = since < 0 ? smooth(chain.t / Math.max(0.03, go)) : 1 - smooth(since / 0.08),
    drive = since < 0 ? 0 : smooth(since / F.up),
    home = chain.phase === 'recover' ? 1 - smooth(chain.since / 0.2) : chain.phase === 'done' ? 0 : 1,
    keep = smooth(chain.t / 0.05) * home;
  // the fist down at his belt, in at his side, as the elbow comes off it
  c[k + 'y'] -= F.low * low;
  c[k + 'x'] += s * 0.02 * low;
  // the knee on that side driven straight under it
  c[k + 'kf'] += F.knee * drive * home;
  // the other glove at his temple
  c[o + 'x'] += -s * F.other[0] * keep;
  c[o + 'y'] += F.other[1] * keep;
  c[o + 'z'] += F.other[2] * keep;
  return keep;
}

// ---------------------------------------------------------------------------------------------------- the peek-a-boo shell
/* ---- The peek-a-boo shell (피커부 셸, §4.5): a clean great one's and a clean legend's guard put up crouched (game/techniques.mjs
   shell, his head's to pick; skill.mjs: shell, 4명 and 5명 only; game/bout.mjs: f.shell, what it stops and what it opens).
   Down on both knees and over at the waist, the chin tucked, the gloves drawn in to his cheekbones and the elbows in at his
   sides, the forearms up and down in front of his ribs: he goes down into it over `down` seconds (a sine's ease: it starts
   and stops at rest, as a weight let down onto bent knees does) and comes up over `up` once it is over; what he throws out of
   it is thrown from the crouch as he comes up. A legend's head goes down and up in a shallow U while he holds it, and away
   from the hand of a punch thrown at him.
     shellOf(level)              a grade's shell (skill.mjs: shell), or null
     createShell()               his shell as his body keeps it
     shellBody(c, st, s)         s = { view (view.shell, the bout's: { sh, t, from } | null), low (his elbow block's state:
                                 anim/body.mjs bodyState().low), winding (a punch out of it still wound up, not yet
                                 thrown), quick (out of it into the Tyson shift, the rear foot gone: let go of in SHELL_QUICK seconds), dt, clock };
                                 -> how far in it */
export const shellOf = level => (level && level.shell) || null;
export const createShell = () => ({ sh: null, x: 0, away: 0 });
const SHELL_QUICK = 0.12;
export function shellBody(c, st, s) {
  const v = s.view.shell;
  if (v) st.sh = v.sh;
  const sh = st.sh;
  if (!sh) return 0;
  // (and held, not let go of, while what he throws out of it is still being wound up: the crouch is its wind-up)
  // (out of it into the Tyson shift, it is let go of at once as the rear foot goes: the shift's crouch takes it over, anim/shift.mjs: s.quick)
  st.x = v ? Math.min(1, st.x + s.dt / sh.down) : s.winding ? st.x : Math.max(0, st.x - s.dt / (s.quick ? SHELL_QUICK : sh.up));
  if (st.x <= 0) return void (st.sh = null), 0;
  const w = (1 - Math.cos(Math.PI * st.x)) / 2;
  // the crouch: both knees, over at the waist, the chin in
  c.lkf += sh.knees[0] * w;
  c.rkf += sh.knees[1] * w;
  c.lean += sh.waist * w;
  c.hp += sh.chin * w;
  // (and squared up to him, the lead shoulder drawn back over his hips)
  c.yaw += sh.square * w;
  // the gloves in to his cheekbones, the elbows in at his sides
  c.lx += sh.lead[0] * w;
  c.ly += sh.lead[1] * w;
  c.lz += sh.lead[2] * w;
  c.rx += sh.rear[0] * w;
  c.ry += sh.rear[1] * w;
  c.rz += sh.rear[2] * w;
  c.le += sh.elbow * w;
  c.re += sh.elbow * w;
  /* (and a punch coming at his body: his elbow brought down over it as his guard's is (anim/body.mjs coverLow, s.low: its
     state), further, down to where his liver and ribs are now he is crouched; the rear one for the liver, the lead for the
     ribs) */
  const lw = s.low && s.low.w > 0 ? smooth(s.low.w) * w : 0;
  if (lw) {
    const z = s.low.zone;
    if (z === 'liver') (c.rx += sh.low[0] * lw), (c.ry += sh.low[1] * lw), (c.rz += sh.low[2] * lw);
    else if (z === 'ribs') (c.lx -= sh.low[0] * lw), (c.ly += sh.low[1] * lw), (c.lz += sh.low[2] * lw);
    /* (at the pit of his stomach the elbows stay out at his sides, `open` metres of the hands' further apart than a guard's
       brings them in together in front of it: the gap he leaves there, the two elbows wide enough apart for a fist to come in
       between them, as the bout reckons them: a ball 6 cm round each, the glove 10.5) */
    else (c.lx += sh.open * lw), (c.rx -= sh.open * lw);
  }
  // (a legend's: the shallow U, on both knees, and the head away from a punch coming at him)
  if (sh.u && v) {
    c.hy -= ((sh.u * (1 - Math.cos((2 * Math.PI * v.t) / sh.period))) / 2) * w;
  }
  if (sh.away) {
    const want = v && v.from ? (v.from === 'L' ? -1 : 1) : 0;
    st.away += clamp(want - st.away, -s.dt / 0.08, s.dt / 0.08);
    if (st.away) headTo(c, sh.away * st.away * w, 0);
  }
  return w;
}
