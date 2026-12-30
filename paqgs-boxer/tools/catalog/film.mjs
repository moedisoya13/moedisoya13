/* The comparison films of the open-questions catalogue (catalog/open/open.json, `films`), shot with the game's own
   runtime (catalog/film.ts) through a flat camera: every pane of a film is filmed at the same width in metres and the
   same frame, and the panes stand side by side in one file, so the page plays them as one.

     node tools/catalog/film.mjs <out> [id,id,...|all] [films.json]      (films.json: another file of films, as open.json's)
       -> <out>/films/<id>.mp4 (H.264, 30 frames a second: one clip frame a picture, so half speed), <out>/films/<id>.jpg (its first picture)
          and <out>/films/<id>.json: its size, panes, first clip frame, frames, metres across
   Several runs with different ids may go side by side.
   FILM_KEEP=1: the frames as they were drawn stay in <out>/frames/<id>/<pane>_<frame>.jpg (two panes drawn alike are the same bytes).

   A film: { id, panes: [{ label, f, clip, splats, grad, mode, lit, com, light, own, shade, cast, key, cel, ...shot }], wide, at, off, yaw, pitch, follow, spin,
             range: [a, b], size: [w, h] }; a pane's own wide / yaw / pitch / at ... go before the film's.
     clip: 'git:<commit>:<path>' or a path in paqgs-boxer ({f}: the fighter); splats: 'git:<commit>' (public/splats of it)
     follow: the camera keeps to `at` frame by frame (else it holds at its middle over the range); spin: degrees turned over the film
     rest: standing with his arms down, not in the clip
     light: a folder of the light prototype's files (tools/mesh/light.py; in paqgs-boxer), with own (the paint without its
            shade), shade ('cel' | 'brush') and cast (the shadows he casts); key: where the key light is, cel: the shade's four numbers (src/splat.ts uCel)
     made: the command that makes this film instead of this file (a trial the runtime cannot draw); it is passed over here */
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), REPO = resolve(HERE, '..');
const [outArg, only0, from] = process.argv.slice(2), only = only0 === 'all' ? undefined : only0;
if (!outArg) { console.error('usage: node tools/catalog/film.mjs <out> [id,id,...]'); process.exit(2); }
const out = resolve(outArg), SS = 2;                                  // (drawn twice as large, then halved: smooth edges)
const git = (...a) => execFileSync('git', a, { cwd: REPO, maxBuffer: 1 << 28 });
const { films, defaults } = JSON.parse(readFileSync(from ? resolve(from) : join(HERE, 'catalog/open/open.json'), 'utf8'));
const pick = films.filter((f) => !f.made && (!only || only.split(',').includes(f.id)));
mkdirSync(join(out, 'films'), { recursive: true });

const server = await createServer({ root: HERE, configFile: false, logLevel: 'warn', server: { port: 5230 + (process.pid % 700), strictPort: false, host: '127.0.0.1', hmr: false } });
await server.listen();
const base = server.resolvedUrls.local[0] ?? server.resolvedUrls.network[0];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage();
let failed = 0;
pg.on('pageerror', (e) => { failed++; console.log('[pageerror]', e.message); });
pg.on('console', (m) => { if (m.type() === 'error') console.log('[page]', m.text()); });
// /film/splats/splats_<fighter>@<commit>.<ext> and /film/clip?<source>: taken out of the repository
await pg.route('**/film/**', async (route) => {
  const u = new URL(route.request().url()), at = decodeURIComponent(u.pathname);
  let m, body;
  if ((m = at.match(/\/film\/splats\/splats_(\w+)@([0-9a-f]+)(\..*|_atlas\.webp)$/))) body = git('show', `${m[2]}:paqgs-boxer/public/splats/splats_${m[1]}${m[3]}`);
  else if ((m = at.match(/\/film\/light\/([^/]+)\/(light_\w+(\.bin\.gz|_paint\.webp))$/))) body = readFileSync(resolve(HERE, decodeURIComponent(m[1]), m[2]));
  else if (at === '/film/clip') { const s = decodeURIComponent(u.search.slice(1)); body = s.startsWith('git:') ? git('show', s.slice(4)) : readFileSync(join(HERE, s)); }
  else return route.abort();
  await route.fulfill({ body, contentType: at.endsWith('.webp') ? 'image/webp' : at.endsWith('.gz') ? 'application/octet-stream' : 'application/json' });
});
await pg.goto(`${base}catalog/film.html`);
await pg.waitForFunction(() => !!window.__F, null, { timeout: 60000 });

for (const film of pick) {
  const t0 = Date.now(), [w, h] = film.size ?? [480, 540], [a, z] = film.range, n = z - a + 1, dir = join(out, 'frames', film.id);
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  for (const [k, p0] of film.panes.entries()) {
    const p = { ...film, ...p0 }, src = (p.clip ?? defaults.clip).replaceAll('{f}', p.f), commit = (p.splats ?? defaults.splats).replace(/^git:/, '');
    const pane = { splats: `${p.f}@${commit}`, clip: `/film/clip?${encodeURIComponent(src)}`, grad: p.grad, mode: p.mode, lit: p.lit, com: p.com,
      light: p.light ? `/film/light/${encodeURIComponent(encodeURIComponent(p.light))}/light_${p.f}` : undefined, own: p.own, shade: p.shade, cast: p.cast, key: p.key, cel: p.cel };
    for (let i = 0; i < n; i++) {
      const frame = p.still ?? a + i;
      const shot = { w: w * SS, h: h * SS, wide: p.wide / (p.scale ?? 1), at: p.at, off: p.off, yaw: (p.yaw ?? 0) + (p.spin ? (p.spin * i) / n : 0), pitch: p.pitch ?? 5, frame, rest: p.rest, hold: p.follow ? undefined : p.hold ?? [a, z] };
      const url = await pg.evaluate(([q, s]) => window.__F.draw(q, s), [pane, shot]);
      writeFileSync(join(dir, `${k}_${String(i).padStart(3, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }
  const inputs = film.panes.flatMap((_, k) => ['-framerate', '30', '-i', join(dir, `${k}_%03d.jpg`)]);
  const N = film.panes.length, graph = film.panes.map((_, k) => `[${k}:v]scale=${w}:${h}:flags=area[p${k}]`).join(';') + ';' + film.panes.map((_, k) => `[p${k}]`).join('') + (N > 1 ? `hstack=inputs=${N},` : '') + 'format=yuv420p[v]';
  const mp4 = join(out, 'films', `${film.id}.mp4`);
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', graph, '-map', '[v]', '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-g', '15', '-movflags', '+faststart', '-an', mp4], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg: ${film.id}`);
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-frames:v', '1', '-q:v', '4', join(out, 'films', `${film.id}.jpg`)], { stdio: 'inherit' });
  // (one file a film, so several runs can film side by side)
  writeFileSync(join(out, 'films', `${film.id}.json`), JSON.stringify({ w, h, n, first: a, still: !!film.rest, panes: film.panes.map((p) => ({ label: p.label, wide: +((p.wide ?? film.wide)).toFixed(2) })) }));
  if (!process.env.FILM_KEEP) rmSync(dir, { recursive: true, force: true });
  console.log(`${film.id}: ${N} x ${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
await b.close(); await server.close();
if (failed) { console.error(`${failed} page errors`); process.exit(1); }
