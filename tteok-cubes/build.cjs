// Renders every tteok cube asset with headless Chromium.
//   node build.cjs [--size 1024] [--only id,id] [--out assets] [--preview]
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const SIZE = +opt('size', 1024);
const ONLY = opt('only', '');
const PREVIEW = args.includes('--preview');
const OUT = path.resolve(__dirname, opt('out', 'assets'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const p = path.normalize(path.join(__dirname, decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(__dirname) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

const save = (file, dataUrl) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
};

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/src/page.html`);
  await page.waitForFunction(() => window.api && window.ready);
  await page.evaluate(() => window.ready);
  let list = await page.evaluate(() => window.api.list());
  if (ONLY) list = list.filter((d) => ONLY.split(',').includes(d.id));
  const get = (name, type, q, scale) => page.evaluate(([n, t, qq, s]) => window.api.get(n, t, qq, s), [name, type, q, scale]);

  for (const d of list) {
    const t0 = Date.now();
    await page.evaluate(([id, s]) => window.api.build(id, s, s), [d.id, SIZE]);
    const dir = path.join(OUT, d.id);
    if (PREVIEW) {
      save(path.join(dir, 'sheet.jpg'), await get(`${d.id}/sheet`, 'image/jpeg', 0.88, 1));
    } else {
      for (const f of ['front', 'back', 'right', 'left', 'top', 'bottom']) {
        save(path.join(dir, 'icon', `${f}.webp`), await get(`${d.id}/icon_${f}`, 'image/webp', 0.9));
        save(path.join(dir, 'texture', `${f}.jpg`), await get(`${d.id}/tex_${f}`, 'image/jpeg', 0.93));
      }
      save(path.join(dir, 'cube.png'), await get(`${d.id}/cube`, 'image/png'));
      save(path.join(dir, 'turntable.webp'), await get(`${d.id}/turntable`, 'image/webp', 0.9));
      save(path.join(dir, 'sheet.jpg'), await get(`${d.id}/sheet`, 'image/jpeg', 0.9));
      const glb = await page.evaluate(([id]) => window.api.glb(id, 1024), [d.id]);
      fs.writeFileSync(path.join(dir, `${d.id}.glb`), Buffer.from(glb, 'base64'));
    }
    console.log(`${d.id} ${d.ko} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  await page.evaluate(() => window.api.overview());
  save(path.join(OUT, 'overview.jpg'), await get('overview', 'image/jpeg', 0.9));
  save(path.join(OUT, 'icons.jpg'), await get('icons', 'image/jpeg', 0.9));
  if (!PREVIEW) fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(list, null, 2) + '\n');
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
