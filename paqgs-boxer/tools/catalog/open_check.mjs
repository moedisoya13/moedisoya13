/* The open-questions page (catalog/open/index.html) tried in a browser against a stand-in for the artifact's store and
   comments: no answer may get lost or go out wrong. Films are not needed.

     node tools/catalog/open_check.mjs [<folder for screenshots>]      exit code 1 if a case fails */
import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), shots = process.argv[2];
const O = JSON.parse(readFileSync(join(HERE, 'catalog/open/open.json'), 'utf8'));
const films = Object.fromEntries(O.films.map((f) => f.made ? { ...f, range: [60, 80], panes: ['a', 'b'].map((label) => ({ label, wide: 0.24 })) } : f).map((f) => [f.id, { w: 48, h: 54, n: 3, first: f.range[0], still: !!f.rest, panes: f.panes.map((p) => ({ label: p.label, wide: +(p.wide ?? f.wide).toFixed(2) })) }]));
const data = JSON.stringify({ built: '-', commit: 'check', groups: O.groups, questions: O.questions, films });
const srv = createServer((q, r) => {
  if (q.url === '/') { r.setHeader('content-type', 'text/html'); r.end(readFileSync(join(HERE, 'catalog/open/index.html'))); }
  else if (q.url === '/data.json') r.end(data); else { r.statusCode = 404; r.end(); }
}).listen(0, '127.0.0.1');
await new Promise((r) => srv.on('listening', r));
const url = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch();

/** a viewer with a browser of their own; the store outlives page loads. w.db: is there one; w.fail: writes refused;
    w.delay: ms before it answers */
