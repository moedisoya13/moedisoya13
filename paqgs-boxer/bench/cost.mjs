// What the light costs to draw: node bench/cost.mjs [n=12] (starts its own server; public/splats, public/light, public/clips)
// Each look (src/splat.ts LOOKS) and cel with cast shadows, against the painter's paint, for one fighter filling the
// picture and for two at the size a match is likely to be seen at. Here on a computer without a graphics card (the
// numbers in milliseconds are the processor's; what carries over is how the looks compare).
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const n = Number(process.argv[2] ?? 12), root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({ root, configFile: false, logLevel: 'warn', server: { port: 5230 + (process.pid % 700), host: '127.0.0.1', hmr: false } });
await server.listen();
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage(); let bad = 0;
pg.on('pageerror', (e) => { bad++; console.log('[pageerror]', e.message); }); pg.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('[page]', m.text().slice(0, 600)); } });
await pg.goto(`${server.resolvedUrls.local[0]}bench/mesh.html`); await pg.waitForFunction(() => !!window.__M);
const looks = [{ look: 'painted' }, { look: 'own' }, { look: 'cel' }, { look: 'cel', cast: true }];
for (const [say, names, w, h, wide] of [['one, large (720 x 960)', ['boss'], 720, 960, 1.6], ['two (1280 x 720)', ['boss', 'outboxer'], 1280, 720, 4.2]]) {
  const r = await pg.evaluate((a) => window.__M.cost(...a), [names, looks, w, h, wide, n]);
  console.log(say + ': ' + r.map((x) => `${x.look}${x.cast ? ' + cast' : ''} ${x.median.toFixed(0)} ms (least ${x.least.toFixed(0)}; ${(100 * (x.median / r[0].median - 1)).toFixed(0)} %)`).join(', '));
}
await b.close(); await server.close(); if (bad) process.exit(1);
