/* One combination of pixel-boxer's, played as its own catalogue plays it (the card's script, 60 steps a second), written out
   as a clip: every frame, each joint's rotation and place in the ground's frame he stood in when the clip began (x to his
   left, y up, z ahead; metres), as his own skeleton stands. Nothing of pixel-boxer is changed: its modules are only read.

     node tools/motion/clip.mjs <out.json> [combination=1-2-3] [grade=5m] [cover=1] [from]
   combination feet:<id>: one of its footwork scripts instead (src/footwork.mjs ENTRIES: bounce, pendulum, inout, side ...).
   cover 0: the other man keeps his hands down (the card has him covering up); from: metres he stands away (the card's own
   distance unless given).                                                                                              */
import { writeFileSync } from 'node:fs';
import * as M from '../../../pixel-boxer/src/rig/m3.mjs';
import { fk, NAMES, PARENT, TPOSE } from '../../../pixel-boxer/src/rig/skeleton.mjs';
import { SEGMENTS, HEAD, GLOVE, RADIUS } from '../../../pixel-boxer/src/rig/body.mjs';
import { step } from '../../../pixel-boxer/src/game/bout.mjs';
import { freshBout, drive, ENTRIES } from '../../../pixel-boxer/src/footwork.mjs';
import { COMBINATIONS, COMBO_ROWS, comboScript } from '../../../pixel-boxer/src/combos.mjs';

const [out, combo = '1-2-3', grade = '5m', cover = '1', from] = process.argv.slice(2);
const feet = combo.startsWith('feet:') ? ENTRIES.find(e => e.id === combo.slice(5)) : null;   // (its footwork: feet:inout, feet:side, feet:pendulum ...)
const row = feet ? { from: 0 } : COMBO_ROWS.find(r => r.id === combo);
const entry = feet ?? (row && row.levels.includes(grade) ? (cover === '1' && from === undefined ? COMBINATIONS.find(e => e.combo === combo && e.level === grade)
  : comboScript(row, grade, { guard: cover === '1', ...(from === undefined ? {} : { from: +from }) })) : null);
if (!out || !entry) {
  console.error('combinations: ' + COMBINATIONS.map(e => e.id).join(' '));
  process.exit(1);
}
const DT = 1 / 60,
  r5 = x => Math.round(x * 1e5) / 1e5,
  bout = freshBout(entry),
  frames = [],
  events = [];
let home = null;
for (let tick = 0; tick < Math.round(entry.loop / DT); tick++) {
  step(bout, drive(entry, bout, tick * DT, DT), DT);
  bout.fighters[1].hp = 1000;
  bout.fighters[0].hp = 1000;
  const f = bout.fighters[0],
    { R, p } = fk(f.pose),
    s = f.pose.stretch || 1,
    w = 1 / Math.sqrt(s);
  home = home || { R: f.place.R, p: [f.place.p[0], 0, f.place.p[2]] };
  // the fighter's frame -> the world -> the frame he began in
  const Rw = M.mul(M.tr(home.R), f.place.R),
    at = q => M.app(M.tr(home.R), M.sub(M.add(M.app(f.place.R, [q[0] * w, q[1] * s, q[2] * w]), f.place.p), home.p)),
    fr = { R: {}, p: {}, stretch: r5(s) },
    // his centre of mass as pixel-boxer weighs him (Dempster's shares along his segments: rig/body.mjs SEGMENTS)
    P = { ...p, head: M.add(p.Head, M.app(R.Head, HEAD)) },
    unit = v => M.scale(v, 1 / Math.hypot(...v));
  for (const S of ['Left', 'Right']) P['glove' + S] = M.add(p[S + 'Hand'], M.scale(unit(M.sub(p[S + 'Hand'], p[S + 'ForeArm'])), GLOVE.ahead));
  let c = [0, 0, 0],
    mass = 0;
  for (const [from, to, share, along] of SEGMENTS) (c = M.add(c, M.scale(M.lerp(P[from], P[to], along), share))), (mass += share);
  fr.com = at(M.scale(c, 1 / mass)).map(r5);
  // (and the balls its audit keeps apart: the head, the gloves)
  fr.balls = { head: at(P.head).map(r5), gloveL: at(P.gloveLeft).map(r5), gloveR: at(P.gloveRight).map(r5) };
  for (const n of NAMES) {
    fr.R[n] = M.mul(Rw, R[n]).map(r5);
    fr.p[n] = at(p[n]).map(r5);
  }
  // (the other man: where his head, his gloves and his hips are, for what the punches are thrown at)
  const g = bout.fighters[1], G = fk(g.pose), gs = g.pose.stretch || 1, gw = 1 / Math.sqrt(gs),
    his = q => M.app(M.tr(home.R), M.sub(M.add(M.app(g.place.R, [q[0] * gw, q[1] * gs, q[2] * gw]), g.place.p), home.p));
  fr.him = { head: his(M.add(G.p.Head, M.app(G.R.Head, HEAD))).map(r5), hips: his(G.p.Hips).map(r5) };
  for (const S of ['Left', 'Right']) fr.him['glove' + S[0]] = his(M.add(G.p[S + 'Hand'], M.scale(unit(M.sub(G.p[S + 'Hand'], G.p[S + 'ForeArm'])), GLOVE.ahead))).map(r5);
  fr.action = f.action ? { name: f.action.name, phase: f.action.chain && f.action.chain.phase } : null;
  frames.push(fr);
  for (const e of bout.events) if (e.who === 0 || e.type !== 'punch') events.push({ tick, type: e.type, name: e.name, who: e.who, zone: e.zone, part: e.part });
}
writeFileSync(out, JSON.stringify({ id: entry.id, cover: cover === '1', from: from === undefined ? row.from : +from, name: entry.en, fps: 60, names: NAMES, parent: PARENT, tpose: TPOSE, radius: { head: RADIUS.head, glove: GLOVE.r }, events, frames }));
console.log(entry.id, entry.en, frames.length, 'frames', (frames.length * DT).toFixed(2), 's');
console.log(events.map(e => `${e.tick}:${e.type}${e.name ? ' ' + e.name : ''}`).join('  '));
