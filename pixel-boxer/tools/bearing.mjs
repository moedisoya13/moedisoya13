#!/usr/bin/env node
/* The eight bearings, measured (docs/bearing-system-plan.md §2, §5, §9.2; the cells and bands: src/game/bearing.mjs): what
   every move that takes a man round the other does today, in cells, each fought the way the catalogue fights its card.
     node tools/bearing.mjs              each move at each grade: the degrees he went round from the line the other man faced
                                         him on as it started, and in cells (over 45), how long it took, the distance and its
                                         band at the start and the end, the bearing the other man let him get to at the most
                                         (signed: + round to his lead hand), the window (seconds that bearing was more than a
                                         cell round, past 22.5 degrees; and past 67.5, the side), and his own facing error at
                                         the most; a move that goes round and round, how many degrees a second as well
     node tools/bearing.mjs --reface     how long a man standing (or with his guard up, just pressing a straight or a jab, or
                                         stunned for 0.5 s) takes to face again a man put suddenly 45, 90, 135 or 180 degrees
                                         round him: to within a cell (22.5) and to within 5 degrees, grade by grade
     node tools/bearing.mjs --worth [--step 7.5] [--levels 3,4m,5m]
                                         what each bearing is worth with nobody turning (the bout's turnRate held at 0): his
                                         punch at a man standing there (5.1), and that man's punch at him, his guard up (5.2);
                                         every 22.5 degrees and pros on both sides unless told otherwise
     node tools/bearing.mjs --walk       walking round him with the stick all the way: every grade, at 1.0 and 1.25 m, the
                                         guard down and up: how fast round (m/s, degrees a second, seconds a cell), degrees a
                                         step, and how far round the other man let him get
     node tools/bearing.mjs --shift      the Tyson shift's cards (docs/shift-rework-plan.md §9), frame by frame: seconds after
                                         the press, his centre round the other man (degrees from the line he faced him on,
                                         metres), both balls in the other man's frame (round to his lead hand, ahead of him)
                                         and whether each is down or up, how far apart, how much of his leg each hip-to-ankle
                                         uses, how far his centre of mass is outside his feet, hips and head height, his own
                                         facing error, the bearing the other man has let him keep, and each event
     node tools/bearing.mjs --windows    the shift at each grade against each grade, the straight landed (his guard up after
                                         it, or kept down) or blocked: the bearing the other man has let him keep as ③ comes
                                         down, as the body hook gets there and as the uppercut does, and the seconds past ③ he
                                         keeps a side cell (67.5) and a cell (22.5) round (the plan's §4.4, measured)
     node tools/bearing.mjs --wave       the wave (docs/wave-rework-plan.md §8.2), each grade that has it, each way round (his
                                         back first, and turned the other way: mirrored) and two, three and four cells: his
                                         body side on (the shoulder line against the line to the other man, the hips, the chest,
                                         the neck, the face, the hands under his guard), his feet (when and which comes down,
                                         the step along the way he goes, the half beats long over short, the frames both feet
                                         are off together and how high, how far the near ball is nearer the other man than the
                                         far one, how far a planted foot slides, the longest half step, the most of a leg used),
                                         how fast round (m/s, degrees a second, seconds a cell), where and when he stops and is
                                         square again, his centre of mass (up and down in g, frames outside his feet); and the
                                         slick back's card (the step jab: what came of it, by how much, and how much of his speed
                                         he kept)
     node tools/bearing.mjs --write      the moves (with each path), the refacing times and the worth (every 22.5 degrees,
                                         pros), written to src/bearing.data.mjs, which the catalogue draws from (the shift's
                                         path as it was before stage S, BEARING.before.shift, is kept as it is)
     node tools/bearing.mjs --json       everything, as JSON
   Every number is the bout's: a fixed step of a sixtieth of a second, the same script the same bout every time. Seconds are
   on the bout's clock (a moment held at a blow is not counted). */
import { writeFileSync } from 'node:fs';
import { step, createBout, settle, RULES } from '../src/game/bout.mjs';
import * as M from '../src/rig/m3.mjs';
import { freshBout, drive, HOME } from '../src/footwork.mjs';
import { FOOTWORK, ENTRY, WAVING, SHIFTING, SHIFT_ROWS, walkRound, WALK_HOLD } from '../src/ladder.mjs';
import { LEVELS, LEVEL } from '../src/anim/skill.mjs';
import { toWorld } from '../src/anim/pose.mjs';
import { sole, UP, DOWN } from '../src/measure.mjs';
import { measure as audited, outsideSupport } from '../src/audit.mjs';
import { roundOf } from '../src/anim/shift.mjs';
import { BEARING } from '../src/bearing.data.mjs';

/* (the shift's path at each grade as it was before stage S re-built it (docs/shift-rework-plan.md §10): frozen once, from
   src/bearing.data.mjs as it was, and kept as it is every time the data is written again; the catalogue draws "before" from
   it) */
const BEARING_BEFORE = BEARING.before || {
  shift: Object.fromEntries(Object.entries(BEARING.moves.shift.levels).map(([lv, m]) => [lv, { turned: m.turned, cells: m.cells, time: m.time, d: m.d, peak: m.peak, window: m.window, side: m.side, path: m.path, feet: m.feet, mark: m.mark }]))
};
import { createTracker, track, begin, bearingOf, cellOf, bandOf, BANDS } from '../src/game/bearing.mjs';

const DT = 1 / 60,
  DEG = 180 / Math.PI;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const r1 = x => Math.round(x * 10) / 10,
  r2 = x => Math.round(x * 100) / 100,
  r3 = x => Math.round(x * 1000) / 1000;

/* ---- the moves: each a card's script, which man goes round which, and the step it starts and ends on. ctx: { bout, a (the man
   going round), b (the other), t (the loop's clock), events, tick, own (what the row keeps) }. `mark`: the moment its numbers
   are taken at, if not the end (the shift: as the step comes down); `tail`: seconds after the end that are still watched (the
   other man still turning). `rate`: a move that goes round and round, measured in degrees a second (from `skip` seconds in). */
