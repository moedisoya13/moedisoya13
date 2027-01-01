/* An action written in the fighters' own motion grammar (src/motion.ts), solved on a painted mesh's skeleton and written
   out as the runtime plays it (the same clip as tools/motion/bake.mjs writes), with what each blow does: how near its
   fist comes to the other man's head, how stretched the arm is as it lands, how straight the fist's path is, how fast.

     node tools/motion/author.mjs <splats_<name>.json> <out.json> [first=34] [gaps=18,24] [rhythm=on|off] [waist=45] [as=steps|bounce|bounce-even|<one of src/footwork.ts FOOTWORK>] [elbow=100] [spread=0] [stride=1] [clear=0]
   rhythm off: the shoulder girdle left where the punches push it (src/motion.ts RHYTHM; for comparison)
   waist: how far the hook's load may twist the waist (degrees; RANGE.waist, 45, the top of a man's; more is drawn, not
   measured), and the range rule's limit for it
   as: steps is oneTwoHook (first and gaps are its beat); bounce is oneTwoHookBounce (pixel-boxer's feet and beat: first
   and gaps are not read); bounce-even: the same, his hips' rise and fall evened until his weight never falls faster than a
   dropped stone; (a name of FOOTWORK (step-inout, cover ...) is that action, which reads only waist, spread and stride (its steps' length against pixel-boxer's); elbow: the hook's elbow at most, degrees, for which the jab may land less stretched;
   spread: the guard's gloves each moved apart, in (head's radius + glove's), for a man whose gloves hide his eyes)                                                                                              */
import { readFileSync, writeFileSync } from 'node:fs';
import { fighter, solve, oneTwoHook, oneTwoHookBounce, steppedBlows, pendulumHeld, rangesHeld, falls, elbowHeld } from '../../src/motion.ts';
import { FOOTWORK } from '../../src/footwork.ts';
import { quat } from '../../src/retarget.ts';

const [metaAt, out, first = '34', gaps = '18,24', rhythm = 'on', waist = '45', as = 'steps', elbow = '100', spread = '0', stride = '1', clear = '0'] = process.argv.slice(2);
const meta = JSON.parse(readFileSync(metaAt, 'utf8')), F = fighter(meta, { rhythm: rhythm !== 'off' }), W = as in FOOTWORK ? FOOTWORK[as](F, { spread: +spread, stride: +stride }) : as === 'bounce' || as === 'bounce-even' ? oneTwoHookBounce(F, { waist: +waist, elbow: +elbow, spread: +spread, even: as === 'bounce-even', clear: +clear }) : oneTwoHook(F, +first, gaps.split(',').map(Number), { waist: +waist }),
  r = (x, n = 5) => Math.round(x * 10 ** n) / 10 ** n, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// (every attack steps, every step keeps the pendulum's law, and the body keeps to its ranges: an action that does not
// is not baked)
const P = pendulumHeld(F, W), G = rangesHeld(F, W, { waist: +waist });
const wrong = [...steppedBlows(W).map(x => 'step: ' + x), ...P.wrong.map(x => 'pendulum: ' + x), ...G.wrong.map(x => 'range: ' + x)];
const E = as.startsWith('bounce') ? elbowHeld(F, W) : null; if (E) wrong.push(...E.wrong.map(x => 'elbow: ' + x));   // (no punch's elbow is raised over the level or over the way its fist goes)
const S = [], C = [];
for (let t = 0; t < W.frames; t++) { C.push(W.at(t)); S.push(solve(F, C[t])); }
// (and the body solved puts his centre of mass where the pendulum has it)
const off = Math.max(...S.map((s, t) => Math.hypot(s.com[0] - C[t].over[0], s.com[2] - C[t].over[1])));
if (off > 0.001) wrong.push(`pendulum: the body solved puts his centre of mass ${(off * 1000).toFixed(1)} mm from the pendulum's`);
// (his centre of mass never falls faster than a dropped stone: held for the footwork and the blocks, told for the others)
const fall = falls(S.map(s => s.com[1]), W.fps);
if ((as in FOOTWORK || as === 'bounce-even') && fall[0] > 1) wrong.push(`fall: his centre of mass falls at ${fall[0].toFixed(2)} g at frame ${fall[1]}`);
if (wrong.length) { console.error(`${meta.name}: ${W.name} not baked:\n  ` + wrong.join('\n  ')); process.exit(1); }
const frames = S.map((s, t) => ({ down: [C[t].foot.L.down, C[t].foot.R.down], press: C[t].press.map(x => r(x)), move: s.move.map(x => r(x)), q: meta.bones.map(b => quat(s.local[b]).map(x => r(x))), drop: r(s.drop), short: r(s.short),
  com: s.com.map(x => r(x)), over: s.over.map(x => r(x)), glove: [s.glove.L.map(x => r(x)), s.glove.R.map(x => r(x))] }));
