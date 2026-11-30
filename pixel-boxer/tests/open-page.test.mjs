/* The open-questions catalogue in a browser (open.html, src/open.mjs; headless Chromium through Playwright, as
   tests/pages.test.mjs): what the user picked on 2026-11-28 21:54 for the page itself (l-open = open-p1: “안 고른 것만” 보기 ·
   답한 카드 접기 · 묶음별 다음), at a phone's width (390 px):
     an answered card is its title on one line, a finger's height; pressed, it opens; 접기 folds it again; the card being
       answered does not fold under the finger, and is folded the next time the page is opened; picks and memos are saved
       as before (this browser's store: the page has no db here);
     “안 고른 것만” shows only the questions with no answer (no notes, no group with nothing left), keeps the card being
       answered, and is remembered on the next visit; with nothing left, the page says so;
     a group's “다음 안 고른 것” brings its next open question to just under the bar, skipping the answered, and from the
       first again after the last (three open questions in one group, put in for the test: the page's own data has one a
       group today);
   and nowhere does the page scroll sideways. With no Playwright here, each is skipped, and says so. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium = null;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  chromium = null;
}
const skip = !chromium && 'Playwright를 찾지 못함: 브라우저 시험은 건너뜀';
const TYPES = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.txt': 'text/plain', '.jpg': 'image/jpeg', '.webm': 'video/webm', '.png': 'image/png' };
const W = 390;

// a server for the folder; `change(path, text)`: what to serve instead of a file's text
async function serve(change = (u, t) => t) {
  const s = http.createServer(async (q, r) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname),
      f = path.join(root, u);
    if (!f.startsWith(root)) return r.writeHead(403).end();
    try {
      let body = await readFile(f);
      const type = TYPES[path.extname(f)] || 'application/octet-stream';
      if (/^text\/|javascript/.test(type)) body = change(u, body.toString('utf8'));
      r.writeHead(200, { 'content-type': type }).end(body);
    } catch {
      r.writeHead(404).end();
    }
  });
  await new Promise(res => s.listen(0, '127.0.0.1', res));
  return { url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() };
}
/* the page at a phone's width, with no motion (a jump is instant), in a browser whose store holds `saved` ({ picks, notes })
   and the switch `only` when the test starts; `run(page, open)`, where open() opens it again in the same browser */
async function withOpen(o, run) {
  const server = await serve(o.change),
    browser = await chromium.launch(),
    context = await browser.newContext({ viewport: { width: W, height: 780 }, reducedMotion: 'reduce' }),
    errors = [];
  await context.addInitScript(
    ([saved, only]) => {
      // (once for the browser: a page opened again finds what the one before left)
      if (localStorage.getItem('test.seeded')) return;
      localStorage.setItem('test.seeded', '1');
      localStorage.setItem('open-catalog.picks', JSON.stringify({ picks: saved.picks || {}, notes: saved.notes || {}, log: [], sent: [] }));
      localStorage.setItem('open-catalog.picks.only', only ? '1' : '0');
    },
    [o.saved || {}, !!o.only]
  );
  // (the fonts are not fetched: the page is the same without them)
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const open = async () => {
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(server.url + 'open.html');
    await page.waitForFunction(() => document.querySelector('.item') && /이 기기에만|저장할 곳/.test(document.getElementById('save').textContent), null, { timeout: 60000 });
    return page;
  };
  try {
    await run(await open(), open);
    assert.deepEqual(errors, [], 'no errors on the page');
  } finally {
    await browser.close();
    server.close();
  }
}
// (what the page shows of each card, the switch, the groups and the store; the page's width)
const look = page =>
  page.evaluate(() => {
    const box = el => (el && !el.hidden && el.getClientRects().length ? el.getBoundingClientRect() : null),
      seen = el => !!box(el) && box(el).height > 0;
    const cards = Object.fromEntries(
      [...document.querySelectorAll('.item')].map(el => {
        const fold = el.querySelector('.fold'),
          f = seen(fold) ? box(fold) : null;
        return [
          el.id.slice(2),
          {
            shown: seen(el),
            folded: el.classList.contains('folded'),
            answered: el.classList.contains('answered'),
            height: seen(el) ? Math.round(box(el).height) : 0,
            fold: f && { h: f.height, w: f.width, oneLine: getComputedStyle(fold).whiteSpace === 'nowrap', expanded: fold.getAttribute('aria-expanded') },
            choices: [...el.querySelectorAll('.opt, .chip, .memo textarea')].filter(seen).length,
            band: seen(el.querySelector('.band')),
            foldUp: seen(el.querySelector('.fold-up')) ? box(el.querySelector('.fold-up')).height : 0
          }
        ];
      })
    );
    let kept = null;
    try {
      kept = JSON.parse(localStorage.getItem('open-catalog.picks'));
    } catch {
      kept = 'blocked';
    }
    return {
      cards,
      groups: Object.fromEntries([...document.querySelectorAll('.group[data-g]')].map(g => [g.dataset.g, seen(g)])),
      toc: [...document.querySelectorAll('#toc a')].filter(seen).map(a => a.getAttribute('href').slice(3)),
      only: document.getElementById('only').getAttribute('aria-pressed'),
      onlyBox: (({ width, height }) => ({ width, height }))(document.getElementById('only').getBoundingClientRect()),
      none: seen(document.getElementById('none')),
      wide: document.documentElement.scrollWidth,
      view: innerWidth,
      kept
    };
  });
