// node bench/clip.mjs <clip.json> <out> [yaws=35,90] [ppm=300] [w=480] [h=660]   (needs `npm run bench` running)
// Plays a baked clip (tools/motion/bake.mjs) on its model with the runtime (bench/mesh.ts): every frame drawn from each
// yaw into <out>/<model>_y<yaw>_<frame>.png (orthographic, `ppm` pixels a metre, the floor 6 % up from the bottom), and
// the centre of mass as the runtime has it in every frame into <out>/<model>_com.json (tools/motion/clip_qc.py's is
// held against it).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [clipAt, out, yaws = '35,90', ppm = '300', w = '480', h = '660'] = process.argv.slice(2);
const clip = JSON.parse(fs.readFileSync(clipAt, 'utf8'));
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1200, height: 1600 } });
pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
await pg.goto('http://localhost:5198/bench/mesh.html');
await pg.waitForFunction(() => !!window.__M);
console.log(clip.model, await pg.evaluate((n) => window.__M.load(n), clip.model));
// (the picture's middle: over where the clip begins, a little ahead, the floor near the bottom)
const centre = [0, (+h * 0.44) / +ppm, 0.15 * clip.scale], com = [];
for (let i = 0; i < clip.frames.length; i++) {
  const f = clip.frames[i];
  await pg.evaluate(([m, q]) => window.__M.frame(m, q), [f.move, f.q]);
  com.push(await pg.evaluate(() => window.__M.com()));
  for (const yaw of yaws.split(',')) {
    const url = await pg.evaluate(([W, H, p, c, y]) => window.__M.ortho(W, H, p, c, y), [+w, +h, +ppm, centre, (+yaw * Math.PI) / 180]);
    fs.writeFileSync(`${out}/${clip.model}_y${yaw}_${String(i).padStart(3, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
}
await b.close();
fs.writeFileSync(`${out}/${clip.model}_com.json`, JSON.stringify(com));
console.log(`${clip.frames.length} frames, yaws ${yaws}, floor at ${Math.round(+h * 0.94)} px`);