const byId = id => [...FOOTWORK, ...ENTRY, ...WAVING, ...SHIFTING].find(e => e.id === id);
const doing = (name, ctx) => !!ctx.a.action && ctx.a.action.name === name;
const actionRow = (id, name, en) => ({
  id,
  name,
  en,
  levels: LEVELS,
  entry: lv => byId(`${id}@${lv}`),
  start: ctx => doing(id, ctx),
  end: ctx => !doing(id, ctx)
});
export const ROWS = [
  {
    id: 'side',
    name: '사이드 스텝',
    en: 'Lateral step',
    levels: LEVELS,
    entry: lv => byId(`side@${lv}`),
    // (the script asks for a place 0.5 m to his right at 0.2 s: done once he is there and has stopped)
    start: ctx => ctx.t >= 0.2 - 1e-9,
    end: ctx => Math.hypot(ctx.a.z - 0.5, ctx.a.x) < 0.03 && Math.hypot(ctx.a.x - ctx.a.px, ctx.a.z - ctx.a.pz) / DT < 0.1,
    tail: 0.4
  },
  {
    id: 'circle',
    name: '서클링',
    en: 'Circling',
    levels: LEVELS,
    entry: lv => byId(`circle@${lv}`),
    // (the script takes him round to 43 degrees and back over five seconds: the first quarter, out to the far end)
    start: () => true,
    end: ctx => ctx.t >= 1.25 - 1e-9,
    time: 'end',
    tail: 0.3
  },
  {
    id: 'walk',
    name: '걸어서 돌기',
    en: 'Walking round him',
    levels: LEVELS,
    entry: lv => walkRound(lv),
    start: ctx => ctx.t >= WALK_HOLD[0] - 1e-9,
    end: ctx => ctx.t >= WALK_HOLD[1] - 1e-9,
    tail: 0.5,
    rate: { skip: 0.3 }
  },
  {
    id: 'dashSide',
    name: '측면 대시',
    en: 'Dash to the side',
    levels: LEVELS,
    entry: lv => byId(`dashSide@${lv}`),
    start: ctx => ctx.events.some(e => e.type === 'dash' && e.who === 0),
    end: ctx => !doing('dash', ctx),
    tail: 0.5
  },
  {
    id: 'turn',
    name: '따라 돌기',
    en: 'Turning to face',
    levels: LEVELS,
    entry: lv => byId(`turn@${lv}`),
    // (here the other man goes round him, and it is his facing that is measured: the bearing the other man gets to is his error)
    mover: 1,
    start: () => true,
    end: ctx => ctx.t >= 5 - 1e-9,
    time: 'end',
    tail: 0
  },
  actionRow('hopPivot', '피봇 아웃', 'Pivot out'),
  actionRow('hopCircle', '서클 아웃', 'Circle out'),
  actionRow('duckIn', '더킹 대시', 'Duck in'),
  {
    id: 'shift',
    name: '타이슨 시프트',
    en: 'The Tyson shift',
    levels: ['4m', '5m'],
    entry: lv => byId(`shift@${lv}`),
    start: ctx => ctx.events.some(e => e.type === 'shift' && e.who === 0),
    /* (its numbers as ③ comes down, the third of its three movements (docs/shift-rework-plan.md §9), and how far round he was
       as each of ①, ② and ③ came down; it is over once he is back in his stance) */
    mark: ctx => !!ctx.a.shift && ctx.a.shift.moves[2].down,
    marks: [0, 1, 2].map(i => ctx => !!ctx.a.shift && ctx.a.shift.moves[i].down),
    end: ctx => !ctx.a.shift,
    tail: 0.3
  },
  // (the wave: its numbers as he stops, so many cells round (anim/wave.mjs); how fast, fitted from half a second in to a fifth
  // of a second before he stops)
  ...['wave', 'slick', 'waveOther', 'waveCorner'].map(id => ({
    id,
    name: { wave: '파도', slick: '파도 · 슬릭백', waveOther: '파도 · 반대쪽', waveCorner: '파도 · 코너에서' }[id],
    en: { wave: 'The wave', slick: 'The wave, slick back', waveOther: 'The wave, the other way', waveCorner: 'The wave, out of the corner' }[id],
    levels: ['4m', '5m'],
    entry: lv => byId(`${id}@${lv}`),
    start: ctx => doing('wave', ctx),
    mark: ctx => !!ctx.a.wave && ctx.a.wave.stopped !== null,
    end: ctx => !doing('wave', ctx),
    tail: 0.3,
    rate: { skip: 0.5, mark: 0.2 }
  }))
];

/* One move at one grade, fought as the catalogue fights the card (the other man kept standing; the boxer too). -> the numbers
   (see the head of this file) and what was seen: the man's centre in the frame of the line the other man faced him on as it
   started ([t, x, y]: x metres round to that man's lead hand, y ahead of him), where each of his feet came down, and which way
   the other man was facing ([t, degrees off that line, + to his left]). */
export function measure(row, lv) {
  const entry = row.entry(lv),
    mover = row.mover || 0,
    bout = freshBout(entry),
    a = bout.fighters[mover],
    b = bout.fighters[1 - mover],
    tr = createTracker(),
    loop = Math.round(entry.loop / DT),
    seen = [],
    feet = [],
    up = { Left: false, Right: false };
  let mv = null,
    started = null,
    marked = null,
    ended = null,
    line = 0;
  const marks = (row.marks || []).map(() => null);
  const frame = (x, z) => {
    // (a point on the canvas in the frame of the line he faced: round to his lead hand, ahead of him)
    const dx = x - b.x,
      dz = z - b.z;
    return [dx * Math.cos(line) - dz * Math.sin(line), dx * Math.sin(line) + dz * Math.cos(line)];
  };
  const snap = () => ({ t: bout.t - started, turned: mv.turned, d: Math.hypot(a.x - b.x, a.z - b.z), peak: mv.peak, window: mv.window, side: mv.side, error: mv.error });
  for (let tick = 0; tick < loop; tick++) {
    const t = ((tick + 1) % loop) * DT;
    step(bout, drive(entry, bout, tick * DT, DT), DT);
    bout.fighters[1].hp = 1000;
    if (!entry.hurt) bout.fighters[0].hp = Math.max(bout.fighters[0].hp, 1000);
    track(tr, bout);
    const ctx = { bout, a, b, t: t || entry.loop, tick, events: bout.events };
    if (!mv && row.start(ctx)) (mv = begin(tr, bout, mover)), (started = bout.t), (line = b.yaw);
    if (!mv) continue;
    if (!marked && row.mark && row.mark(ctx)) marked = snap();
    (row.marks || []).forEach((m, i) => !marks[i] && m(ctx) && (marks[i] = snap()));
    if (!ended && bout.t - started > 1e-9 && row.end(ctx)) ended = snap();
    const [x, y] = frame(a.x, a.z);
    seen.push([bout.t - started, x, y, wrap(b.yaw - line) * DEG, mv.turned]);
    // (a foot that has left the canvas and comes back down on it: where its ball came down)
    for (const side of ['Left', 'Right']) {
      const h = sole(a.pose.at, side);
      if (h > UP) up[side] = true;
      else if (up[side] && h < DOWN) {
        up[side] = false;
        const p = toWorld(a.place, a.pose.at[side + 'ToeBase'], a.pose.stretch);
        feet.push([bout.t - started, ...frame(p[0], p[2]), side === 'Left' ? 'L' : 'R']);
      }
    }
    if (ended && bout.t - started >= ended.t + (row.tail || 0) - 1e-9) break;
  }
  if (!mv) throw new Error(`${row.id}@${lv}: the move never started`);
  if (!ended) ended = snap();
  const after = snap(),
    at = marked || ended,
    going = seen.filter(s => s[0] <= at.t + 1e-9),
    // (how long it took him there: until he was within a degree of where its numbers are taken; or the whole of it)
    there = row.time === 'end' || row.rate ? at.t : (going.find(s => Math.abs(s[4] - at.turned) < 1) || going[going.length - 1])[0],
    out = {
      id: row.id,
      level: lv,
      turned: r1(at.turned),
      cells: r2(at.turned / 45),
      most: r1(seen.filter(s => s[0] <= ended.t + 1e-9).reduce((m, s) => (Math.abs(s[4]) > Math.abs(m) ? s[4] : m), 0)),
      time: r3(there),
      over: r3(ended.t),
      d: [r2(mv.from.d), r2(at.d)],
      band: [bandOf(mv.from.d), bandOf(at.d)],
      peak: r1(after.peak),
      window: r2(after.window),
      side: r2(after.side),
      error: r1(after.error),
      end: r1(seen[seen.length - 1][3])
    };
  // (round and round: degrees a second, fitted from `skip` seconds in to the end, and the fastest over a tenth of a second)
  const un = seen.filter(s => s[0] <= ended.t + 1e-9).map(s => [s[0], s[4]]);
  if (row.rate) {
    const fit = un.filter(([t]) => t >= row.rate.skip && (row.rate.mark === undefined || !marked || t <= marked.t - row.rate.mark + 1e-9)),
      n = fit.length,
      mt = fit.reduce((s, p) => s + p[0], 0) / n,
      ma = fit.reduce((s, p) => s + p[1], 0) / n,
      slope = fit.reduce((s, p) => s + (p[0] - mt) * (p[1] - ma), 0) / fit.reduce((s, p) => s + (p[0] - mt) ** 2, 0);
    out.rate = r1(slope);
    out.perCell = r2(45 / Math.abs(slope));
    out.speed = r2((Math.abs(slope) / DEG) * mv.from.d);
  }
  let fastest = 0;
  for (let i = 6; i < un.length; i++) fastest = Math.max(fastest, Math.abs(un[i][1] - un[i - 6][1]) / (un[i][0] - un[i - 6][0] || 1));
  out.fastest = Math.round(fastest);
  out.steps = feet.filter(f => f[0] <= ended.t + 1e-9).length;
  if (row.marks) out.marks = marks.map(m => (m ? [r3(m.t), r1(m.turned), r2(m.d)] : null));
  return Object.assign(out, { seen, feet, mark: r3(at.t) });
}

