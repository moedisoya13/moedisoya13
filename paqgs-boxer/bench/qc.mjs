// node bench/qc.mjs <outDir>   (needs `npm run bench` running)
// QC renders of each painted model: the sheet's pose all the way round, and two fighting poses (a guard, a straight) from
// the sides a fight is watched from. tools/qc.py lays them out as one sheet a model.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const POSES = {
  sheet: null,
  guard: { thighL: [-0.55, 0, 0.1], shinL: [0.7, 0, 0], thighR: [-0.15, 0, -0.12], shinR: [0.5, 0, 0], abd: [0.12, -0.35, 0], chest: [0.1, -0.25, 0],
           upperL: [-1.15, 0, 0.35], foreL: [-2.0, 0, 0], upperR: [-0.85, 0, -0.45], foreR: [-2.25, 0, 0] },
  straight: { thighL: [-0.5, 0, 0.1], shinL: [0.55, 0, 0], thighR: [0.25, 0, -0.1], shinR: [0.35, 0, 0], abd: [0.15, 0.45, 0], chest: [0.12, 0.5, 0],
              upperL: [-1.0, 0, 0.4], foreL: [-2.1, 0, 0], upperR: [-1.55, 0, -0.1], foreR: [-0.1, 0, 0] },
};
const YAWS = { sheet: [0, 45, 90, 135, 180, 225, 270, 315], guard: [20, 70, 110, 200, 290], straight: [20, 70, 110, 200, 290] };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1200, height: 1600 } });
pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
await pg.goto('http://localhost:5198/bench/index.html');
await pg.waitForFunction(() => !!window.__S);
for (const name of ['infighter', 'outboxer']) {
  await pg.evaluate((n) => window.__S.load(n), name);
  const mpp = 0.002 * (name === 'outboxer' ? 1.1 : 1), W = 640, H = 1040;
  for (const [pose, rot] of Object.entries(POSES)) {
    await pg.evaluate(([n, on, r]) => { window.__S.bind(n, on); if (r) window.__S.pose(r); }, [name, !rot, rot]);
    for (const yaw of YAWS[pose]) {
      const url = await pg.evaluate(([w, h, s, y]) => window.__S.ortho(w, h, s, w / 2, h * s - 0.03, (y * Math.PI) / 180, 0.1), [W, H, mpp, yaw]);
      fs.writeFileSync(`${out}/${name}_${pose}_${yaw}.png`, Buffer.from(url.split(',')[1], 'base64'));
    }
  }
}
await b.close();