const noSideways = (r, when) => assert.ok(r.wide <= r.view, `${when}: the page is ${r.wide} px wide at ${r.view}`);

test('the open catalogue: an answered card folds to its title on one line, opens when pressed, and not under the finger', { skip, timeout: 240000 }, async () => {
  await withOpen({ saved: { picks: { 'screen-cut': 'drop', 'sound-mix': 'good', ...REWORK } } }, async (page, open) => {
    let r = await look(page);
    noSideways(r, 'opened');
    for (const id of ['screen-cut', 'sound-mix']) {
      const c = r.cards[id];
      assert.ok(c.shown && c.answered && c.folded, `${id}: answered, folded`);
      assert.equal(c.choices, 0, `${id}: no choices shown`);
      assert.ok(c.fold && c.fold.oneLine && c.fold.h >= 44 && c.fold.h <= 56 && c.fold.w >= 44, `${id}: its title on one line, a finger's size (${JSON.stringify(c.fold)})`);
      assert.equal(c.fold.expanded, 'false');
      assert.ok(Math.abs(c.height - (c.fold.h + 2)) <= 1, `${id}: the card is its title alone and its border (${c.height} px)`);
    }
    for (const id of ['l-sfx', 'free-3']) assert.ok(r.cards[id].shown && !r.cards[id].folded && r.cards[id].choices > 0, `${id}: not answered, open`);
    assert.ok(r.cards['sound-intro'].shown, 'a note is shown while the switch is off');

    // (pressed, the folded card opens with its choices and its band's 접기, a finger's size; 접기 folds it again)
    await page.click('#i-screen-cut .fold');
    r = await look(page);
    assert.ok(!r.cards['screen-cut'].folded && r.cards['screen-cut'].choices >= 3 && r.cards['screen-cut'].band, 'opened');
    assert.ok(r.cards['screen-cut'].foldUp >= 44, `접기 is ${r.cards['screen-cut'].foldUp} px high`);
    noSideways(r, 'a card opened');
    await page.click('#i-screen-cut .fold-up');
    r = await look(page);
    assert.ok(r.cards['screen-cut'].folded && r.cards['screen-cut'].choices === 0, 'folded again');

    // (a card answered now stays open under the finger, its band green; the pick and the memo are saved as before)
    await page.click('#i-l-sfx .chip[data-v="sfx-1"]');
    await page.fill('#i-free-3 textarea', '시험 메모');
    await page.click('#i-l-sfx h2');
    await page.waitForTimeout(900);
    r = await look(page);
    for (const id of ['l-sfx', 'free-3']) assert.ok(r.cards[id].answered && !r.cards[id].folded && r.cards[id].choices > 0 && r.cards[id].band, `${id}: answered just now, still open`);
    assert.equal(r.kept.picks['l-sfx'], 'sfx-1', 'the pick is saved');
    assert.equal(r.kept.notes['free-3'], '시험 메모', 'the memo is saved');
    assert.equal(r.kept.picks['screen-cut'], 'drop', 'what was saved before is kept');
    // (opened again, every card answered is folded)
    const again = await open();
    r = await look(again);
    for (const id of ['screen-cut', 'l-sfx', 'sound-mix', 'free-3']) assert.ok(r.cards[id].folded && r.cards[id].fold.oneLine, `${id}: folded when the page is opened again`);
    noSideways(r, 'all folded');
  });
});