const blows = W.blows.map(b => {
  const a = b.starts, p = S.slice(a, b.lands + 1).map(s => s.glove[b.hand]);
  let path = 0, fastest = 0;
  for (let i = 1; i < p.length; i++) { const s = d(p[i - 1], p[i]); path += s; fastest = Math.max(fastest, s); }
  const s = S[b.lands];
  return { name: b.name, hand: b.hand, from: a, lands: b.lands, miss: r(d(s.glove[b.hand], b.to), 4), reach: r(s.reach[b.hand], 3), elbow: r(s.elbow[b.hand], 1),
    travel: r(d(p[0], p[p.length - 1]), 3), path: r(path, 3), fastest: r(fastest * W.fps, 2) };
});
writeFileSync(out, JSON.stringify({ id: W.name + '@new', name: W.name, fps: W.fps, model: meta.name, bones: meta.bones, scale: r(F.k), written: true, steps: W.steps, target: W.target.map(x => r(x)), said: W.said, blows,
  events: [...W.blows.map(b => ({ tick: b.lands, type: 'lands', name: b.name })), ...(W.marks ?? []).map(m => ({ tick: m.tick, type: 'held', name: m.name }))], frames }));
console.log(!W.blows.length ? `${meta.name}: ${W.name}, ${frames.length} frames, ${W.steps.length} beats, the longest step ${(W.said.longest * 100).toFixed(1)} cm, gone ${(W.said.goneZ * 100).toFixed(1)} cm ahead and ${(W.said.goneX * 100).toFixed(1)} to the left; hips lowered at most ${(Math.max(...S.map(s => s.drop)) * 100).toFixed(1)} cm, a leg short at most ${(Math.max(...S.map(s => s.short)) * 100).toFixed(1)} cm` : `${meta.name}: ${W.name}, ${frames.length} frames; the other man's head ${(W.target[2] * 100).toFixed(1)} cm ahead, ${(W.target[1] * 100).toFixed(1)} cm up; ` +
  (W.said.sharedStep ? `steps of ${(W.said.stepJab * 100).toFixed(1)} and ${(W.said.stepHook * 100).toFixed(1)} cm, the second leaving the floor as the cross lands and down before the hook` : `steps of ${(W.said.stepJab * 100).toFixed(1)}, ${(W.said.stepCross * 100).toFixed(1)}, ${(W.said.stepHook * 100).toFixed(1)} cm`) + ` (the hook's ${W.said.stepHookAngle.toFixed(0)} deg to the left of ahead), the chest turned ${W.said.turnCross.toFixed(0)} deg through behind the cross; hips lowered at most ${(Math.max(...S.map(s => s.drop)) * 100).toFixed(1)} cm, a leg short at most ${(Math.max(...S.map(s => s.short)) * 100).toFixed(1)} cm`);
const spin = Math.max(...C.slice(1).map((c, t) => Math.abs(c.chest - C[t].chest) * W.fps)) * 180 / Math.PI;
console.log(`  ranges: the upper arms at most ${G.arm.L[0].toFixed(0)} (left, frame ${G.arm.L[1]}) and ${G.arm.R[0].toFixed(0)} (right, frame ${G.arm.R[1]}) deg behind their girdles; ` +
  `the waist twisted at most ${G.twist[0].toFixed(0)} deg (frame ${G.twist[1]}; the hook's load winds the chest ${W.said.wind.toFixed(1)} deg further); the chest turns at most ${spin.toFixed(0)} deg/s`);
console.log(`  pendulum: the pressure at least ${(P.room * 100).toFixed(1)} cm inside the soles that are down; the body's centre of mass within ${(off * 1000).toFixed(2)} mm of the pendulum's; it falls at most at ${fall[0].toFixed(2)} g (frame ${fall[1]})`);
for (const b of blows) console.log(`  ${b.name.padEnd(5)} ${b.hand} frames ${b.from}-${b.lands}: misses by ${(b.miss * 100).toFixed(1)} cm, arm ${b.reach.toFixed(2)} of its length, elbow ${b.elbow.toFixed(0)} deg, ` +
  `fist goes ${(b.travel * 100).toFixed(0)} cm along ${(b.path * 100).toFixed(0)} cm, at most ${b.fastest.toFixed(1)} m/s`);
if (E) console.log(`  the elbows: the upper arm at most ${E.arm.toFixed(1)} deg over the level, the elbow ${E.swing.toFixed(1)} deg over the way the fist goes (less than 0: under)`);