async function world(size) {
  const store = {}, sent = [], w = { store, sent, db: true, fail: false, delay: 0 }, ctx = await b.newContext({ viewport: size ?? { width: 1100, height: 900 } });
  await ctx.route(/googleapis|gstatic/, (r) => r.abort());
  await ctx.exposeFunction('__set', async (p, d) => { if (w.fail) throw new Error('unavailable'); if (w.slowWrite) await new Promise((r) => setTimeout(r, w.slowWrite)); store[p] = d; });
  await ctx.exposeFunction('__all', () => Object.entries(store).filter(([k]) => k.startsWith('answers/')).map(([k, d]) => [k.slice(8), d]));
  await ctx.exposeFunction('__cfg', () => ({ db: w.db, delay: w.delay }));
  await ctx.exposeFunction('__sent', (t) => { sent.push(t); });
  await ctx.addInitScript(() => {
    const subs = [], snap = async (n) => { const a = await window.__all(); n({ empty: !a.length, metadata: { fromCache: false }, docs: a.map(([id, d]) => ({ id, exists: true, data: () => Object.freeze(d) })) }); };
    window.claude = { use: async (k) => {
      const c = await window.__cfg();
      if (k === 'comments') return { canSendToClaude: async () => 'available', anchorFor: async () => ({}), sendToClaude: async (m) => window.__sent(m.text) };
      if (k !== 'db' || !c.db) return null;
      return { collection: () => ({ onSnapshot: (n, e) => { window.__drop = () => e({ code: 'unavailable' }); setTimeout(() => { subs.push(n); snap(n); }, c.delay); } }),
        doc: (p) => ({ set: async (d) => { await window.__set(p, d); if (p.startsWith('answers/')) for (const n of subs) snap(n); } }) };
    } };
  });
  w.open = async () => { const p = await ctx.newPage(); w.errors ??= []; p.on('pageerror', (e) => w.errors.push(e.message)); await p.goto(url); await p.waitForSelector('#q-waist'); await p.waitForTimeout(150 + (w.delay < 1000 ? w.delay : 0)); return p; };
  w.close = () => ctx.close(); return w;
}
const see = (p, id) => p.evaluate((q) => ({ picked: [...document.querySelectorAll(`#q-${q} input:checked`)].map((x) => x.value), memo: document.getElementById(`m-${q}`).value, state: document.getElementById(`s-${q}`).textContent }), id);
const pick = (p, q, o) => p.locator(`#o-${q}-${o}`).check(), rest = (p, ms = 250) => p.waitForTimeout(ms);
const send = async (p, w) => { await p.click('#send'); await p.waitForFunction(() => /제출했|제출하지/.test(document.getElementById('barsay').textContent), null, { timeout: 30000 }); return Object.entries(w.store).filter(([k]) => k.startsWith('submissions/')).at(-1)?.[1]; };
let bad = 0; const J = JSON.stringify;
const is = (what, got, want) => { const ok = J(got) === J(want); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : `: ${J(got)}, not ${J(want)}`}`); };

const cases = {
  async 'no store on the first visit'() {
    const w = await world(); w.db = false; let p = await w.open(); await pick(p, 'waist', '55'); await p.fill('#m-waist', '메모'); await p.locator('#m-waist').blur(); await rest(p); await p.close();
    w.db = true; p = await w.open(); const s = await see(p, 'waist'); is('the answer is back', [s.picked, s.memo], [['55'], '메모']); is('and in the store', w.store['answers/waist']?.choice, ['55']);
    await pick(p, 'order', 'light'); await rest(p); const o = await send(p, w); is('and goes out', [o.answers.waist?.choice, o.open.includes('waist')], [['55'], false]); return w;
  },
  async 'what an older page kept in the browser'() {
    const w = await world(); let p = await w.open(); await p.evaluate(() => localStorage.setItem('paqgs-open-answers', JSON.stringify([['waist', { choice: ['55'], memo: '' }], ['shadow', { choice: ['soft'], memo: 'x' }]]))); await p.close();
    w.store['answers/shadow'] = { choice: ['cel'], memo: '', at: '2026-12-27 10:00' }; p = await w.open(); await rest(p);
    is('taken in where the store has none', w.store['answers/waist']?.choice, ['55']); is('the store goes first where it has one', (await see(p, 'shadow')).picked, ['cel']); return w;
  },
  async 'connection lost, then opened again'() {
    const w = await world(); let p = await w.open(); await pick(p, 'waist', '45'); await rest(p); await p.evaluate(() => window.__drop()); await pick(p, 'shadow', 'brush'); await rest(p);
    is('kept out of the store', w.store['answers/shadow'], undefined); await p.close(); p = await w.open(); await rest(p); is('stored on the next visit', w.store['answers/shadow']?.choice, ['brush']); return w;
  },
  async 'a note typed and the page closed at once'() {
    const w = await world(); let p = await w.open(); await p.fill('#m-free', '링은 어둡게'); await p.close({ runBeforeUnload: false }); p = await w.open(); await rest(p);
    is('the note is back', await p.inputValue('#m-free'), '링은 어둡게'); is('and in the store', w.store['answers/free']?.memo, '링은 어둡게'); return w;
  },
  async 'a refused write'() {
    const w = await world(); let p = await w.open(); w.fail = true; await pick(p, 'gloves', 'glove'); await rest(p); is('says so', /저장하지 못했습니다/.test((await see(p, 'gloves')).state), true); await p.close();
    w.fail = false; p = await w.open(); await rest(p); is('stored on the next visit', w.store['answers/gloves']?.choice, ['glove']); return w;
  },
  async 'a refused write, then sent'() {
    const w = await world(), p = await w.open(); w.fail = true; await pick(p, 'gloves', 'glove'); await rest(p); w.fail = false; const o = await send(p, w);
    is('stored and sent', [w.store['answers/gloves']?.choice, o.answers.gloves?.choice, w.sent.length], [['glove'], ['glove'], 1]); return w;
  },
  async 'sent before the store has answered'() {
    const w = await world(); w.store['answers/waist'] = { choice: ['55'], memo: '', at: '-' }; w.store['answers/order'] = { choice: ['audit'], memo: '', at: '-' }; w.delay = 3000;
    const p = await w.open(); await pick(p, 'shadow', 'cel'); const o = await send(p, w); is('the stored answers go out too', [o.answers.waist?.choice, o.answers.order?.choice, o.answers.shadow?.choice, o.open.includes('waist')], [['55'], ['audit'], ['cel'], false]); return w;
  },
  async 'an answer closed by another'() {
    const w = await world(), p = await w.open(); await pick(p, 'boss-height', '190'); await pick(p, 'boss-model', 'redo'); await rest(p); const o = await send(p, w);
    is('not sent, but named', [o.answers['boss-height'], o.open.includes('boss-height'), o.closed], [undefined, false, ['boss-height']]); return w;
  },
  async 'an answer taken back'() {
    const w = await world(), p = await w.open(); await pick(p, 'cleanup', 'list'); await rest(p); await p.click('#c-cleanup'); await rest(p); is('unanswered again', [(await see(p, 'cleanup')).picked, w.store['answers/cleanup']?.choice], [[], []]);
    const o = await (async () => { await pick(p, 'waist', '45'); await rest(p); return send(p, w); })(); is('and open in what is sent', [o.answers.cleanup, o.open.includes('cleanup')], [undefined, true]); return w;
  },
  async 'filled with the recommended, taken back'() {
    const w = await world(), p = await w.open(); await pick(p, 'waist', '55'); await rest(p); await p.click('#fill'); await rest(p, 600); const n = await p.evaluate(() => document.getElementById('count').textContent);
    is('all answered', /^답 (\d+) \/ \1$/.test(n), true); await p.click('#fill'); await rest(p, 600); is('only the first left', [await p.evaluate(() => document.getElementById('count').textContent.split(' ')[1]), (await see(p, 'waist')).picked], ['1', ['55']]); return w;
  },
  async 'changed twice while the store is slow'() {
    const w = await world(), p = await w.open(); w.slowWrite = 200; await pick(p, 'waist', '45'); await rest(p, 60); await pick(p, 'waist', '55'); await rest(p, 900); is('the last one stays', [(await see(p, 'waist')).picked, w.store['answers/waist'].choice], [['55'], ['55']]); return w;
  },
  async 'captions'() {
    const w = await world(), p = await w.open(); const odd = O.films.filter((f) => !f.made && new Set(f.panes.map((x) => x.wide ?? f.wide)).size > 1).map((f) => f.id);
    is('no film with panes of two widths left in the catalogue', odd, []); return w;
  },
};
for (const [name, run] of Object.entries(cases)) { console.log(name); const w = await run(); is('no script error', w.errors, []); await w.close(); }
if (shots) {
  mkdirSync(shots, { recursive: true });
  for (const [n, size] of [['wide', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const w = await world(size), p = await w.open(); await pick(p, 'cleanup', 'list'); await rest(p); is(`${n}: nothing wider than the screen`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await p.locator('#q-cleanup').scrollIntoViewIfNeeded(); await p.screenshot({ path: join(shots, `${n}.png`) }); await w.close();
  }
}
await b.close(); srv.close(); console.log(bad ? `${bad} wrong` : 'all right'); process.exit(bad ? 1 : 0);
