/* A clip of pixel-boxer's (tools/motion/clip.mjs) on a painted mesh's skeleton, frame by frame (src/retarget.ts), written
   out as the runtime plays it: every frame the hips' move from their rest and each bone's own turn (a quaternion).

     node tools/motion/bake.mjs <clip.json> <splats_<name>.json> <out.json> [balance=1] [legTwist=1]                      */
import { readFileSync, writeFileSync } from 'node:fs';
import { prepare, retarget, quat } from '../../src/retarget.ts';

const [clipAt, metaAt, out, balance = '1', legTwist = '1'] = process.argv.slice(2);
const clip = JSON.parse(readFileSync(clipAt, 'utf8')),
  meta = JSON.parse(readFileSync(metaAt, 'utf8')),
  K = prepare(clip, meta, { balance: +balance, legTwist: +legTwist }),
  r = (x, n = 5) => Math.round(x * 10 ** n) / 10 ** n;
let drop = 0, short = 0, shift = 0, pushed = 0;
const frames = clip.frames.map(f => {
  const p = retarget(K, f);
  drop = Math.max(drop, p.drop); short = Math.max(short, p.short); shift = Math.max(shift, Math.hypot(p.shift[0], p.shift[2])); pushed = Math.max(pushed, p.out.L, p.out.R);
  return { move: p.move.map(x => r(x)), q: meta.bones.map(b => quat(p.local[b]).map(x => r(x))), drop: r(p.drop), short: r(p.short), shift: p.shift.map(x => r(x)), out: [r(p.out.L), r(p.out.R)] };
});
writeFileSync(out, JSON.stringify({ id: clip.id, name: clip.name, fps: clip.fps, model: meta.name, bones: meta.bones, scale: r(K.k), balance: +balance, legTwist: +legTwist,
  yaw: K.yaw, events: clip.events, frames }));
console.log(`${meta.name}: ${clip.id}, ${frames.length} frames, scale ${K.k.toFixed(3)}, feet turned out ${(K.yaw.L * 57.3).toFixed(1)} / ${(-K.yaw.R * 57.3).toFixed(1)} deg; ` +
  `hips lowered at most ${(drop * 100).toFixed(1)} cm, a leg short at most ${(short * 100).toFixed(1)} cm, pelvis moved for the weight at most ${(shift * 100).toFixed(1)} cm, a glove moved out of the head at most ${(pushed * 100).toFixed(1)} cm`);
