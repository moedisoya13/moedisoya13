/* The catalogue of changes, built: every item's variants (catalog/items.json) taken out of the repository's history or
   the catalogue's own clips, what each clip does frame by frame, and the page (catalog/index.html, main.ts) bundled with
   the runtime (src/splat.ts, rig.ts) that draws them. The folder is what is published as the catalogue.

     node tools/catalog/build.mjs <out> [site=on|off]
       -> <out>/index.html, <out>/assets/*.js (site=off: not rebuilt), <out>/data/catalog.json,
          <out>/data/clips/<item>/<variant>/<fighter>.json, <out>/data/splats/splats_<fighter>.<blob>.json · .bin.gz.b64.txt · _atlas.webp,
          <out>/data/light/<blob>/light_<fighter>_paint.webp · .bin.gz.b64.txt (variants with `light`)

   A variant's splats are named by the blob of their meta (the runtime keeps loaded splats by name, and two variants may
   show the same fighter from two commits). Their binary goes as the stored gzip in base64 text (.bin.gz.b64.txt: the
   page's host serves text, not .bin); the page decodes it and the runtime's loader inflates it as ever.
   A variant's `light` ({ from, own, shade, cast }): the light prototype's files for its splats (tools/mesh/light.py; `from`: their
   folder in paqgs-boxer or 'git:<commit>:<folder>'), and how it is lit: own (the paint without its painter's shade), shade
   ('cel' | 'brush'), cast (with the shadows he casts on himself and the floor). The files are made for one build of the splats: the page refuses them on others (their sizes).
   Per frame, from the clip's own turns (each bone's local quaternion, multiplied down from the root; three.js axes):
     armL / armR: how far the upper arm is behind its girdle (deg; asin(-(R.clav^T d1)_z), d1 the upper arm's line, as
                  src/motion.ts rangesHeld measures it), waist: the chest's heading less the pelvis's (deg).
   A variant's `cut` ([a, b]): only frames a..b of its clip are shown, counted again from 0 (its events and blows with
   them): for a clip that begins earlier than the one it stands beside.                                              */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mul, app, tr, sub, unit } from '../../src/m3.ts';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), REPO = resolve(HERE, '..');
const [outArg, site = 'on'] = process.argv.slice(2);
if (!outArg) { console.error('usage: node tools/catalog/build.mjs <out> [site=on|off]'); process.exit(2); }
const out = resolve(outArg), data = join(out, 'data');
const git = (...a) => execFileSync('git', a, { cwd: REPO, maxBuffer: 1 << 28 });
const put = (p, b) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, b); };
const { items } = JSON.parse(readFileSync(join(HERE, 'catalog/items.json'), 'utf8'));

/** a clip's bytes from 'git:<commit>:<path>' or a path in paqgs-boxer */
function source(spec, f) {
  const s = spec.replaceAll('{f}', f);
  if (s.startsWith('git:')) { const [, c, ...p] = s.split(':'); return git('show', `${c}:${p.join(':')}`); }
  return readFileSync(join(HERE, s));
}

/** a fighter's splats at a commit, written once; the name the page loads them by, and their meta */
const splatsDone = new Map();
function splats(spec, f) {
  const c = spec.replace(/^git:/, ''), at = (e) => `${c}:paqgs-boxer/public/splats/splats_${f}${e}`;
  const blob = git('rev-parse', at('.json')).toString().trim().slice(0, 7), name = `${f}.${blob}`;
  if (!splatsDone.has(name)) {
    const metaBytes = git('show', at('.json'));
    put(join(data, 'splats', `splats_${name}.json`), metaBytes);
    put(join(data, 'splats', `splats_${name}.bin.gz.b64.txt`), git('show', at('.bin.gz')).toString('base64'));
    put(join(data, 'splats', `splats_${name}_atlas.webp`), git('show', at('_atlas.webp')));
    splatsDone.set(name, JSON.parse(metaBytes.toString()));
  }
  return { name, meta: splatsDone.get(name) };
}

/** the light prototype's files of a fighter, written once; their path in the page without the endings */
const lightDone = new Set();
function light(from, f) {
  const src = (e) => from.startsWith('git:') ? git('show', `${from.slice(4)}/light_${f}${e}`) : readFileSync(join(HERE, from, `light_${f}${e}`));
  const bin = src('.bin.gz'), tag = execFileSync('git', ['hash-object', '--stdin'], { input: bin }).toString().trim().slice(0, 7), at = `data/light/${tag}/light_${f}`;
  if (!lightDone.has(at)) {
    put(join(out, at + '.bin.gz.b64.txt'), bin.toString('base64')); put(join(out, at + '_paint.webp'), src('_paint.webp')); lightDone.add(at);
  }
  return at;
}

const Q = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
  2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
const DEG = 180 / Math.PI, r1 = (x) => Math.round(x * 10) / 10;

