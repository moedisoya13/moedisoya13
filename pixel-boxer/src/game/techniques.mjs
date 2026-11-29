/* The techniques a boxer carries (docs/moves-plan-5.md §4.0). The game boxes itself: a technique is not a button but something
   a boxer has in his loadout and his head picks (brain.mjs; ai.mjs for the sparring rival), at the places it decides already:
   a punch seen coming, an opening, the start of a combination, his feet while he waits.
     whether he has it    his loadout: profile.mjs loadout(skills, asked) -> f.techniques (createBout(seed, { techniques }))
     how well he does it  his grade at it: gradeOf(skills, id) (named in his skills, or the move it is a form of, or `all`)
     when he picks it     his sheet (his reading, his sense, his eye for an opening) and his corner's plan; not his grade
   The head says what it picked by adding to the controls it already gives: { tech: id } with the press or the guard it goes
   with, { body: true } on a punch for the body, { away: 'wave', side }. The bout carries `tech` and `body` on the press and on
   the move the press starts (bout.mjs: signed, f.action.asked), and the motion built for the technique reads them there.
   Until it is built nothing reads them, and the press is the one it would have been without them.

   An entry, one block a technique (define(id, { ... })); the stage that builds a technique's motion edits its own block:
     name, section    what it is called, and where the plan has it
     open             the grades that can do it (skill.mjs LEVELS ids); at any other grade it never comes out, carried or not
     cost             slots it takes (profile.mjs: SLOTS)
     as               the move whose grade it is done at when his skills do not name it (the cross-arm guard: the guard's)
     standard(level)  in the loadout he gets when none is given, at his grade for it
     ready            its motion is built: the head picks it only then, or in rehearsal (createBrain(sheet, plan, { rehearse:
                      true })), when the controls go to a bout that has nothing to do with them yet
     answer           to a punch seen coming: { of: 'parry' | 'guard' | 'slip' (the answer whose share it takes a part of, from
                      the same roll: the chance he does something about the punch at all stays what it was), share (0..1 of
                      it), when(s), control(s) (what he does, each step the punch is coming), once (spent once the punch's trunk
                      has turned, as a slip is), hold(s) (seconds he keeps at it after the punch has gone by; 0.12), held(s)
                      (what he does in them; the guard kept up) }
     opening(s)       an opening it has made that the bout does not mark (a whiff in the sway, a block): a key, the same for as
                      long as it is the same opening, or null. He rolls once for each, k.counter × plan.counter (the rival:
                      his level's counter). Left out, a technique that answers a punch opens through the bout's own opening
                      (the parry's: f.counter)
     counter(s)       the controls of the punch he takes the opening with
     combination      in place of a combination started with a power punch: { when(s), weight(s) (his chance), burst(s) (the
                      presses, each a set of controls, with next: seconds to the one after) }
     move             his feet while he waits: { when(s), chance(s) (rolled once a rest between combinations; 1 is always),
                      control(s) (each step), once (done once a rest: given until the bout has him in it, and not again
                      that rest once it is over: going(s), whether he is in it) }
     enter            going in from outside his jab's reach, in place of walking in to start a combination: { when(s),
                      weight(s) (his chance, rolled once a rest), control(s) (the press) } (enterOf)
   s, the situation (situation()), is the state of the bout as his head reads it. Every choice rolls the bout's own dice
   (s.roll: bout.mjs random), and only when a technique he carries is in its situation: a bout whose boxers carry nothing
   ready rolls exactly as it did before there were techniques. */
import { LEVELS, levelOf } from '../anim/skill.mjs';
import { dice } from '../anim/stance.mjs';
import { WAVE } from '../anim/wave.mjs';
import { MOVES } from '../anim/moves.mjs';
import { RING } from '../world/ring.mjs';

export const TECHNIQUES = {};
export function define(id, entry) {
  return (TECHNIQUES[id] = Object.assign({ name: id, section: null, open: [], cost: 1, as: null, standard: null, ready: false }, entry, { id }));
}