export const table = (rows = ROWS) => rows.flatMap(row => row.levels.map(lv => measure(row, lv)));

/* ---- facing again: a man standing in his guard, the other man put down suddenly `beta` degrees round him (+: to his lead hand)
   at 1.25 m, and how long until the other man is back within a cell of his front (22.5 degrees) and within 5. state: 'stand',
   'guard' (his guard held up), 'cross' or 'jab' (pressed on that step), 'stun' (stunned 0.5 s, as an 85 N·s blow does). */
export const STATES = ['stand', 'guard', 'cross', 'jab', 'stun'];
export function reface(lv, state, beta) {
  const entry = { id: 'reface', loop: 9, me: () => HOME, setup: b => (b.fighters[0].skills = { all: lv }) },
    bout = freshBout(entry),
    [f, other] = bout.fighters,
    controls = () => [{ move: [0, 0], cover: state === 'guard' }, { move: [0, 0] }];
  // (stood a while first, in front of each other, so his feet and his guard are settled)
  for (let i = 0; i < 36; i++) step(bout, controls(), DT), (other.hp = f.hp = 1000);
  const th = f.yaw + (beta * Math.PI) / 180;
  other.x = f.x + 1.25 * Math.sin(th);
  other.z = f.z + 1.25 * Math.cos(th);
  other.yaw = Math.atan2(f.x - other.x, f.z - other.z);
  if (state === 'stun') f.stun = 0.5;
  const t0 = bout.t,
    out = { cell: null, five: null };
  for (let i = 0; i < 180 && out.five === null; i++) {
    const c = controls();
    if (i === 0 && state === 'cross') c[0].power = true;
    if (i === 0 && state === 'jab') c[0].jab = true;
    step(bout, c, DT);
    other.hp = f.hp = 1000;
    const off = Math.abs(bearingOf(other, f));
    if (out.cell === null && off < 22.5) out.cell = r2(bout.t - t0);
    if (off < 5) out.five = r2(bout.t - t0);
  }
  return out;
}
export const refaceTable = (levels = LEVELS, states = STATES, angles = [45, 90, 135, 180]) =>
  Object.fromEntries(states.map(s => [s, Object.fromEntries(levels.map(lv => [lv, Object.fromEntries(angles.map(be => [be, reface(lv, s, be)]))]))]));

/* ---- what a bearing is worth, with nobody turning (§5): the bout's turnRate held at 0 while it is fought. by 'him': the man
   whose frame it is throws `punch` at a man standing `beta` degrees round him (5.1: does it reach him?); by 'me': the man
   standing there throws it at him, his guard up (5.2: does it get past it?). Each from the punch's own distance, pros on both
   sides (or `level`). -> { type: hit | graze | block | whiff | none, J, part, margin } */
export const WORTH_PUNCHES = ['jab', 'cross', 'hook', 'upper', 'hookR', 'hookBody', 'crossBody'];
export const WORTH_RANGE = { jab: 0.95, cross: 0.95, hook: 0.85, upper: 0.8, hookR: 0.8, hookBody: 0.76, crossBody: 0.95 };
export function worth(punch, by, beta, o = {}) {
  const level = o.level || '3',
    bout = createBout(7, { skills: [{ all: level }, { all: level }] }),
    // (the man throwing is the first; the man whose frame it is stands at the middle facing +x)
    [thrower, target] = bout.fighters,
    frameMan = by === 'him' ? thrower : target,
    other = by === 'him' ? target : thrower,
    psi = Math.PI / 2,
    th = psi + (beta * Math.PI) / 180,
    d = WORTH_RANGE[punch];
  frameMan.x = 0;
  frameMan.z = 0;
  frameMan.yaw = psi;
  other.x = d * Math.sin(th);
  other.z = d * Math.cos(th);
  other.yaw = Math.atan2(-other.x, -other.z);
  for (const f of bout.fighters) f.stands = true;
  settle(bout);
  const turn = RULES.turnRate;
  RULES.turnRate = 0;
  try {
    for (let i = 0; i < 100; i++) {
      const c = [{ move: [0, 0] }, { move: [0, 0], cover: by === 'me' }];
      if (i === 30) punch === 'jab' ? (c[0].jab = true) : (c[0].power = punch);
      step(bout, c, DT);
      for (const f of bout.fighters) f.hp = 1000;
      const e = bout.events.find(e => e.who === 0 && ['hit', 'graze', 'block', 'whiff'].includes(e.type));
      if (e) return { type: e.type, J: e.J === undefined ? null : r1(e.J), part: e.part || null, margin: e.margin === undefined ? null : r3(e.margin) };
    }
    return { type: 'none', J: null, part: null, margin: null };
  } finally {
    RULES.turnRate = turn;
  }
}
export function worthTable(o = {}) {
  const stepDeg = o.step || 22.5,
    angles = [];
  for (let be = -180 + stepDeg; be <= 180 + 1e-9; be += stepDeg) angles.push(r1(be));
  // (each level: the bearings, and for each of the two, each punch's outcome at each of them, in that order)
  return Object.fromEntries((o.levels || ['3']).map(lv => [lv, Object.assign({ angles }, Object.fromEntries(['him', 'me'].map(by => [by, Object.fromEntries(WORTH_PUNCHES.map(p => [p, angles.map(be => worth(p, by, be, { level: lv }))]))])))]));
}

