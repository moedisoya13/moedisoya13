// node bench/check.mjs <debugDir> <outDir>   (needs `npm run bench` running)
// Renders each model's bind pose as the sheet was drawn and writes it beside the source for
// tools/compare.py, plus turn-arounds.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dbg, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1200, height: 1600 } });
pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
await pg.goto('http://localhost:5198/bench/index.html');
await pg.waitForFunction(() => !!window.__S);
const save = (url, f) => fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
for (const name of ['infighter', 'outboxer']) {
  const m = JSON.parse(fs.readFileSync(`${dbg}/${name}_map.json`));
  console.log(name, await pg.evaluate((n) => window.__S.load(n), name));
  await pg.evaluate((n) => window.__S.bind(n, true), name);
  // (sheet pixel i is centred on i; canvas pixel i on i + 0.5)
  const topY = (m.sole - m.collar) * m.squash * m.S + (m.collar + 0.5) * m.S; m.cx += 0.5;
  save(await pg.evaluate(([w, h, S, cx, top]) => window.__S.ortho(w, h, S, cx, top), [m.W, m.H, m.S, m.cx, topY]), `${out}/${name}_front.png`);
  // turn-around at 2 mm per pixel
  const mpp = 0.002 * (name === 'outboxer' ? 1.1 : 1), W = 620, H = 1000;
  for (const [tag, on] of [['bind', true], ['rest', false]]) {
    await pg.evaluate(([n, o]) => window.__S.bind(n, o), [name, on]);
    for (const yaw of [0, 45, 90, 135, 180, 270]) save(await pg.evaluate(([w, h, s, y]) => window.__S.ortho(w, h, s, w / 2, h * s - 0.03, y * Math.PI / 180, 0.12), [W, H, mpp, yaw]), `${out}/${name}_${tag}_${yaw}.png`);
  }
}
await b.close();