// the grade he does a technique at, whether his grade opens it, and whether he carries it and can do it
export const gradeOf = (skills, id) => levelOf(skills, skills && skills[id] ? id : (TECHNIQUES[id] && TECHNIQUES[id].as) || id);
export const opens = (skills, id) => !!TECHNIQUES[id] && TECHNIQUES[id].open.includes(gradeOf(skills, id).id);
export const has = (f, id) => !!f.techniques && f.techniques.includes(id) && opens(f.skills, id);
// what his head may pick: carried, opened, and built (or rehearsed)
export const offered = (s, id) => has(s.me, id) && (TECHNIQUES[id].ready || !!s.mind.rehearse);

/* What a press carries of the head's controls into the bout (bout.mjs: signed): the technique he means it as, if his grade
   opens it (a script names one the same way), and whether it is for the body. null when it carries neither. */
export function asked(f, input) {
  const tech = input.tech && opens(f.skills, input.tech) ? input.tech : null;
  return tech || input.body ? { tech, body: !!input.body } : null;
}

/* Body punches are not techniques: everyone throws them (§3.3), and his head turns a punch of a combination into one by his
   sense: base + iq × his iq (0..1), `guarded` times as often at a guard held up `held` seconds or more, `pressure` times under
   the pressure plan; `blocked` for the next punch (within `within` s) after a head punch of his was blocked; never in the
   `after` seconds after one of his has landed to the body (the other man's gloves are down: the head); and not under `least`
   iq at all (one thing at a time). ready: the body punches are built (stage C2 sets it); until then the head does not roll
   for them, so a bout rolls as it did. LOW: the punches for the body (§3.3, §4.4) and their kinds; a press with body: true is
   one too. */
export const BODY = { ready: true, base: 0.1, iq: 0.3, guarded: 2, held: 0.3, pressure: 1.4, blocked: 0.6, within: 1, after: 0.35, least: 0.3 };
const LOW = { jabBody: 'straight', crossBody: 'straight', hookBody: 'hook', upperBody: 'upper', shiftHook: 'hook' };
export const forBody = (name, action) => name in LOW || !!(action && action.asked && action.asked.body);
const toBody = e => !!e.zone || e.part === 'body';
// (a man rocked by a blow: one of `J` newton-seconds or more, which stops him long enough to rock him, in the last `last` s)
const ROCKED = { J: 57, last: 1 };

/* What his head keeps of what has happened (each step's bout.events, read once a step): the last head punch of his that was
   blocked, when one of his last landed to the body, when he last hurt the other man, the other man's last punch that went by
   him, and the last one he blocked (and how: part, roll). */
export const memory = () => ({ blocked: null, bodyAt: -9, hurtAt: -9, by: null, kept: null });
export function observe(mem, bout, who) {
  for (const e of bout.events) {
    if (e.type === 'block' && e.who === who && !forBody(e.name)) mem.blocked = { at: bout.t, name: e.name };
    else if (e.type === 'hit' && e.who === who) {
      if (toBody(e)) mem.bodyAt = bout.t;
      if (e.J >= ROCKED.J) mem.hurtAt = bout.t;
    } else if (e.type === 'whiff' && e.who === 1 - who) mem.by = { at: bout.t, name: e.name };
    else if (e.type === 'block' && e.on === who) mem.kept = { at: bout.t, name: e.name, part: e.part, roll: !!e.roll };
  }
}

/* (metres from a man to the ropes the way his lead hand is, square to his facing: where the Tyson shift would take the other
   man round him, docs/shift-rework-plan.md §7; and whether the ropes nearest him are on that side: within 45 degrees of it) */