/* ---- the Tyson shift, frame by frame (docs/shift-rework-plan.md §3.3, §9): a card fought as the catalogue fights it, from
   the press until he is back in his stance. -> [{ t, beta, d, feet: { L: [x, y, down], R }, apart, leg: { L, R }, out, hips,
   head, error, held, events }]: beta and d his centre round the other man where he is now, from the line he faced him on as
   it started; feet in that line's frame (x round to his lead hand, y ahead of him); leg: metres hip to ankle; out: cm his
   centre of mass is outside his feet (src/audit.mjs outsideSupport) */
export function shiftFrames(entry) {
  const bout = freshBout(entry),
    [a, b] = bout.fighters,
    loop = Math.round(entry.loop / DT),
    out = [];
  let s0 = null;
  for (let tick = 0; tick < loop; tick++) {
    const n = bout.events.length;
    step(bout, drive(entry, bout, tick * DT, DT), DT);
    b.hp = 1000;
    a.hp = Math.max(a.hp, 50);
    const evs = bout.events.slice(n);
    if (!s0 && a.shift) s0 = { fa: a.shift.fa, right: a.shift.right, at: a.shift.at };
    if (!s0) continue;
    if (!a.shift && out.length && !out[out.length - 1].shift) break;
    const m = audited(a),
      O = [b.x, b.z],
      fr = p => {
        const d = [p[0] - O[0], p[2] - O[1]];
        return [r3(d[0] * s0.right[0] + d[1] * s0.right[1]), r3(-(d[0] * s0.fa[0] + d[1] * s0.fa[1]))];
      },
      [beta, d] = roundOf(s0, O, [a.x, a.z]),
      foot = S => [...fr(m.at[S + 'ToeBase']), sole(a.pose.at, S) < DOWN],
      L = foot('Left'),
      R = foot('Right');
    out.push({
      t: r3(bout.t - s0.at),
      shift: !!a.shift,
      beta: r1(beta),
      d: r3(d),
      feet: { L, R },
      apart: r3(Math.hypot(L[0] - R[0], L[1] - R[1])),
      leg: Object.fromEntries(['Left', 'Right'].map(S => [S[0], r3(Math.hypot(...[0, 1, 2].map(k => m.at[S + 'Leg'][k] - m.at[S + 'Foot'][k])))])),
      out: r1(outsideSupport(m.at, m.com, audited(b).at) * 100),
      hips: r3(m.at.Hips[1]),
      head: r3(m.at.head[1]),
      error: r1(Math.abs(bearingOf(b, a))),
      held: r1(bearingOf(a, b)),
      events: evs.filter(e => ['punch', 'hit', 'block', 'whiff', 'graze'].includes(e.type)).map(e => `${e.type} ${e.who} ${e.name}${e.J !== undefined ? ' ' + Math.round(e.J) : ''}${e.zone ? ' ' + e.zone : e.part ? ' ' + e.part : ''}`)
    });
  }
  return out;
}
/* ---- the shift against each grade (the plan's §4.4, measured): `lv` shifting at a man of grade `his` 1.0 m off, who stands
   there (f.stands) and takes the straight on his guard ('block'), or with it down ('bare'), or with it down and up 0.15 s after
   the press, once it has landed ('hit'). -> the bearing he keeps as ③ comes down, as the body hook gets there and as the
   uppercut does (null: it never did), how far round he is from the line as ③ comes down, and the seconds past ③ the bearing
   was past 67.5 and past 22.5 */
export const WINDOW_STATES = ['hit', 'bare', 'block'];
export function shiftWindow(lv, his, state) {
  const base = SHIFTING.find(e => e.id === `shift@${lv}`),
    at = SHIFT_ROWS.find(r => r.id === 'shift').at,
    entry = Object.assign({}, base, { hisCover: state === 'block' ? () => true : state === 'hit' ? t => t >= at + 0.15 - 1e-9 : () => false, setup: bt => (base.setup(bt), (bt.fighters[1].skills = { all: his })) }),
    bout = freshBout(entry),
    [a, b] = bout.fighters,
    o = { straight: null, third: null, turned: null, hook: null, upper: null, side: 0, cell: 0 };
  let three = false;
  for (let tick = 0; tick < Math.round(entry.loop / DT); tick++) {
    const n = bout.events.length,
      was = bout.t;
    step(bout, drive(entry, bout, tick * DT, DT), DT);
    b.hp = 1000;
    a.hp = Math.max(a.hp, 50);
    const held = bearingOf(a, b),
      dt = bout.t - was;
    for (const e of bout.events.slice(n))
      if (e.who === 0 && ['hit', 'block', 'whiff', 'graze'].includes(e.type)) {
        if (e.name === 'cross' && !o.straight) o.straight = `${e.type} ${Math.round(e.J ?? 0)}`;
        if (e.name === 'shiftHook' && o.hook === null) (o.hook = r1(held)), (o.hookBy = `${e.type} ${Math.round(e.J ?? 0)} ${e.zone || e.part || ''}`);
        if (e.name === 'upperIn' && o.upper === null) o.upper = r1(held);
      }
    if (!three && a.shift && a.shift.moves[2].down) (three = true), (o.third = r1(held)), (o.turned = r1(a.shift.turned));
    if (three && (a.shift || o.upper === null)) {
      if (Math.abs(held) > 67.5) o.side += dt;
      if (Math.abs(held) > 22.5) o.cell += dt;
    }
  }
  return Object.assign(o, { side: r2(o.side), cell: r2(o.cell) });
}
export const windowTable = (levels = ['4m', '5m'], his = LEVELS) => Object.fromEntries(levels.map(lv => [lv, Object.fromEntries(WINDOW_STATES.map(st => [st, Object.fromEntries(his.map(h => [h, shiftWindow(lv, h, st)]))]))]));

