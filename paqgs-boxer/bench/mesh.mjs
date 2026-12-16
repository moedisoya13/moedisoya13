// node bench/mesh.mjs <out>   (needs `npm run bench` running; tools/mesh/runtime_qc.py writes <out>/views.json and runs this)
// Draws each view of <out>/views.json with the runtime (bench/mesh.ts) into <out>/browser/<file>, and the centre of mass
// in the statue and each pose into <out>/browser/com.json.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const { views, poses } = JSON.parse(fs.readFileSync(`${out}/views.json`));
fs.mkdirSync(`${out}/browser`, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1200, height: 1600 } });
pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
await pg.goto('http://localhost:5198/bench/mesh.html');
await pg.waitForFunction(() => !!window.__M);
const com = {};
const show = (rots) => pg.evaluate((r) => { window.__M.bind(!r); if (r) window.__M.pose(r); }, rots);
for (const name of [...new Set(views.map((v) => v.name))]) {
  console.log(name, await pg.evaluate((n) => window.__M.load(n), name));
  com[name] = {};
  for (const v of views.filter((v) => v.name === name)) {
    await show(v.rots);
    const url = await pg.evaluate(([w, h, p, c, y]) => window.__M.ortho(w, h, p, c, y), [v.w, v.h, v.ppm, v.centre3, (v.yaw * Math.PI) / 180]);
    fs.writeFileSync(`${out}/browser/${v.file}`, Buffer.from(url.split(',')[1], 'base64'));
  }
  for (const [pose, rots] of Object.entries(poses)) { await show(rots); com[name][pose] = await pg.evaluate(() => window.__M.com()); }
}
await b.close();
fs.writeFileSync(`${out}/browser/com.json`, JSON.stringify(com, null, 1));