export function leadRopes(f) {
  const d = [Math.cos(f.yaw), -Math.sin(f.yaw)],
    to = (p, v) => (Math.abs(v) < 1e-9 ? Infinity : ((v > 0 ? RING.half : -RING.half) - p) / v);
  return Math.max(0, Math.min(to(f.x, d[0]), to(f.z, d[1])));
}
export function ropesLead(f) {
  const n = Math.abs(f.x) >= Math.abs(f.z) ? [Math.sign(f.x) || 1, 0] : [0, Math.sign(f.z) || 1],
    b = Math.atan2(Math.sin(Math.atan2(n[0], n[1]) - f.yaw), Math.cos(Math.atan2(n[0], n[1]) - f.yaw)) * (180 / Math.PI);
  return b >= 45 && b <= 135;
}

/* The situation, as his head reads it. mind: the brain or the rival (mem, used, rehearse); o: { coming (the punch on its way
   at him, bout.mjs incoming), range (metres he wants to be at), side (his way round), iq (0..1), plan (his plan's id),
   roll (the bout's dice) }. */
export function situation(bout, who, mind, o) {
  const me = bout.fighters[who],
    him = bout.fighters[1 - who],
    coming = o.coming || null,
    move = coming && MOVES[coming.name],
    far = Math.hypot(him.x - me.x, him.z - me.z),
    ropes = f => RING.half - Math.max(Math.abs(f.x), Math.abs(f.z));
  return {
    bout, who, me, him, mind, mem: mind.mem, used: mind.used, t: bout.t, far,
    coming,
    // (what is coming: a jab or a straight, by the hand; a hook or an uppercut; at his head or his body)
    punch: move ? (move.kind === 'straight' ? (move.hand === 'L' ? 'jab' : 'straight') : move.kind) : null,
    body: !!coming && forBody(coming.name, coming),
    head: !!coming && !forBody(coming.name, coming),
    inReach: !!move && far < move.reach + 0.25,
    soon: !!coming && !!coming.chain.on[2],
    breath: me.stamina / me.k.staminaMax,
    guarded: !!him.cover && him.coverAge > BODY.held,
    rocked: bout.t - mind.mem.hurtAt <= ROCKED.last,
    ropes: ropes(me), // metres to the ropes behind him (the nearer side), and behind the other man
    hisRopes: ropes(him),
    leadRopes: leadRopes(him), // (metres to the ropes the way the other man's lead hand is, and whether his nearest are there)
    ropesLead: ropesLead(him),
    // (how fast the other man is going away from him, straight back, metres a second: what a leaping hook reads)
    backing: (him.gx * (him.x - me.x) + him.gz * (him.z - me.z)) / (far || 1),
    resting: mind.rest > 0, // (between combinations, not yet ready to start the next)
    range: o.range, side: o.side || 1, iq: o.iq ?? 0.5, plan: o.plan || null, roll: o.roll
  };
}

/* ---- where the head decides */

/* A punch seen coming, by one roll: shares [['parry', p], ['guard', g], ['slip', s]] as before; a technique he may pick takes
   its part of its answer's share from the bottom of it (two that take from the same answer at once take their parts in
   proportion, at most the whole of it). -> an answer, a technique's id, or null. */
export function answerOf(s, roll, shares) {
  const offers = (s.me.techniques || []).filter(id => TECHNIQUES[id] && TECHNIQUES[id].answer && offered(s, id) && TECHNIQUES[id].answer.when(s));
  let lo = 0;
  for (const [name, share] of shares) {
    if (roll < lo + share) {
      const mine = offers.filter(id => TECHNIQUES[id].answer.of === name),
        sum = mine.reduce((a, id) => a + TECHNIQUES[id].answer.share, 0),
        k = sum > 1 ? 1 / sum : 1;
      let at = lo;
      for (const id of mine) if (roll < (at += share * TECHNIQUES[id].answer.share * k)) return id;
      return name;
    }
    lo += share;
  }
  return null;
}