/* ---- walking round him: every grade, at 1.0 and 1.25 m, the guard down and up */
export function walk(lv, r, cover) {
  const row = Object.assign({}, ROWS.find(x => x.id === 'walk'), { entry: l => walkRound(l, { r, cover }) }),
    m = measure(row, lv);
  return { level: lv, r, cover: !!cover, speed: m.speed, rate: m.rate, perCell: m.perCell, perStep: r1(m.turned / Math.max(1, m.steps)), steps: m.steps, peak: m.peak, error: m.error, d: m.d };
}
export const walkTable = (levels = LEVELS) => levels.flatMap(lv => [1.0, 1.25].flatMap(r => [false, true].map(c => walk(lv, r, c))));

/* ---- the wave, measured (docs/wave-rework-plan.md §8.2). waveRun: a bout as the wave's card fights it (him at 1.62 m from a
   man who stands, his feet a beginner's, turning to face him; o.his: that man's skills; o.from, o.at, o.him: where), the wave
   asked from 0.3 s as { away: 'wave', side, cells } (o.hold: until when; o.inputs(t, a, b, mine, his): anything else), a frame
   a step. waveStats: what it did. */
const SOLE = (at, S) => sole(at, S);
export function waveRun(lv, o = {}) {
  const bout = createBout(7),
    [a, b] = bout.fighters,
    from = o.from ?? 1.62;
  [a.x, a.z] = o.at || [-from, 0];
  [b.x, b.z] = o.him || [0, 0];
  a.skills = { all: lv };
  a.techniques = o.techniques || ['wave'];
  b.skills = o.his || { stance: '2' };
  settle(bout);
  const frames = [],
    hold = o.hold || [0.3, o.cells ? 0.4 : Infinity];
  for (let tick = 0; tick < Math.round((o.seconds || 6) / DT); tick++) {
    const t = tick * DT,
      mine = t >= hold[0] - 1e-9 && t < hold[1] - 1e-9 ? Object.assign({ away: 'wave', side: o.side || 1 }, o.cells ? { cells: o.cells } : {}) : {},
      his = {};
    if (o.inputs) o.inputs(t, a, b, mine, his);
    step(bout, [mine, his], DT);
    a.hp = b.hp = 1000;
    const m = audited(a),
      line = Math.atan2(b.x - a.x, b.z - a.z);
    frames.push({
      t: bout.t,
      at: [a.x, a.z],
      him: [b.x, b.z],
      yaw: a.yaw,
      line,
      m,
      his: audited(b).at,
      sole: { L: SOLE(a.pose.at, 'Left'), R: SOLE(a.pose.at, 'Right') },
      action: a.action ? a.action.name : null,
      loaded: a.action && a.action.loaded ? a.action.loaded.from : null,
      wave: a.wave ? { t: a.wave.t, stopped: a.wave.stopped, turned: a.wave.turned * DEG, side: a.wave.side, mirror: a.wave.mirror, cells: a.wave.cells } : null,
      body: a.animator.wave,
      events: bout.events.map(e => ({ ...e }))
    });
  }
  return { frames, bout };
}
// (degrees, wrapped)
const wd = d => ((((d + 180) % 360) + 360) % 360) - 180;
// (where a point is round the other man, radians)
const roundAt = (p, him) => Math.atan2(p[2] - him[1], p[0] - him[0]);
export function waveStats(run, lv) {
  const F = run.frames,
    i0 = F.findIndex(f => f.action === 'wave'),
    stopI = F.findIndex(f => f.wave && f.wave.stopped !== null),
    endI = (k => (k < 0 ? F.length - 1 : k))(F.findIndex((f, i) => i > i0 && f.action !== 'wave' && !f.wave)),
    t0 = F[i0].t,
    tStop = stopI < 0 ? F[F.length - 1].t : F[stopI].t,
    // (while he goes: from 0.4 s in (turned the other way, once his feet have swapped over and he has turned: 0.2 s more) to
    // 0.2 s before he stops)
    lvw = F[i0].wave && F[i0].wave.mirror ? LEVEL[lv].wave.mirror.time + 0.2 : 0,
    run0 = F.findIndex(f => f.t >= t0 + Math.max(0.4, lvw) - 1e-9),
    run1 = F.findIndex(f => f.t >= tStop - 0.2 - 1e-9),
    span = F.slice(run0, Math.max(run0 + 1, run1)),
    guard = F.slice(Math.max(0, i0 - 8), i0),
    gY = { L: mean(guard.map(f => f.m.at.gloveLeft[1])), R: mean(guard.map(f => f.m.at.gloveRight[1])) },
    rel = (f, yaw) => wd(yaw - f.line * DEG);
  // ---- the body, side on
  // (the line across his shoulders against the line to the other man, about the vertical: 0 pointing at him, 90 square)
  const shoulder = f => {
    const l = M.sub(f.m.at.LeftArm, f.m.at.RightArm),
      d = Math.abs(wd((Math.atan2(l[0], l[2]) - f.line) * DEG));
    return Math.min(d, 180 - d);
  };
  const body = {
    shoulder: [r1(mean(span.map(shoulder))), r1(Math.max(...span.map(shoulder)))],
    hips: [r1(Math.min(...span.map(f => rel(f, f.m.angles.PelvisYaw)))), r1(Math.max(...span.map(f => rel(f, f.m.angles.PelvisYaw))))],
    chest: r1(mean(span.map(f => rel(f, f.m.angles.ChestYaw)))),
    neck: r1(Math.max(...span.map(f => Math.abs(f.m.angles.NeckTwist)))),
    face: r1(Math.max(...span.map(f => Math.abs(rel(f, f.m.angles.ChestYaw + f.m.angles.NeckTwist))))),
    under: [r2(Math.min(...span.map(f => gY.L - f.m.at.gloveLeft[1]))), r2(Math.min(...span.map(f => gY.R - f.m.at.gloveRight[1])))]
  };
  // ---- the feet: each coming down (sole under DOWN after being over UP), and each planted stretch
  const landings = [],
    up = { L: false, R: false },
    plant = { L: null, R: null },
    slides = [];
  let bothOff = 0,
    offRuns = [],
    offTop = 0,
    offFrom = 0;
  for (let i = i0; i <= endI; i++) {
    const f = F[i];
    for (const S of ['L', 'R']) {
      const h = f.sole[S],
        ball = f.m.at[(S === 'L' ? 'Left' : 'Right') + 'ToeBase'];
      if (h > UP) up[S] = true;
      else if (up[S] && h < DOWN) (up[S] = false), landings.push({ t: f.t, i, side: S, at: ball.slice(), centre: f.at.slice(), him: f.him.slice() });
      if (h < DOWN) {
        if (!plant[S]) plant[S] = { from: ball.slice(), worst: 0, t: f.t };
        else plant[S].worst = Math.max(plant[S].worst, Math.hypot(ball[0] - plant[S].from[0], ball[2] - plant[S].from[2]));
      } else if (plant[S]) slides.push({ side: S, worst: plant[S].worst, t: plant[S].t, run: plant[S].t >= F[run0].t && plant[S].t <= tStop }), (plant[S] = null);
    }
    // (both off the canvas together: each such run whole, of those that start while he goes)
    if (f.sole.L > DOWN && f.sole.R > DOWN) (bothOff++ || (offFrom = f.t), (offTop = Math.max(offTop, Math.max(f.sole.L, f.sole.R))));
    else if (bothOff) (offFrom >= F[run0].t - 1e-9 && offFrom < tStop - 0.2 && offRuns.push({ n: bothOff, top: offTop })), (bothOff = 0), (offTop = 0);
  }
  for (const S of ['L', 'R']) if (plant[S]) slides.push({ side: S, worst: plant[S].worst, t: plant[S].t, run: false });
  const ran = landings.filter(l => l.t >= F[run0].t - 1e-9 && l.t <= tStop - 0.2),
    gaps = ran.slice(1).map((l, k) => l.t - ran[k].t),
    pairs = gaps.slice(1).map((g, k) => Math.max(g, gaps[k]) / Math.min(g, gaps[k])),
    // (each step along the way he goes: the angle between the two landings round the other man, at the radius of his centre)
    strides = ran.slice(1).map((l, k) => Math.abs(wd((roundAt(l.at, l.him) - roundAt(ran[k].at, ran[k].him)) * DEG)) / DEG * Math.hypot(l.centre[0] - l.him[0], l.centre[1] - l.him[1])),
    alternate = ran.slice(1).every((l, k) => l.side !== ran[k].side),
    // (how far the near ball is nearer the other man than the far one, while he goes)
    nearS = F[i0].wave && F[i0].wave.side > 0 ? 'Left' : 'Right',
    farS = nearS === 'Left' ? 'Right' : 'Left',
    toward = f => {
      const n = [Math.sin(f.line), Math.cos(f.line)];
      return (f.m.at[nearS + 'ToeBase'][0] - f.m.at[farS + 'ToeBase'][0]) * n[0] + (f.m.at[nearS + 'ToeBase'][2] - f.m.at[farS + 'ToeBase'][2]) * n[1];
    },
    halfStep = Math.max(0, ...landings.filter(l => l.t <= tStop).map(l => Math.hypot(l.at[0] - l.centre[0], l.at[2] - l.centre[1]))),
    leg = Math.max(...F.slice(i0, endI + 1).flatMap(f => ['Left', 'Right'].filter(S => f.sole[S[0]] < DOWN).map(S => dist(f.m.at[S + 'Leg'], f.m.at[S + 'Foot'])))),
    lastDown = landings.filter(l => l.t <= F[endI].t).pop();
  const feet = {
    landings: ran.length,
    alternate,
    gap: gaps.length ? [r3(Math.min(...gaps)), r3(mean(gaps)), r3(Math.max(...gaps))] : null,
    swing: pairs.length ? [r2(Math.min(...pairs)), r2(mean(pairs)), r2(Math.max(...pairs))] : null,
    stride: strides.length ? [r2(Math.min(...strides)), r2(mean(strides)), r2(Math.max(...strides))] : null,
    off: offRuns.length ? [Math.min(...offRuns.map(r => r.n)), Math.max(...offRuns.map(r => r.n))] : [0, 0],
    offTop: offRuns.length ? r3(Math.min(...offRuns.map(r => r.top))) : 0,
    steps: offRuns.length,
    apart: r3(Math.min(...span.map(toward))),
    slid: r3(Math.max(0, ...slides.map(x => x.worst))),
    slidRun: r3(Math.max(0, ...slides.filter(x => x.run).map(x => x.worst))),
    halfStep: r3(halfStep),
    leg: r3(leg),
    last: lastDown ? lastDown.side : null,
    near: nearS[0]
  };
  // ---- how fast, where and when he stops, and is square again
  const ang = F.map(f => Math.atan2(f.at[1] - f.him[1], f.at[0] - f.him[0]));
  let turned = 0;
  const went = [0];
  for (let i = i0 + 1; i <= endI; i++) (turned += wd((ang[i] - ang[i - 1]) * DEG)), went.push(turned);
  const fit = span.map((f, k) => [f.t, went[run0 - i0 + k]]),
    n = fit.length,
    mt = fit.reduce((s, p) => s + p[0], 0) / n,
    ma = fit.reduce((s, p) => s + p[1], 0) / n,
    slope = fit.reduce((s, p) => s + (p[0] - mt) * (p[1] - ma), 0) / (fit.reduce((s, p) => s + (p[0] - mt) ** 2, 0) || 1),
    // (round him: at how far from him he goes, on the mean)
    r = mean(span.map(f => Math.hypot(f.at[0] - f.him[0], f.at[1] - f.him[1]))),
    guardHips = mean(guard.map(f => rel(f, f.m.angles.PelvisYaw))),
    squareI = stopI < 0 ? -1 : F.findIndex((f, i) => i > stopI && Math.abs(wd(rel(f, f.m.angles.PelvisYaw) - guardHips)) <= 5),
    handsI = stopI < 0 ? -1 : F.findIndex((f, i) => i > stopI && Math.abs(f.m.at.gloveLeft[1] - gY.L) < 0.08 && Math.abs(f.m.at.gloveRight[1] - gY.R) < 0.08);
  const speed = {
    ms: r2((Math.abs(slope) / DEG) * r),
    rate: r1(slope),
    perCell: r2(45 / Math.abs(slope || 1e-9)),
    stop: stopI < 0 ? null : r1(went[stopI - i0]),
    stopAt: stopI < 0 ? null : r2(tStop - t0),
    square: squareI < 0 ? null : r2(F[squareI].t - tStop),
    hands: handsI < 0 ? null : r2(F[handsI].t - tStop),
    over: r2(F[endI].t - t0),
    guardHips: r1(guardHips)
  };
  // ---- his centre of mass: up and down (g), and the most frames running he stood outside his feet
  let lo = 0,
    hi = 0,
    outside = 0,
    most = 0;
  for (let i = i0 + 2; i <= endI; i++) {
    const acc = (F[i].m.com[1] - 2 * F[i - 1].m.com[1] + F[i - 2].m.com[1]) / (DT * DT) / 9.81;
    (lo = Math.min(lo, acc)), (hi = Math.max(hi, acc));
    const o = outsideSupport(F[i].m.at, F[i].m.com, F[i].his);
    outside = o !== null && o > 0.06 ? outside + 1 : 0;
    most = Math.max(most, outside);
  }
  const com = { down: r2(lo), up: r2(hi), outside: most };
  return { level: lv, side: F[i0].wave ? F[i0].wave.side : 1, cells: F[i0].wave ? F[i0].wave.cells : null, body, feet, speed, com, t0, tStop };
}
const mean = xs => xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const waveTable = (levels = ['4m', '5m']) => levels.flatMap(lv => [1, -1].flatMap(side => [2, 3, 4].map(cells => waveStats(waveRun(lv, { side, cells, seconds: 5 }), lv))));
/* (the slick back's card: a step jab at him going round; what came of it, by how much, and how much of his speed was left as it
   got there) */