/* (the five questions of the shift and wave rework plans, answered beforehand, so each scenario keeps the cards it was written for) */
const REWORK = { 'shift-hook-start': 'early', 'shift-hook-target': 'ribs', 'shift-dark': 'no', 'wip-wave-near': 'near', 'wip-wave-count': 'ok', 'wip-shift-upper': 'lead-ribs', 'wip-roll-count': '2-4', 'pinned-turn': 'half', 'leap-values': 'keep', 'late-rise-prone': 'accept', 'wave-liver': 'fix', 'del-session-1130': 'hold', 'del-ref-open-done': 'hold', 'del-input-mjs': 'hold', 'del-wip-patches': 'hold' };
test('the open catalogue: 안 고른 것만 shows only the questions with no answer, keeps the one being answered, and is remembered', { skip, timeout: 240000 }, async () => {
  await withOpen({ saved: { picks: { 'screen-cut': 'drop', 'sound-mix': 'good', ...REWORK } } }, async (page, open) => {
    let r = await look(page);
    assert.equal(r.only, 'false');
    assert.ok(r.onlyBox.height >= 44 && r.onlyBox.width >= 44, `the switch is ${r.onlyBox.width}x${r.onlyBox.height} px`);
    await page.click('#only');
    r = await look(page);
    assert.equal(r.only, 'true');
    assert.deepEqual(Object.keys(r.cards).filter(id => r.cards[id].shown), ['l-sfx', 'free-3'], 'only what has no answer');
    assert.deepEqual(r.groups, { wip: false, stage: false, look: true, now: false, dispose: false, free: true }, 'a group with nothing left is not shown');
    assert.deepEqual(r.toc, ['look', 'free'], 'nor its line in 차례');
    assert.equal(r.none, false);
    noSideways(r, 'the switch on');

    // (the card answered now stays; 다음 안 고른 것 lets it go)
    await page.click('#i-l-sfx .chip[data-v="sfx-2"]');
    r = await look(page);
    assert.ok(r.cards['l-sfx'].shown && r.cards['l-sfx'].answered && !r.cards['l-sfx'].folded, 'answered under the finger, still shown');
    await page.click('.group [data-next="free"]');
    r = await look(page);
    assert.deepEqual(Object.keys(r.cards).filter(id => r.cards[id].shown), ['free-3'], 'let go by 다음 안 고른 것');
    assert.deepEqual(r.groups, { wip: false, stage: false, look: false, now: false, dispose: false, free: true });

    // (the next visit finds it on; with every question answered, the page says there is nothing left)
    const again = await open();
    r = await look(again);
    assert.equal(r.only, 'true', 'remembered');
    assert.deepEqual(Object.keys(r.cards).filter(id => r.cards[id].shown), ['free-3']);
    await again.fill('#i-free-3 textarea', '다 됨');
    await again.click('#only');
    await again.click('#only');
    r = await look(again);
    assert.deepEqual(Object.keys(r.cards).filter(id => r.cards[id].shown), [], 'nothing left');
    assert.equal(r.none, true, 'and the page says so');
    noSideways(r, 'nothing left');
    // (off: every card again, the answered folded)
    await again.click('#only');
    r = await look(again);
    assert.equal(r.only, 'false');
    assert.ok(Object.values(r.cards).every(c => c.shown), 'all shown');
    assert.equal(r.none, false);
  });
});