// a punch at the bout's own opening (a parry's): the counter of the technique that made it, if one did (in the last `within` s)
const OPENED = { within: 1.2 };
export function counterOf(s) {
  const t = s.used && TECHNIQUES[s.used.id];
  return t && !t.opening && t.counter && s.t - s.used.at <= OPENED.within ? t.counter(s) : {};
}
// an opening one of his techniques has made: { id, key } or null
export function openingOf(s) {
  for (const id of s.me.techniques || []) {
    const t = TECHNIQUES[id];
    if (!t || !t.opening || !offered(s, id)) continue;
    const key = t.opening(s);
    if (key) return { id, key };
  }
  return null;
}
// a combination of a technique's in place of one started with a power punch: its presses, or null
export function comboOf(s) {
  for (const id of s.me.techniques || []) {
    const c = TECHNIQUES[id] && TECHNIQUES[id].combination;
    if (c && offered(s, id) && c.when(s) && s.roll() < c.weight(s)) return c.burst(s);
  }
  return null;
}
/* going in from outside (a leaping hook's): a technique's press and the presses after it, rolled once a rest between combinations
   (mind.entered: the rest it was rolled in), only while one he carries is in its situation -> { id, control, after } or null */
export function enterOf(s) {
  const mind = s.mind;
  for (const id of s.me.techniques || []) {
    const e = TECHNIQUES[id] && TECHNIQUES[id].enter;
    if (!e || !offered(s, id) || !e.when(s)) continue;
    if (mind.entered === mind.rests) return null;
    mind.entered = mind.rests;
    if (s.roll() < e.weight(s)) return { id, control: e.control(s), after: e.after ? e.after(s) : [] };
    return null;
  }
  return null;
}
// his feet, while he waits: a technique's controls, or null (rolled once a rest: mind.rests counts them)
export function goingOf(s) {
  const mind = s.mind;
  for (const id of s.me.techniques || []) {
    const m = TECHNIQUES[id] && TECHNIQUES[id].move;
    if (!m || !offered(s, id) || !m.when(s)) continue;
    if (!mind.going || mind.going.id !== id || mind.going.rest !== mind.rests) {
      const c = m.chance(s);
      mind.going = { id, rest: mind.rests, on: c >= 1 || (c > 0 && s.roll() < c), begun: false };
    }
    if (mind.going.on && m.once) {
      if (m.once(s)) mind.going.begun = true;
      else if (mind.going.begun) continue;
    }
    if (mind.going.on) return m.control(s);
  }
  return null;
}
// a punch of a combination, to the body? (the head's dice for it; and the punch after a blocked one has been thrown)
export function bodyChance(s) {
  if (s.iq < BODY.least || s.t - s.mem.bodyAt <= BODY.after) return 0;
  if (s.mem.blocked && s.t - s.mem.blocked.at <= BODY.within) return BODY.blocked;
  return Math.min(1, (BODY.base + BODY.iq * s.iq) * (s.guarded ? BODY.guarded : 1) * (s.plan === 'pressure' ? BODY.pressure : 1));
}
export function bodyOf(s) {
  if (!(BODY.ready || s.mind.rehearse)) return false;
  const p = bodyChance(s);
  s.mem.blocked = null;
  return p >= 1 || (p > 0 && s.roll() < p);
}

/* ---- the techniques (docs/moves-plan-5.md §4.0's table, in its order) */

const CLEAN = ['4m', '5m'];
const straight = s => s.head && (s.punch === 'jab' || s.punch === 'straight');
// (an event of his, since he picked the technique and within so many seconds)
const since = (s, e, within) => !!e && !!s.used && e.at >= s.used.at && s.t - e.at <= within;