/** per frame: the arms behind their girdles and the waist's twist; and each one's most, with its frame */
function measure(meta, clip) {
  const bones = meta.bones;
  if (clip.bones && clip.bones.join() !== bones.join()) throw new Error(`${clip.model}: the clip's bones are not the splats'`);
  const ref = (b) => meta.ref[b], heading = (M) => { const v = app(M, [0, 0, 1]); return Math.atan2(v[0], v[2]); };
  const m = { armL: [], armR: [], waist: [] };
  for (const fr of clip.frames) {
    const R = {};
    const world = (b) => R[b] ??= meta.parent[b] ? mul(world(meta.parent[b]), Q(fr.q[bones.indexOf(b)])) : Q(fr.q[bones.indexOf(b)]);
    for (const s of ['L', 'R']) {
      const d1 = unit(app(world('upper' + s), sub(ref('fore' + s), ref('upper' + s)))), g = app(tr(world('clav' + s)), d1);
      m['arm' + s].push(r1(Math.asin(Math.max(-1, Math.min(1, -g[2]))) * DEG));
    }
    let w = (heading(world('chest')) - heading(world('hips'))) * DEG;
    w = ((w + 540) % 360) - 180;
    m.waist.push(r1(Math.abs(w)));
  }
  const most = {};
  for (const [k, v] of Object.entries(m)) { let i = 0; v.forEach((x, j) => { if (x > v[i]) i = j; }); most[k] = [v[i], i]; }
  return { m, most };
}

const built = { built: new Date().toISOString().slice(0, 10), commit: git('rev-parse', '--short', 'HEAD').toString().trim(), items: [] };
for (const it of items) {
  const I = { ...it, variants: [] };
  for (const v of it.variants) {
    const V = { id: v.id, label: v.label, note: v.note, flag: v.flag ?? {}, grad: v.grad ?? true, made: v.made ?? null, per: {} };
    if (v.light) V.lit = { own: !!v.light.own, shade: v.light.shade, cast: !!v.light.cast };
    for (const f of it.fighters) {
      let bytes = source(v.clip, f), clip = JSON.parse(bytes.toString());
      const sp = splats(v.splats, f);
      if (v.cut) {                                                      // (only frames a..b of it, counted again from 0)
        const [a, b] = v.cut, on = (t) => t - a;
        clip = { ...clip, frames: clip.frames.slice(a, b + 1), events: (clip.events ?? []).filter((e) => e.tick >= a && e.tick <= b).map((e) => ({ ...e, tick: on(e.tick) })),
          blows: clip.blows?.map((x) => ({ ...x, from: on(x.from), lands: on(x.lands) })) };
        bytes = Buffer.from(JSON.stringify(clip));
      }
      const at = `data/clips/${it.id}/${v.id}/${f}.json`;
      put(join(out, at), bytes);
      const { m, most } = measure(sp.meta, clip);
      const events = (clip.events ?? []).filter((e) => e.type === 'lands' || e.type === 'punch' || e.type === 'held').map((e) => ({ t: e.tick, name: e.name, type: e.type }));
      const blows = (clip.blows ?? []).map((b) => ({ name: b.name, hand: b.hand, from: b.from, lands: b.lands, fastest: b.fastest, path: b.path, elbow: b.elbow }));
      V.per[f] = { clip: at, splats: sp.name, light: v.light ? light(v.light.from, f) : undefined, v: sp.meta.v ?? 1, frames: clip.frames.length, fps: clip.fps, events, blows, said: clip.said ?? null, metrics: m, most };
      console.log(`${it.id}/${v.id}/${f}: ${clip.frames.length} frames; upper arms behind their girdles at most ${most.armL[0]} (L, ${most.armL[1]}) / ${most.armR[0]} (R, ${most.armR[1]}) deg, waist ${most.waist[0]} deg (${most.waist[1]})`);
    }
    I.variants.push(V);
  }
  built.items.push(I);
}
// (every file's size, for the page's progress while it loads them)
built.sizes = {};
const walk = (d, rel) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name), r = `${rel}/${e.name}`; if (e.isDirectory()) walk(p, r); else built.sizes[r] = statSync(p).size; } };
walk(join(data, 'splats'), 'data/splats'); walk(join(data, 'clips'), 'data/clips'); if (lightDone.size) walk(join(data, 'light'), 'data/light');
put(join(data, 'catalog.json'), JSON.stringify(built));
console.log(`${built.items.length} items, ${splatsDone.size} splat sets -> ${data}`);

if (site !== 'off') {
  rmSync(join(out, 'assets'), { recursive: true, force: true });       // (the last build's bundles)
  execFileSync(join(HERE, 'node_modules/.bin/vite'), ['build', 'catalog', '--base', './', '--outDir', out, '--emptyOutDir', 'false', '--logLevel', 'warn'], { cwd: HERE, stdio: 'inherit' });
  if (!existsSync(join(out, 'index.html'))) throw new Error('the page was not built');
  console.log(`page -> ${out}/index.html`);
}