export function waveSlick(lv) {
  const entry = byId(`slick@${lv}`),
    bout = freshBout(entry),
    a = bout.fighters[0];
  let e = null,
    least = Infinity,
    top = 0;
  for (let tick = 0; tick < Math.round(entry.loop / DT) && !e; tick++) {
    step(bout, drive(entry, bout, tick * DT, DT), DT);
    for (const f of bout.fighters) f.hp = 1000;
    // (how fast round him: the most before the jab, and the least while he lies off it)
    const v = Math.abs(a.wave ? a.wave.v : 0);
    if (bout.t < entry.against[0][0]) top = Math.max(top, v);
    else if (a.animator.wave && a.animator.wave.slicked) least = Math.min(least, v);
    e = bout.events.find(x => x.who === 1 && ['hit', 'graze', 'whiff', 'block'].includes(x.type)) || null;
  }
  return { level: lv, type: e ? e.type : 'none', margin: e && e.margin !== undefined ? r3(e.margin) : null, J: e && e.J !== undefined ? r1(e.J) : null, kept: top && least < Infinity ? r2(least / top) : null };
}
function printWave(rows, slick) {
  console.log('grade way  cells | shoulder mean/max  hips  chest neck face  hands under | landings alt  gap s (min/mean/max)  long/short  step m  off frames (top cm)  apart  slid (run) cm  half step  leg | m/s  deg/s  s a cell  stop deg @ s  square s  hands s | com g down/up  outside');
  for (const w of rows) {
    const b = w.body,
      f = w.feet,
      s = w.speed;
    console.log(
      `${label(w.level).padEnd(4)}  ${w.side > 0 ? 'back' : 'mirr'}  ${w.cells}   | ${b.shoulder.join('/')}  ${b.hips.join('..')}  ${b.chest}  ${b.neck}  ${b.face}  ${b.under.map(x => Math.round(x * 100)).join('/')} cm | ${f.landings} ${f.alternate ? 'yes' : 'NO'}  ${f.gap ? f.gap.join('/') : '-'}  ${f.swing ? f.swing.join('/') : '-'}  ${f.stride ? f.stride.join('/') : '-'}  ${f.off.join('-')} (${(f.offTop * 100).toFixed(1)})  ${f.apart}  ${(f.slid * 100).toFixed(1)} (${(f.slidRun * 100).toFixed(1)})  ${f.halfStep}  ${f.leg}  last ${f.last} | ${s.ms}  ${s.rate}  ${s.perCell}  ${s.stop} @ ${s.stopAt}  ${s.square}  ${s.hands} | ${w.com.down}/${w.com.up}  ${w.com.outside}`
    );
  }
  for (const x of slick) console.log(`slick ${label(x.level)}: the step jab ${x.type}${x.margin !== null ? ` by ${(x.margin * 100).toFixed(1)} cm` : ''}${x.J !== null ? ` ${x.J} N·s` : ''}, his speed round him while he lay off it ${x.kept !== null ? Math.round(x.kept * 100) + '%' : '-'} of the most`);
}