define('pullCounter', {
  name: '풀백 3형제', section: '§3.8', open: LEVELS, as: 'pull', standard: lv => lv.grade >= 3, ready: true,
  // a jab or a straight at his head from 0.9 m or further: swayed back (half of his slips), as its trunk turns
  answer: { of: 'slip', share: 0.5, once: true, when: s => straight(s) && s.far >= 0.9, control: s => (s.soon ? { pull: true, tech: 'pullCounter' } : {}) },
  /* the punch gone by him in the sway, while he is still in it or has only just come out of it (the bout's grace: 0.1 s): out of
     anything else, a power punch is not the pull counter */
  opening: s =>
    s.used && s.used.id === 'pullCounter' && since(s, s.mem.by, 0.3) && (s.me.action ? s.me.action.name === 'pull' : !!s.me.lastEvade && s.me.lastEvade.name === 'pull' && s.me.lastEvade.endedAt !== null && s.t - s.me.lastEvade.endedAt <= 0.1)
      ? 'pullCounter:' + s.mem.by.at
      : null,
  /* (built, stage D: anim/evade.mjs PULLED, game/bout.mjs: out of the sway the press is the straight, the liver hook for the
     body, or the rear hook by name, at every grade, wound up as far as the grade's sway winds it and waiting for him to come
     back in) ② the rear hook if the other man has come in inside 0.85 m; ① else to the body by his body dice (a guard held
     up, the pressure plan: bodyChance); ③ else the straight (the commonest) */
  counter: s =>
    s.far < 0.85 ? { power: 'hookR', tech: 'pullCounter' } : Object.assign({ power: true, tech: 'pullCounter' }, s.roll() < bodyChance(s) ? { body: true } : {})
});

/* The wave's way round and how far (docs/wave-rework-plan.md §5.2, §7.2; docs/bearing-system-plan.md §6.2-6.3). The ways
   that are open: the ropes not within WAVE.rope ahead of him that way (as the bout ends a wave: anim/wave.mjs waveBlocked);
   both open, the way his feet already go round him (s.side, his head's dice of the moment: -1 of [-1, 0, 0, 1], so his back
   first three times in four, round to the other man's rear hand) and otherwise the other. Cells: out of a corner (the ropes
   within `corner` metres on both sides of the ring) four, along the ropes (within `corner` behind him) three, and otherwise
   two (a legend two to four: his own dice, thrown from which man he is and how many rests he has had, so the bout's dice
   roll as they did). -> +1, -1, or 0 (neither is open) */
const WAVE_PICK = { corner: 0.8, cells: [2, 4] };
const openWay = (s, way) => {
  const dx = s.him.x - s.me.x,
    dz = s.him.z - s.me.z,
    d = Math.hypot(dx, dz) || 1,
    x = s.me.x + (dz / d) * way * WAVE.rope,
    z = s.me.z + (-dx / d) * way * WAVE.rope;
  return Math.abs(x) <= RING.half && Math.abs(z) <= RING.half;
};
export function waveSide(s) {
  const plus = openWay(s, 1),
    minus = openWay(s, -1);
  return plus && minus ? (s.side === -1 ? -1 : 1) : plus ? 1 : minus ? -1 : 0;
}
export function waveCells(s) {
  const near = v => RING.half - Math.abs(v) < WAVE_PICK.corner;
  if (near(s.me.x) && near(s.me.z)) return 4;
  if (s.ropes < WAVE_PICK.corner) return 3;
  if (gradeOf(s.me.skills, 'wave').grade !== 5) return WAVE_PICK.cells[0];
  const r = dice(s.who * 7919 + s.mind.rests * 104729 + 17)();
  return WAVE_PICK.cells[0] + Math.floor(r * (WAVE_PICK.cells[1] - WAVE_PICK.cells[0] + 1));
}
define('wave', {
  name: '파도', section: '§4.1', open: CLEAN, ready: true,
  /* (built by stage E and again by stage S: anim/wave.mjs; the bout lets a man into it who carries it and whose grade has
     one: bout.mjs wavesAt) wanting to be off at 1.3 m or more (defend, breathe, or tired), or the ropes at his back, with a
     way round that is open; the jab plan, in half his rests between combinations, and only while he rests (the wave holds
     him off at 1.55-1.85 m, out of reach of starting one). Once a rest: so many cells round, and then the rest of it on his
     own feet */
  move: {
    when: s => (s.range >= 1.3 || (s.plan === 'jab' && s.resting) || s.ropes < WAVE_PICK.corner) && waveSide(s) !== 0,
    chance: s => (s.range >= 1.3 || s.ropes < WAVE_PICK.corner ? 1 : 0.5),
    once: s => !!s.me.wave,
    control: s => ({ away: 'wave', side: waveSide(s), cells: waveCells(s) })
  }
});