/* (three open questions and one answered in one group: two cards put before screen-cut in the data the page is served) */
const EXTRA = ['next-a', 'next-b', 'next-c']
  .map(id => `{ id: '${id}', group: 'stage', title: '시험 카드 ${id}', state: '${'다음 안 고른 것의 시험. '.repeat(12)}', opts: [['x', '엑스', ''], ['y', '와이', '']], star: '', why: '★ 없음' },`)
  .join('\n');
const withExtra = (u, t) => (u === '/src/open.data.mjs' ? t.replace('const STAGE = [', 'const STAGE = [\n' + EXTRA) : t);
test('the open catalogue: 다음 안 고른 것 brings the group\'s next open question under the bar, skipping the answered, then round again', { skip, timeout: 240000 }, async () => {
  assert.ok((await readFile(path.join(root, 'src/open.data.mjs'), 'utf8')).includes('const STAGE = ['), 'the data still has its STAGE group to put the test cards in');
  await withOpen({ change: withExtra, saved: { picks: { 'next-b': 'x', ...REWORK } } }, async page => {
    // (the question gone to: it has the focus, and where its top is against the bar's foot)
    const at = () =>
      page.evaluate(() => {
        const el = document.activeElement,
          bar = document.querySelector('.bar').getBoundingClientRect();
        return { id: el && el.id ? el.id.slice(2) : null, top: el ? el.getBoundingClientRect().top : null, foot: bar.bottom };
      });
    const under = a => assert.ok(a.top >= a.foot - 0.5 && a.top <= a.foot + 16, `${a.id}: its top ${a.top.toFixed(1)} just under the bar's foot ${a.foot.toFixed(1)}`);
    const head = page.locator('.group [data-next="stage"]'),
      foot = id => page.locator(`#i-${id} .foot [data-next]`);
    for (const b of [head, foot('next-a')]) {
      const box = await b.boundingBox();
      assert.ok(box.height >= 44 && box.width >= 44, `다음 안 고른 것 is ${box.width}x${box.height} px`);
    }
    assert.match(await head.innerText(), /다음 안 고른 것 · 3/, 'by the title: how many are left in the group');
    assert.match(await foot('next-a').innerText(), /다음 안 고른 것 · 2/, 'at a card\'s foot: how many others');
    // (by the title: the first; then from each card's foot the next, next-b answered and skipped, and round again)
    await head.click();
    const seen = [await at()];
    for (let i = 0; i < 3; i++) {
      await foot(seen[seen.length - 1].id).click();
      seen.push(await at());
    }
    seen.forEach(under);
    assert.deepEqual(seen.map(a => a.id), ['next-a', 'next-c', 'screen-cut', 'next-a'], 'in order, the answered one skipped, from the first again after the last');
    // (another group's goes to its own open question; a card alone in its group has nowhere to go)
    await page.locator('.group [data-next="look"]').click();
    under(await at());
    assert.equal((await at()).id, 'l-sfx');
    assert.equal(await foot('l-sfx').isDisabled(), true, 'nothing else open in its group');
    assert.match(await foot('l-sfx').innerText(), /없음/);
    // (an answer taken back puts the card back among the open; a card answered and let go folds)
    await page.click('#i-next-b .fold');
    await page.click('#i-next-b .opt[data-v="x"]');
    assert.match(await head.innerText(), /다음 안 고른 것 · 4/);
    await page.click('#i-next-a .opt[data-v="y"]');
    assert.equal(await page.evaluate(() => document.getElementById('i-next-a').classList.contains('folded')), false, 'held while it is answered');
    await foot('next-a').click();
    const a = await at();
    under(a);
    assert.equal(a.id, 'next-b');
    assert.equal(await page.evaluate(() => document.getElementById('i-next-a').classList.contains('folded')), true, 'let go, it folds');
    noSideways(await look(page), 'after the jumps');
  });
});