// ---- printed
const label = lv => LEVEL[lv].label;
const sign = x => (x > 0 ? '+' : '') + x;
const bandName = k => BANDS[k].name;
function printMoves(rows) {
  console.log('move          grade  turned (deg)  cells   time s  over s  m: start -> end (band)        his peak  window  side   my error  deg/s (fitted, fastest)');
  for (const m of rows) {
    const row = ROWS.find(r => r.id === m.id);
    console.log(
      `${row.name.padEnd(10)}  ${label(m.level).padEnd(4)}  ${sign(m.turned).padStart(7)} (${sign(m.most)})`.padEnd(38) +
        `${sign(m.cells).padStart(6)}  ${m.time.toFixed(2).padStart(6)}  ${m.over.toFixed(2).padStart(6)}  ${m.d[0].toFixed(2)} -> ${m.d[1].toFixed(2)} (${bandName(m.band[0])} -> ${bandName(m.band[1])})`.padEnd(46) +
        `${sign(m.peak).padStart(8)}  ${m.window.toFixed(2).padStart(6)}  ${m.side.toFixed(2).padStart(4)}  ${String(m.error).padStart(8)}  ${m.rate !== undefined ? `${sign(m.rate)} (${m.fastest}), a cell ${m.perCell} s` : m.fastest}`
    );
  }
  console.log('(turned: at the end of the move, the shift as the step comes down; in brackets the furthest round on the way. Bearings + round to his lead hand.)');
}
function printReface(t) {
  for (const [state, byLevel] of Object.entries(t)) {
    console.log(`\n${state}: seconds until he is within 22.5 / 5 degrees of facing a man put down suddenly so far round him`);
    console.log('grade   ' + Object.keys(Object.values(byLevel)[0]).map(a => `${a} deg`.padEnd(14)).join(''));
    for (const [lv, row] of Object.entries(byLevel)) console.log(label(lv).padEnd(8) + Object.values(row).map(x => `${x.cell ?? '-'} / ${x.five ?? '-'}`.padEnd(14)).join(''));
  }
}
const said = w => (w.type === 'hit' || w.type === 'graze' ? String(Math.round(w.J)) : w.type === 'block' ? (w.part && w.part !== 'glove' ? `blk-${w.part.slice(0, 2)}` : 'blk') : w.type === 'whiff' ? `- ${Math.round(w.margin * 100)}cm` : '?');
function printWorth(t) {
  for (const [lv, both] of Object.entries(t))
    for (const by of ['him', 'me']) {
      console.log(`\n${by === 'him' ? `5.1 his punch, not turning, at a man standing at each bearing (${label(lv)})` : `5.2 the punch of the man standing at each bearing, at him with his guard up (${label(lv)})`}: N·s, blk blocked (on what), - missed by`);
      console.log('punch     ' + both.angles.map(a => String(a).padStart(7)).join(''));
      for (const [p, row] of Object.entries(both[by])) console.log(p.padEnd(10) + row.map(w => said(w).padStart(7)).join(''));
    }
}
function printShift(id, frames) {
  console.log(`\n${id}: t s   centre (deg, m)   L (x, y)  R (x, y)   apart  leg L/R   out cm  hips  head   my error  his held   events`);
  for (const f of frames)
    console.log(
      `${f.t.toFixed(3).padStart(6)}  ${sign(f.beta).padStart(6)} ${f.d.toFixed(2)}   ${f.feet.L.slice(0, 2).map(x => x.toFixed(2)).join(',').padStart(10)}${f.feet.L[2] ? ' ' : '^'} ${f.feet.R.slice(0, 2).map(x => x.toFixed(2)).join(',').padStart(10)}${f.feet.R[2] ? ' ' : '^'}  ${f.apart.toFixed(2)}  ${f.leg.L.toFixed(3)}/${f.leg.R.toFixed(3)}  ${String(f.out).padStart(5)}  ${f.hips.toFixed(2)}  ${f.head.toFixed(2)}  ${String(f.error).padStart(7)}  ${sign(f.held).padStart(8)}   ${f.events.join(', ')}`
    );
  console.log('(feet: ^ off the canvas; x round to the other man\'s lead hand, y ahead of him, in the line he faced him on as it started)');
}
function printWindows(t) {
  for (const [lv, byState] of Object.entries(t)) {
    console.log(`\n${label(lv)} shifting: the bearing he keeps as ③ comes down / as the body hook gets there / as the uppercut does, seconds past ③ in a side cell (67.5) and in a cell (22.5)`);
    console.log('state  ' + LEVELS.map(h => label(h).padEnd(26)).join(''));
    for (const [st, byHis] of Object.entries(byState)) console.log(st.padEnd(7) + Object.values(byHis).map(w => `${w.third ?? '-'}/${w.hook ?? '-'}/${w.upper ?? '-'} ${w.side}/${w.cell}  `.padEnd(26)).join(''));
  }
}
function printWalk(t) {
  console.log('grade  r m   guard  m/s round  deg/s   s a cell  deg a step  his peak  my error');
  for (const w of t) console.log(`${label(w.level).padEnd(5)}  ${w.r.toFixed(2)}  ${(w.cover ? 'up' : 'down').padEnd(5)}  ${String(w.speed).padStart(9)}  ${String(w.rate).padStart(6)}  ${String(w.perCell).padStart(8)}  ${String(w.perStep).padStart(10)}  ${String(w.peak).padStart(8)}  ${String(w.error).padStart(8)}`);
}