define('parryDown', {
  name: '다운패링 카운터', section: '§4.2', open: CLEAN, ready: true,
  // a jab at his head within reach (a legend's: a straight too): the guard put up as a parry's is (60% of his parries)
  answer: { of: 'parry', share: 0.6, when: s => s.inReach && s.head && (s.punch === 'jab' || (s.punch === 'straight' && gradeOf(s.me.skills, 'parryDown').grade === 5)), control: s => ({ cover: s.soon, tech: 'parryDown' }) },
  /* (built: anim/clean.mjs, the bout's f.pat. Pressed down, the bout opens him as a parry does, and a power punch in that
     opening is the down parry's counter, from the hand that pressed it: a 4명's cross, a legend's jab and the cross after it) */
  counter: () => ({ power: true, tech: 'parryDown' })
});

define('blockFire', {
  name: '블록 & 파이어', section: '§4.3', open: CLEAN, ready: true,
  /* (built, stage G1: game/bout.mjs fired, anim/clean.mjs fireBody, skill.mjs fire) a hook to his body met by his elbow or
     forearm with his guard up (§3.4): the arm that blocked it fires, within 0.25 s (his grade's fire.within), as a counter:
     off the rear elbow the uppercut (the inside one inside 0.74 m), off the lead elbow the lead hook; a legend's other hand's
     hook follows it, the bout's */
  opening: s => {
    const k = s.mem.kept;
    return k && LOW[k.name] === 'hook' && (k.part === 'elbow' || k.part === 'forearm') && s.t - k.at <= 0.25 ? 'blockFire:' + k.at : null;
  },
  counter: () => ({ power: true, tech: 'blockFire' })
});

// (metres to the ropes the way the other man's lead hand is, under which the shift is not picked)
export const SHIFT_ROPES = 1.05;
define('shift', {
  name: '타이슨 시프트', section: '§4.4', open: CLEAN, ready: true,
  /* (built, stage G2, built again in stage S: game/bout.mjs f.shift, anim/shift.mjs, skill.mjs shift, moves.mjs shiftHook;
     docs/shift-rework-plan.md. One press meant as it is all of it: the rear hand's straight, the feet round the other man two
     cells to his lead-hand side and the stance changed over, down low, the body hook and the uppercut the bout presses, and
     back round into his own stance; out of the shell, the crouch is there already) */
  /* at 0.9-1.05 m with his breath (45%) for it, the other man rocked, covered up, or near the ropes (not those the way his lead
     hand is): the shift, as one press; never with the ropes within 1.05 m the way the other man's lead hand is, where it would
     take him (the plan's §7: he would stand 0.76 m round there, and the ropes take the speed out of his feet from 0.25 m) */
  combination: {
    when: s => s.far >= 0.9 && s.far <= 1.05 && s.breath >= 0.45 && s.leadRopes >= SHIFT_ROPES && (s.rocked || s.guarded || (s.hisRopes < 1.2 && !s.ropesLead)),
    weight: s => (0.15 + 0.35 * s.iq) * (s.plan === 'pressure' || s.plan === 'allin' ? 1.5 : 1),
    burst: () => [{ power: true, tech: 'shift', next: 0.3 }]
  }
});

