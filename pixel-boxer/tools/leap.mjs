#!/usr/bin/env node
/* The leaping hook (anim/leap.mjs, docs/leaping-hook.md §6.2), measured off its cards (src/ladder.mjs LEAPING), a frame a step,
   a line a grade: how far down he went (hips and head), the frames from the press to his starting down, the chain firing, the
   lead foot leaving, the contact, the lead foot down and his centre stopped; how many frames both balls of his feet were more
   than 2 cm off the canvas, and how high each foot went; in those frames, his centre of mass's acceleration up and down (g) and
   how much its speed over the canvas changed; the hardest it was driven up and let down through the drive and the landing (g),
   and over the canvas with a foot down; at the contact, the distance centre to centre, how fast his centre was going, what of it
   rode on the glove (phys/chain.mjs carry) and the impulse against his grade's hook's (the ladder's: src/measure.mjs rung); the
   lead foot ahead of his centre of mass as it came down; frames he stood where he would topple (6 cm out); and where he ended.
   And his rear foot kicking off in the drive (the user's answer of 2026-11-28: it leaves the canvas going in, at every grade):
   from his rear leg's drive until the lead foot is down, the frames its ball was more than REAR_UP off the canvas and how high
   it went; the frames it left before the lead foot did (a pro's, after it); how far its ball went over the canvas while it
   was down driving (it kicks off, it does not slide); and the frames both balls were more than REAR_UP up.
     node tools/leap.mjs            the table
     node tools/leap.mjs --json     the same, as numbers
     node tools/leap.mjs --miss     the miss row too (and the jab row: under the jab) */
import { step } from '../src/game/bout.mjs';
import { freshBout, drive } from '../src/footwork.mjs';
import { LEAPING } from '../src/ladder.mjs';
import { measure, outsideSupport } from '../src/audit.mjs';
import { rung } from '../src/measure.mjs';
import { LEVEL } from '../src/anim/skill.mjs';

const DT = 1 / 60,
  G = 9.81;
const args = process.argv.slice(2);

/* a card, fought once: a frame a step of him and what happened */
export function leapRun(entry) {
  const bout = freshBout(entry),
    frames = [];
  const n = Math.round(entry.loop / DT);
  for (let tick = 0; tick < n; tick++) {
    step(bout, drive(entry, bout, tick * DT, DT), DT);
    const [f, o] = bout.fighters,
      m = measure(f);
    frames.push({ tick, held: bout.stop > 0, events: bout.events.map(e => ({ ...e })), at: m.at, com: m.com, out: outsideSupport(m.at, m.com, measure(o).at), x: [f.x, f.z], him: [o.x, o.z], leap: f.leap ? { t: f.leap.t, fired: f.leap.fired, t0: f.leap.t0 } : null, phase: f.action && f.action.chain ? f.action.chain.phase : null, action: f.action ? f.action.name : null });
  }
  return { frames, bout };
}
const ball = (at, S) => at[S + 'ToeBase'][1] - 0.03;
/* (a ball this far up is off the canvas: the rear foot's, in the drive. A foot planted in it is held on the canvas, 0.0 to the
   millimetre; half a centimetre is clear of the solver's rounding) */