/* ---- the data the catalogue draws from: each move's numbers and its path, thinned to a point every few frames (so that every
   tenth of a second falls on one), the feet, the other man's facing; the refacing times; the worth every 22.5 degrees */
const thin = seen => {
  const n = seen.length,
    stride = [1, 2, 3, 6].find(s => n / s <= 64) || 6;
  return seen.filter((s, i) => i % stride === 0 || i === n - 1).map(s => [r3(s[0]), r3(s[1]), r3(s[2]), r1(s[3])]);
};
export function data(moves, refacing, worthOf) {
  return {
    moves: Object.fromEntries(
      ROWS.map(row => [
        row.id,
        {
          name: row.name,
          en: row.en,
          mover: row.mover || 0,
          levels: Object.fromEntries(
            moves
              .filter(m => m.id === row.id)
              .map(m => {
                const { seen, feet, ...num } = m;
                return [m.level, Object.assign(num, { path: thin(seen), feet: feet.map(f => [r3(f[0]), r3(f[1]), r3(f[2]), f[3]]) })];
              })
          )
        }
      ])
    ),
    reface: refacing,
    worth: worthOf
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2),
    flag = n => args.includes('--' + n),
    opt = n => (args.includes('--' + n) ? args[args.indexOf('--' + n) + 1] : null),
    json = flag('json');
  if (flag('write') || (json && !flag('reface') && !flag('worth') && !flag('walk'))) {
    const moves = table(),
      refacing = refaceTable(),
      worthOf = worthTable();
    const d = data(moves, refacing, worthOf);
    // (the shift's path as it was before stage S, frozen once: the catalogue's before-and-after; kept as it is)
    d.before = BEARING_BEFORE;
    if (json) console.log(JSON.stringify(Object.assign({ walk: walkTable() }, d)));
    else (printMoves(moves), printReface(refacing), printWorth(worthOf));
    if (flag('write')) {
      writeFileSync(
        new URL('../src/bearing.data.mjs', import.meta.url),
        `/* Written by node tools/bearing.mjs --write (docs/bearing-system-plan.md §2, §5, §8.1): for every move that takes a man round
   the other, at each grade, what it does in the eight bearings (src/game/bearing.mjs), fought as the catalogue fights its card:
   turned (degrees round from the line the other man faced him on as it started; cells: over 45), time (seconds to then; over:
   to the end of the move), d and band (at the start and then), peak (the bearing the other man let him get to, signed: + round
   to his lead hand), window and side (seconds past 22.5 and past 67.5 degrees), error (the most his own facing was off), rate
   and perCell (a move that goes round and round), and the path: [t, x, y, his facing] every few frames, x metres round to
   the other man's lead hand and y ahead of him in that line's frame, his facing in degrees off it (+ to his left), and the
   feet as they came down [t, x, y, foot]. reface: seconds until a man faces again within 22.5 / 5 degrees a man put down
   suddenly so far round him, by state and grade. worth: what each bearing is worth with nobody turning, pros on both sides,
   every 22.5 degrees (him: his punch at a man standing there; me: that man's punch at him, his guard up). Measured, not
   written by hand: run the tool again after changing anything that moves a man round another. */
export const BEARING = ${JSON.stringify(d)};\n`
      );
      console.log('wrote src/bearing.data.mjs');
    }
  } else if (flag('shift')) {
    const rows = SHIFTING.filter(e => !opt('only') || opt('only').split(',').includes(e.id));
    if (json) console.log(JSON.stringify(Object.fromEntries(rows.map(e => [e.id, shiftFrames(e)]))));
    else for (const e of rows) printShift(e.id, shiftFrames(e));
  } else if (flag('windows')) {
    const t = windowTable();
    json ? console.log(JSON.stringify(t)) : printWindows(t);
  } else if (flag('reface')) {
    const t = refaceTable();
    json ? console.log(JSON.stringify(t)) : printReface(t);
  } else if (flag('worth')) {
    const t = worthTable({ step: opt('step') ? Number(opt('step')) : 22.5, levels: opt('levels') ? opt('levels').split(',') : ['3'] });
    json ? console.log(JSON.stringify(t)) : printWorth(t);
  } else if (flag('wave')) {
    const t = waveTable(),
      sl = ['4m', '5m'].map(waveSlick);
    json ? console.log(JSON.stringify({ wave: t, slick: sl })) : printWave(t, sl);
  } else if (flag('walk')) {
    const t = walkTable();
    json ? console.log(JSON.stringify(t)) : printWalk(t);
  } else printMoves(table());
}