define('shell', {
  name: '피커부 셸', section: '§4.5', open: CLEAN, ready: true,
  /* (built, stage G1: game/bout.mjs f.shell, anim/clean.mjs shellBody, skill.mjs shell. Crouched behind it his gloves and
     forearms are in the way of every punch but the uppercut; the counter is the lead hook out of the crouch and the rear body
     uppercut after it, the bout's) */
  // a jab or a straight at his head, his breath at half or more: crouched behind his guard (30% of his guards), 0.6-1.2 s
  answer: {
    of: 'guard', share: 0.3, when: s => straight(s) && s.breath >= 0.5,
    control: () => ({ cover: true, tech: 'shell' }), hold: s => 0.6 + 0.6 * s.roll(), held: s => ({ cover: !s.me.action, tech: 'shell' })
  },
  // the punch gone over him or into his gloves, within 0.25 s
  opening: s => {
    if (!s.used || s.used.id !== 'shell') return null;
    const e = [s.mem.by, s.mem.kept].find(e => since(s, e, 0.25));
    return e ? 'shell:' + e.at : null;
  },
  /* the hook and the body uppercut out of the crouch; or, carrying it, the shift by its own chance (out of the crouch: stage
     G2), the ropes not where it would take him and with breath (30%) for it (docs/shift-rework-plan.md §7) */
  counter: s => (offered(s, 'shift') && s.leadRopes >= SHIFT_ROPES && s.breath >= 0.3 && s.roll() < TECHNIQUES.shift.combination.weight(s) ? { power: true, tech: 'shift' } : { power: true, tech: 'shell' })
});

define('crossArm', {
  name: '크로스암 가드', section: '§4A.8', open: ['3', '4m', '4a', '5m', '5a'], as: 'cover', standard: lv => lv.grade >= 4 && lv.side === 'a', ready: true,
  /* no dice: carried, his guard is this shape whenever it is up (game/bout.mjs crossOf: has(f, 'crossArm') and his grade's
     skill.mjs CROSS; the shape, anim/show.mjs crossGuard) */
  /* (stage H2, §4A.6) a punch to his body taken on its arms (or its lead glove, across his belly) with it up, within 0.3 s and
     not hit since: the bout marks it (f.crossed) only where his grade's guard opens a counter (skill.mjs CROSS counter: from 4) */
  opening: s => (s.me.crossed && s.t - s.me.crossed.at <= 0.3 ? 'crossArm:' + s.me.crossed.at : null),
  // the rear hand set at his chin: the rear uppercut (the inside one right up close), or from further off the short overhand
  counter: () => ({ power: true, tech: 'crossArm' })
});

// (the rear hook out of a roll, or right up close, centre to centre, the rear uppercut: §4A.7)
const ROLLED = { inside: 0.74 };
define('rollCounter', {
  name: '숄더 롤 & 카운터', section: '§4A.7', open: ['4m', '4a', '5m', '5a'], ready: true,
  /* (the roll, stage H1: the guard put up meant as rollCounter rolls, game/bout.mjs rollFor, anim/show.mjs shoulderRoll; the
     counter, stage H2: a power press meant as rollCounter while the arm he rolled off his shoulder is held out there is the
     rear hook (moves.mjs hookR; the rear uppercut right up close, §4A.7: inside 0.74 m), wound up by the roll as far as his
     grade's (skill.mjs ROLL counter: 4 0.7, 5 all of it), waiting for his weight to come forward first, and a counter; out of
     a roll that rolled nothing, the press is the plain punch it names) */
  /* a straight at his head within reach: the guard up as a parry's, and rolled (60% of his parries). Rolled as its legs drive:
     its trunk fires too late for a roll to be turning as it lands (it makes the punch miss instead), stage H1's measure */
  answer: { of: 'parry', share: 0.6, when: s => s.inReach && s.head && s.punch === 'straight', control: s => (s.coming.chain.on[0] ? { cover: true, tech: 'rollCounter' } : {}) },
  // rolled: the straight met his lead shoulder as it rolled (stage H1's block: part 'shoulder', roll: true)
  opening: s => (s.used && s.used.id === 'rollCounter' && since(s, s.mem.kept, 0.3) && s.mem.kept.roll ? 'rollCounter:' + s.mem.kept.at : null),
  counter: s => ({ power: s.far < ROLLED.inside ? 'upperIn' : 'hookR', tech: 'rollCounter' })
});

/* the cross counter (docs/cross-counter-plan.md; stage Y): a power press meant as it, standing in his guard, at a jab coming at
   his head from 0.88 to 1.16 m, is the rear straight thrown over the jab, the head off inside it in the same movement (game/
   bout.mjs CROSSING, anim/over.mjs, moves.mjs crossOver); anywhere else the press is the power punch it would have been. Built
   in stage Y1, its motion and its rules; the head's picking it (an answer to a jab it has read, a share of the slip's) is stage
   Y2's, and until then nothing picks it (not ready). Opened from a pro up, in no default loadout (§0.3 (2): `open`, and no
   `standard`, is the user's answer to who carries it) */
