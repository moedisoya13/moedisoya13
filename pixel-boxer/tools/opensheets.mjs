#!/usr/bin/env node
/* The side-by-side animations of the open-questions catalogue that come from a scripted exchange (src/open.clips.mjs, the
   groups with a `sheet`): each build of a group plays the same catalogue script over the same seconds, drawn by the game's
   own renderer on the contact-sheet page (review.html, src/review.mjs), one picture every 1/fps s; each picture of the
   sheet is cut out and the pictures made a video, docs/ref/open/<clip id>.webm (VP9), with a poster <clip id>.jpg. Every
   build of a group is drawn with the same page options, so every video of the group has the same size and the catalogue
   stands them side by side at one width on one clock.
     node tools/opensheets.mjs shift wave            record those groups (every clip of each)
       --only <clip id>,<clip id>                     only those clips
   A clip's build (`build`): null, this checkout as committed (git archive HEAD); { commit }: the checkout at that commit;
   { patch }: this checkout as committed with that patch (a file of pixel-boxer/, its paths from the repository's root)
   applied. Each is unpacked into the system's temporary space (this checkout's own files are never touched), served from
   there and drawn in headless Chromium; the folder is taken away after.
   A group's `sheet`: { entry (a review.html script id), from, to (seconds of the run), fps, q (more of review.html's options,
   e.g. 'bearing=1' or 'turn=1') }. */
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { GROUPS } from '../src/open.clips.mjs';

const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  repo = path.join(here, '..'),
  require = createRequire(import.meta.url),
  args = process.argv.slice(2),
  only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null,
  names = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--only'),
  TYPES = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.txt': 'text/plain', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

// (a build unpacked: its pixel-boxer folder)
function unpack(build) {
  const dir = mkdtempSync(path.join(tmpdir(), 'opensheets-'));
  const tar = execFileSync('git', ['-C', repo, 'archive', build && build.commit ? build.commit : 'HEAD', 'pixel-boxer'], { maxBuffer: 1 << 30 });
  execFileSync('tar', ['-x', '-C', dir], { input: tar, maxBuffer: 1 << 30 });
  if (build && build.patch) execFileSync('git', ['apply', '--whitespace=nowarn', path.join(here, build.patch)], { cwd: dir });
  return { dir, root: path.join(dir, 'pixel-boxer') };
}

function serve(root) {
  const srv = createServer((req, res) => {
    const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!p.startsWith(root) || !existsSync(p)) return res.writeHead(404), res.end();
    res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
    res.end(readFileSync(p));
  }).listen(0);
  return srv;
}

const { chromium } = require('playwright');
const browser = await chromium.launch();
const out = path.join(here, 'docs/ref/open');
mkdirSync(out, { recursive: true });
for (const name of names) {
  const g = GROUPS[name];
  if (!g || !g.sheet) throw new Error(`no sheet group ${name}`);
  const s = g.sheet,
    n = Math.round((s.to - s.from) * s.fps) + 1;
  for (const clip of g.clips) {
    if (only && !only.includes(clip.id)) continue;
    const { dir, root } = unpack(clip.build);
    const srv = serve(root),
      page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const q = `entry=${encodeURIComponent(s.entry)}&from=${s.from}&to=${s.to}&n=${n}&cols=8${s.q ? '&' + s.q : ''}`;
    await page.goto(`http://localhost:${srv.address().port}/review.html?${q}`);
    try {
      await page.waitForFunction(() => globalThis.__review && globalThis.__review.ready, null, { timeout: 300000 });
    } catch (e) {
      throw new Error(`${clip.id}: the sheet did not draw (${errors.join('; ') || e.message})`);
    }
    const keep = mkdtempSync(path.join(tmpdir(), 'opensheets-frames-')),
      figs = page.locator('figure:not(.cell)');
    const count = await figs.count();
    for (let i = 0; i < count; i++) await figs.nth(i).screenshot({ path: path.join(keep, String(i).padStart(4, '0') + '.png') });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(s.fps), '-i', path.join(keep, '%04d.png'), '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-pix_fmt', 'yuv420p', path.join(out, clip.id + '.webm')]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(keep, String(Math.floor(count * 0.6)).padStart(4, '0') + '.png'), '-q:v', '3', path.join(out, clip.id + '.jpg')]);
    console.log(`${clip.id}: ${count} pictures${errors.length ? ' (page errors: ' + errors.join('; ') + ')' : ''}`);
    await page.close();
    srv.close();
    rmSync(keep, { recursive: true, force: true });
    rmSync(dir, { recursive: true, force: true });
  }
}
await browser.close();
