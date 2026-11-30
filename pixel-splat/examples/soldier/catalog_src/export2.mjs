// Run a combination card of the cornerman motion catalogue headless and dump fighter 0's poses (demo tool, not repo code).
// usage: node export.mjs <catalog_src_dir> <card id, e.g. 1-2@5m> <out.json>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [src, id, out] = process.argv.slice(2);
const imp = p => import(pathToFileURL(`${src}/${p}`).href);
const { COMBINATIONS } = await imp('combos.mjs'); const { FOOTWORK } = await imp('ladder.mjs');
const { freshBout, drive } = await imp('footwork.mjs');
const { step } = await imp('game/bout.mjs');
const { NAMES, PARENT, TPOSE } = await imp('rig/skeleton.mjs');
const entry = [...COMBINATIONS, ...FOOTWORK].find(e => e.id === id);
if (!entry) throw new Error('no card ' + id);
const DT = 1 / 60, bout = freshBout(entry), frames = [], events = [];
let t = 0;
const n = Math.round(entry.loop / DT);
for (let i = 0; i < n; i++) {
  const controls = drive(entry, bout, t, DT);
  t += DT;
  step(bout, controls, DT);
  bout.fighters[1].hp = 1000; bout.fighters[0].hp = 1000;
  for (const e of bout.events) events.push({ i, t: +t.toFixed(4), type: e.type, who: e.who, on: e.on, name: e.name, J: e.J });
  const fs_ = bout.fighters.map(f => ({ x: f.x, z: f.z, yaw: f.yaw, place: f.place, root: f.pose.root, stretch: f.pose.stretch || 1,
    rot: Object.fromEntries(NAMES.map(k => [k, f.pose.rot[k] || null])) }));
  frames.push({ t: +t.toFixed(4), bt: bout.t, f: fs_ });
}
fs.writeFileSync(out, JSON.stringify({ id, name: entry.name, en: entry.en, loop: entry.loop, dt: DT, names: NAMES, parent: PARENT, tpose: TPOSE, frames, events }));
console.log(id, entry.name, '|', entry.en, '| frames', frames.length, '| events', events.filter(e => e.who === 0 || e.on === 0).map(e => `${e.t}s ${e.type}${e.name ? ':' + e.name : ''}${e.J ? ' ' + e.J.toFixed(0) + 'Ns' : ''}`).join(', '));