define('crossCounter', { name: '크로스 카운터', section: 'cross-counter-plan', open: ['3', '4m', '4a', '5m', '5a'], as: 'cross', cost: 1, ready: false });

/* the leaping hook (docs/leaping-hook.md §3; anim/leap.mjs, game/bout.mjs f.leap, skill.mjs leap, moves.mjs leapHook): from
   outside his jab's reach, his grade's band of it (skill.mjs leap.from), down into the knees and out of them forward off the
   canvas, the lead hook let go of by the last push. A pro's (he steps in, his rear foot kicking off as his lead one comes
   down), the great ones' and the legends',
   clean and dirty; in nobody's loadout unless asked for. His head picks it going in (enter), in place of walking in to start a
   combination: the other man backing straight off, near his ropes, just missed with a punch of his, holding his guard up out
   there, or rocked; weighed by his sense and his corner's plan, and by which of those it is (the most it is). A great one and a
   legend may throw a power punch after it, out of the knees he lands on (game/bout.mjs loadOf), iq x 0.6 of the time. A
   legend also goes in under a jab coming at his head from out there, as its legs drive: a fifth of his slips. */
const PLAN_K = { pressure: 1.5, allin: 1.5, steady: 1, jab: 0.6, counter: 0.6, defend: 0, breathe: 0 };
const LEAPING = { backing: [0.5, 1.3], ropes: [1.0, 1.5], by: [0.4, 1.6], guarded: 1.0, rocked: 1.5, breath: 0.4, after: 0.6 };
// (within so many seconds: not since he picked a technique, as `since` is)
const within = (s, e, t) => !!e && s.t - e.at <= t;
// (the distance his grade goes in from, centre to centre)
const inBand = s => {
  const lv = gradeOf(s.me.skills, 'leapHook').leap;
  return !!lv && s.far >= lv.from[0] && s.far <= lv.from[1];
};
// (the most of what it is in: backing off, near his ropes, just missed, his guard up out there, rocked)
const condition = s => Math.max(s.backing >= LEAPING.backing[0] ? LEAPING.backing[1] : 0, s.hisRopes < LEAPING.ropes[0] ? LEAPING.ropes[1] : 0, within(s, s.mem.by, LEAPING.by[0]) ? LEAPING.by[1] : 0, s.guarded ? LEAPING.guarded : 0, s.rocked ? LEAPING.rocked : 0);
define('leapHook', {
  name: '도약 훅', section: 'leaping-hook.md', open: ['3', '4m', '4a', '5m', '5a'], as: 'hook', ready: true,
  enter: {
    when: s => inBand(s) && s.breath >= LEAPING.breath && !s.coming && condition(s) > 0,
    weight: s => Math.min(1, (0.08 + 0.22 * s.iq) * (s.plan ? PLAN_K[s.plan] ?? 1 : 1) * condition(s)),
    control: () => ({ power: 'leapHook', tech: 'leapHook' }),
    // (and out of the knees he lands on, a power punch: a great one's and a legend's, by his sense)
    after: s => (gradeOf(s.me.skills, 'leapHook').grade >= 4 && s.roll() < s.iq * LEAPING.after ? ['power'] : [])
  },
  // (a legend's: under a jab coming at his head from out there, as its legs drive; a fifth of his slips)
  answer: {
    of: 'slip', share: 0.2, once: true,
    when: s => gradeOf(s.me.skills, 'leapHook').grade === 5 && s.head && s.punch === 'jab' && s.far >= 1.15 && s.far <= 1.38 && s.breath >= LEAPING.breath,
    control: s => (s.coming.chain.on[0] && !s.me.leap ? { power: 'leapHook', tech: 'leapHook' } : {})
  }
});