export const REAR_UP = 0.005;
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function leapNumbers(entry) {
  const { frames } = leapRun(entry);
  const idx = pred => frames.findIndex(pred),
    press = idx(fr => fr.events.some(e => e.type === 'punch' && e.who === 0)),
    started = idx(fr => fr.leap && fr.leap.t >= -1e-9),
    fired = idx((fr, i) => i > press && fr.action === 'leapHook' && fr.phase && fr.phase !== 'coil'),
    off = idx(fr => fr.events.some(e => e.type === 'leap' && e.who === 0 && e.phase === 'off')),
    contact = idx(fr => fr.events.some(e => e.who === 0 && ['hit', 'block', 'whiff', 'parry', 'graze'].includes(e.type) && e.name === 'leapHook')),
    down = idx(fr => fr.events.some(e => e.type === 'leap' && e.who === 0 && e.phase === 'down')),
    blow = contact >= 0 ? frames[contact].events.find(e => e.who === 0 && ['hit', 'block', 'whiff', 'parry', 'graze'].includes(e.type)) : null;
  if (press < 0) return { id: entry.id, pressed: false };
  const base = frames[Math.max(0, press - 1)];
  // the bottom of the crouch: his hips and head at their lowest before the lead foot leaves
  let hipsLow = Infinity,
    headLow = Infinity,
    headSide = 0;
  const to = [base.him[0] - base.x[0], base.him[1] - base.x[1]],
    tl = Math.hypot(to[0], to[1]) || 1,
    fa = [to[0] / tl, to[1] / tl],
    left = [fa[1], -fa[0]]; // (his left, as he faces the other man: game/bout.mjs local)
  for (let i = press; i < (off >= 0 ? off : frames.length); i++) {
    const fr = frames[i];
    if (fr.at.Hips[1] < hipsLow) hipsLow = fr.at.Hips[1];
    if (fr.at.head[1] < headLow) (headLow = fr.at.head[1]), (headSide = (fr.at.head[0] - base.at.head[0]) * left[0] + (fr.at.head[2] - base.at.head[2]) * left[1]);
  }
  // both balls up: the frames, and how high each foot went
  const both = [];
  let liftL = 0,
    liftR = 0;
  for (let i = press; i < frames.length; i++) {
    const fr = frames[i],
      l = ball(fr.at, 'Left'),
      r = ball(fr.at, 'Right');
    if (i >= started && (down < 0 || i <= down + 6)) (liftL = Math.max(liftL, l)), (liftR = Math.max(liftR, r));
    // (between the lead foot leaving and coming down: a frame held in a blow's moment is the one before it again, not counted)
    if (l > 0.02 && r > 0.02 && !fr.held && off >= 0 && i >= off && (down < 0 || i <= down)) both.push(i);
  }
  // (and once down: how high off the canvas the lead foot's ball is at the most, the 12 frames after it came down)
  let hang = 0;
  if (down >= 0) for (let i = down + 1; i < Math.min(frames.length, down + 13); i++) if (!frames[i].held) hang = Math.max(hang, ball(frames[i].at, 'Left'));
  // in the air: the centre of mass's acceleration up and down, and its change of speed over the canvas
  const acc = i => (frames[i + 1].com[1] - 2 * frames[i].com[1] + frames[i - 1].com[1]) / (DT * DT) / G,
    vflat = i => Math.hypot(frames[i + 1].com[0] - frames[i - 1].com[0], frames[i + 1].com[2] - frames[i - 1].com[2]) / (2 * DT);
  const airAcc = both.filter(i => i > 0 && i < frames.length - 1 && !frames[i].held && !frames[i + 1].held && !frames[i - 1].held).map(acc),
    airV = both.length >= 3 ? both.slice(1, -1).map(vflat) : [];
  let up = 0,
    downG = 0,
    flat = 0,
    flatAt = null;
  for (let i = Math.max(1, started); i < frames.length - 1 && i < (down >= 0 ? down + 30 : frames.length - 1); i++) {
    if (frames[i].held || frames[i + 1].held || frames[i - 1].held) continue;
    const a = acc(i);
    up = Math.max(up, a);
    downG = Math.max(downG, -a);
    // (over the canvas, with a foot down: a ball on it)
    if (ball(frames[i].at, 'Left') < 0.01 || ball(frames[i].at, 'Right') < 0.01) {
      const ax = (frames[i + 1].com[0] - 2 * frames[i].com[0] + frames[i - 1].com[0]) / (DT * DT),
        az = (frames[i + 1].com[2] - 2 * frames[i].com[2] + frames[i - 1].com[2]) / (DT * DT);
      if (Math.hypot(ax, az) / G > flat) (flat = Math.hypot(ax, az) / G), (flatAt = i - press);
    }
  }
  // his centre stopped: the first frame after the lead foot came down that it is going less than 5 cm a second
  let stood = -1;
  if (down >= 0) for (let i = down; i < frames.length - 1; i++) if (Math.hypot(frames[i + 1].x[0] - frames[i].x[0], frames[i + 1].x[1] - frames[i].x[1]) / DT < 0.05) {
    stood = i;
    break;
  }
  // the lead foot down: how far ahead of his centre of mass along the way he went
  const ahead = down >= 0 ? (frames[down].at.LeftToeBase[0] - frames[down].com[0]) * fa[0] + (frames[down].at.LeftToeBase[2] - frames[down].com[2]) * fa[1] : null;
  let topple = 0,
    run = 0;
  for (let i = press; i < frames.length; i++) {
    const o = frames[i].out;
    // (as the audit counts it: a frame held at a blow neither adds to it nor ends it, src/audit.mjs TOPPLE)
    if (!frames[i].held) run = o !== null && o > 0.06 ? run + 1 : 0;
    topple = Math.max(topple, run);
  }
  // the rear foot in the drive: from the rear leg driving (his grade's push) until the lead foot is down
  const lv = LEVEL[entry.level] && LEVEL[entry.level].leap,
    push = lv ? idx(fr => fr.leap && fr.leap.t >= lv.push - 1e-9) : -1,
    rear = { frames: 0, lift: 0, first: null, slip: null, skim: null, both: 0 };
  if (push >= 0) {
    const til = down >= 0 ? down : frames.length;
    let up = -1;
    for (let i = push; i < til; i++) {
      const fr = frames[i];
      if (fr.held && i > push && frames[i - 1].held) continue;
      const r = ball(fr.at, 'Right');
      if (r > REAR_UP) {
        rear.frames++;
        if (up < 0) up = i;
      }
      rear.lift = Math.max(rear.lift, r);
      if (r > REAR_UP && ball(fr.at, 'Left') > REAR_UP) rear.both++;
    }
    if (up >= 0) {
      // (the frames it left before the lead foot did, held frames not counted; how far its ball went over the canvas from the
      // drive's start to the frame before it left, and in the frame it left)
      const lead = off >= 0 ? off : til;
      let n = 0;
      for (let i = Math.min(up, lead); i < Math.max(up, lead); i++) if (!(frames[i].held && frames[i - 1].held)) n++;
      rear.first = up <= lead ? n : -n;
      const a = frames[push].at.RightToeBase,
        b = frames[Math.max(push, up - 1)].at.RightToeBase,
        c = frames[up].at.RightToeBase;
      rear.slip = +(Math.hypot(b[0] - a[0], b[2] - a[2]) * 100).toFixed(1);
      rear.skim = +(Math.hypot(c[0] - b[0], c[2] - b[2]) * 100).toFixed(1);
    }
    rear.lift = +(rear.lift * 100).toFixed(1);
  }
  const end = frames[stood >= 0 ? stood : frames.length - 1],
    hook = blow && blow.J ? rung(`hook@${entry.level}`) : null;
  return {
    id: entry.id,
    level: entry.level,
    pressed: true,
    hips: +((base.at.Hips[1] - hipsLow) * 100).toFixed(1),
    head: +((base.at.head[1] - headLow) * 100).toFixed(1),
    headLead: +(headSide * 100).toFixed(1),
    frames: { start: started - press, fire: fired - press, off: off >= 0 ? off - press : null, contact: contact >= 0 ? contact - press : null, down: down >= 0 ? down - press : null, stood: stood >= 0 ? stood - press : null },
    both: both.length,
    lift: [+(liftL * 100).toFixed(1), +(liftR * 100).toFixed(1)],
    hang: +(hang * 100).toFixed(1),
    rear,
    air: { g: airAcc.length ? [+Math.min(...airAcc).toFixed(2), +Math.max(...airAcc).toFixed(2)] : null, dv: airV.length ? +(Math.max(...airV) - Math.min(...airV)).toFixed(3) : null },
    up: +up.toFixed(2),
    downG: +downG.toFixed(2),
    flat: +flat.toFixed(2),
    flatAt,
    blow: blow ? { type: blow.type, J: blow.J ?? null, ride: blow.ride ?? null, air: blow.air ?? null, margin: blow.margin ?? null, far: +dist2(frames[contact].x, frames[contact].him).toFixed(3), v: contact > 0 ? +(dist2(frames[contact].x, frames[contact - 1].x) / DT).toFixed(2) : null, ms: Math.round((contact - (started >= 0 ? started : press)) * DT * 1000) } : null,
    hook: hook ? hook.J : null,
    ratio: hook && hook.J && blow.J ? +(blow.J / hook.J).toFixed(3) : null,
    ahead: ahead === null ? null : +(ahead * 100).toFixed(1),
    topple,
    end: +dist2(end.x, end.him).toFixed(3),
    went: +dist2(end.x, base.x).toFixed(3)
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = LEAPING.filter(e => (args.includes('--miss') ? true : e.item === 'leapHook')),
    out = rows.map(leapNumbers);
  if (args.includes('--json')) console.log(JSON.stringify(out, null, 1));
  else {
    console.log('card              hips head lead | frames: start fire off hit down stood | both-up lift L/R cm | rear: up  cm first slip skim both | air g      dv m/s | up g down g flat g | blow  J   hook  ratio ride  far  v    ms | ahead cm topple end went');
    for (const r of out) {
      if (!r.pressed) {
        console.log(r.id.padEnd(18) + 'not pressed');
        continue;
      }
      const F = r.frames,
        b = r.blow || {};
      console.log(
        `${r.id.padEnd(18)}${String(r.hips).padStart(4)} ${String(r.head).padStart(4)} ${String(r.headLead).padStart(4)} |        ${[F.start, F.fire, F.off, F.contact, F.down, F.stood].map(x => String(x ?? '-').padStart(4)).join(' ')} | ${String(r.both).padStart(7)} ${r.lift.join('/').padStart(9)} | ${String(r.rear.frames).padStart(7)} ${String(r.rear.lift).padStart(4)} ${String(r.rear.first ?? '-').padStart(5)} ${String(r.rear.slip ?? '-').padStart(4)} ${String(r.rear.skim ?? '-').padStart(4)} ${String(r.rear.both).padStart(4)} | ${(r.air.g ? r.air.g.join('..') : '-').padStart(11)} ${String(r.air.dv ?? '-').padStart(5)} | ${String(r.up).padStart(4)} ${String(r.downG).padStart(6)} ${String(r.flat).padStart(6)} | ${(b.type || '-').padEnd(5)} ${String(b.J ?? b.margin ?? '-').padStart(5)} ${String(r.hook ?? '-').padStart(5)} ${String(r.ratio ?? '-').padStart(5)} ${String(b.ride ?? '-').padStart(5)} ${String(b.far ?? '-').padStart(5)} ${String(b.v ?? '-').padStart(4)} ${String(b.ms ?? '-').padStart(4)} | ${String(r.ahead).padStart(6)} ${String(r.topple).padStart(4)} ${String(r.end).padStart(5)} ${String(r.went).padStart(5)}`
      );
    }
  }
}
