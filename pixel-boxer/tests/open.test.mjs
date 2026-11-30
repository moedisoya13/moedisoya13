// The open-questions catalogue (open.html, src/open.mjs, src/open.data.mjs; docs/open-catalog.md): its data is well formed
// (ids unique, every follow-up opened by an answer its parent has, every comparison it names recorded or registered, ★ one of
// the options), every old item still open is carried and none decided is; the answers' text (what 제출 sends and 답 복사
// copies) holds every pick and every memo of an open question; every card answered by a 제출 (11-28 02:02 and 21:54) is
// decided with its pick and memo as sent and is no longer asked; nothing counts as picked until it is picked, and the stars
// button picks only when pressed; and the page is made as an artifact with every file it loads. (The page in a browser:
// tests/open-page.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { GROUPS, CARDS, QUESTIONS, DECIDED_LIST, ANSWERS_1128, ANSWERS_1128B, STORE, SEND, MODELS, question, live, counts, starRest, answersText } from '../src/open.data.mjs';
import { GROUPS as CLIPS } from '../src/open.clips.mjs';
import { ITEMS } from '../src/open.old.data.mjs';
import { CLIPS as OLD_CLIPS } from '../src/clips.data.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('ids are unique and every card is in a group', () => {
  const ids = [...CARDS.map((c) => c.id), ...QUESTIONS.filter((q) => q.parent).map((q) => q.id)];
  assert.equal(new Set(ids).size, ids.length, 'a duplicate id');
  const groups = new Set(GROUPS.map((g) => g.id));
  for (const c of CARDS) assert.ok(groups.has(c.group), `${c.id}: group ${c.group}`);
  for (const g of GROUPS) assert.ok(CARDS.some((c) => c.group === g.id), `${g.id} is empty`);
  for (const q of QUESTIONS) {
    assert.match(q.id, /^[a-z0-9][a-z0-9.-]*$/, `${q.id}: an id fit to save under`);
    assert.ok(q.opts.length || q.memo, `${q.id}: neither choices nor a memo`);
    const vs = q.opts.map((o) => o[0]);
    assert.equal(new Set(vs).size, vs.length, `${q.id}: a duplicate option`);
    for (const o of q.opts) assert.ok(o[0] && o[1], `${q.id}: an option without a value or a label`);
  }
});

test('★ names an option, and a card with no ★ says why', () => {
  for (const q of QUESTIONS) if (q.star) assert.ok(q.opts.some((o) => o[0] === q.star), `${q.id}: ★ ${q.star} is not an option`);
  // (spar-tempo had no ★ until the clips were measured; answered on 11-28, it is decided as picked, not ★)
  const tempo = DECIDED_LIST.find((d) => d.id === 'spar-tempo');
  assert.ok(tempo && !CARDS.some((c) => c.id === 'spar-tempo'), 'spar-tempo is decided, not open');
  assert.match(tempo.said, /엔진 전체에서 줄임/);
  // (body-count had no ★ and said why; answered on 11-28 21:54, it is decided as picked, not ★)
  const body = DECIDED_LIST.find((d) => d.id === 'body-count');
  assert.ok(body && !CARDS.some((c) => c.id === 'body-count'), 'body-count is decided, not open');
  assert.equal(body.said, '주사위대로');
  // (a new card with no ★ says why: the round's were, now the stage's)
  for (const c of CARDS.filter((x) => (x.group === 'round' || x.group === 'stage') && x.kind !== 'note')) assert.ok(c.star || /★ 없음/.test(c.why), `${c.id}: no ★ and no reason`);
  assert.ok(CARDS.some((c) => c.group === 'stage'), 'the stage has a card to hold to it');
  assert.equal(question('screen-cut').star, 'back');
});

test('every follow-up is reachable: opened by values its parent has, and opened only by them', () => {
  for (const q of QUESTIONS.filter((x) => x.parent)) {
    const parent = question(q.parent);
    assert.ok(parent, `${q.id}: no parent`);
    for (const v of q.when) assert.ok(parent.opts.some((o) => o[0] === v), `${q.id}: opened by ${v}, which ${parent.id} has not`);
    assert.equal(live(q.id, {}), false, `${q.id} is open with nothing picked`);
    assert.equal(live(q.id, { [parent.id]: q.when[0] }), true, `${q.id} does not open on ${q.when[0]}`);
    const other = parent.opts.find((o) => !q.when.includes(o[0]));
    if (other) assert.equal(live(q.id, { [parent.id]: other[0] }), false, `${q.id} opens on ${other[0]}`);
  }
  // (the sound layer still open asks “how”, and a fixer's values open a memo on 바꿈; arm-way, answered, took its follow-up with it)
  assert.deepEqual(question('sound-mix.how').when, ['fix']);
  for (const c of CARDS.filter((x) => /^sound-(breath|hit|block|hurt|feet|bell|crowd|mix)$/.test(x.id))) assert.deepEqual(question(`${c.id}.how`).when, ['fix']);
  // (late-rise, answered at 21:54 with 그대로, took its follow-up with it; the new card's “다른 것” opens a memo)
  assert.equal(question('late-rise.how'), undefined);
  assert.equal(DECIDED_LIST.find((d) => d.id === 'late-rise').said, '그대로');
  assert.deepEqual(question('screen-cut.how').when, ['other']);
  assert.equal(question('arm-way.also'), undefined);
  assert.match(DECIDED_LIST.find((d) => d.id === 'arm-way').said, /그릴 때만 앞으로 · .*: 예/);
});

test('every comparison a card names is recorded or registered', () => {
  const oldClips = new Set(OLD_CLIPS.map((c) => c.id));
  for (const c of CARDS) {
    if (c.clips) assert.ok(CLIPS[c.clips], `${c.id}: no group ${c.clips} in src/open.clips.mjs`);
    if (c.old) {
      const item = ITEMS.find((i) => i.id === c.id);
      assert.ok(item && (item.groups || item.card || item.banner), `${c.id}: no old cards`);
      const cards = [...(item.groups || []).flatMap((g) => g.rows.flat()), ...(item.card ? [item.card] : [])];
      for (const k of cards) {
        if (k.clip) assert.ok(oldClips.has(k.clip), `${c.id}: clip ${k.clip} is not in src/clips.data.mjs`);
        for (const f of [k.video, k.image]) if (f) assert.ok(existsSync(path.join(root, f)), `${c.id}: ${f}`);
      }
    }
  }
  for (const [key, g] of Object.entries(CLIPS))
    for (const c of g.clips) assert.ok(c.file && c.file.startsWith('docs/ref/open/'), `${key}/${c.id}: its file`);
});

test('every old item still open is carried, and none decided is', () => {
  const carried = new Set(CARDS.map((c) => c.id)),
    decided = new Set(DECIDED_LIST.map((d) => d.id));
  for (const i of ITEMS) assert.ok(carried.has(i.id) !== decided.has(i.id), `${i.id}: carried ${carried.has(i.id)}, decided ${decided.has(i.id)}`);
  for (const id of ['cleanup-old-artifacts', 'cleanup-old-session', 'cross-arm-shape']) assert.ok(decided.has(id), id);
  for (const i of ITEMS.filter((x) => carried.has(x.id))) {
    const q = question(i.id);
    assert.deepEqual(q.opts.map((o) => o[0]), i.options.map((o) => o.id), `${i.id}: its options`);
    assert.equal(q.star, i.recommend || '', `${i.id}: its ★`);
  }
});

test('every card answered on 11-28 is decided with the pick and memo as sent, and none of them is still open', () => {
  const { picks, notes } = ANSWERS_1128,
    open = new Set(QUESTIONS.map((q) => q.id)),
    decided = new Map(DECIDED_LIST.map((d) => [d.id, d]));
  // (the 제출 of 11-28: 135 picks and 10 memos, docs/answers-2026-11-28.md)
  assert.equal(Object.keys(picks).length, 135);
  assert.equal(Object.keys(notes).length, 10);
  for (const id of [...Object.keys(picks), ...Object.keys(notes)]) {
    assert.ok(!open.has(id), `${id} was answered and is still asked`);
    const top = id.split('.')[0];
    assert.ok(decided.has(top), `${top} is not in 정해진 것`);
    const d = decided.get(top);
    assert.equal(d.at, '2026-11-28');
    assert.equal(d.how, 'page');
    if (notes[id]) assert.ok(d.memo.includes(notes[id]), `${id}: its memo as written`);
  }
  // (the pick by its labels; every fix says what came of it)
  assert.match(decided.get('a-dark-line').said, /크로스암 가드에 패리를 조금/);
  assert.match(decided.get('l-spar').said, /도발이 1프레임 만에 끊김 · .*시계가 계속 감/);
  assert.match(decided.get('sound-hit').said, /^고침 · .*더 낮게 · 다른 소리로$/);
  for (const [id, v] of Object.entries(picks)) if (!id.includes('.') && v === 'fix') assert.ok(decided.get(id).done, `${id}: fixed, but what came of it is not said`);
  // (what was left to ask after it — the fixers' values and what was not fixed, the three not answered, the free memo under a
  // new id — was asked on the page and answered at 21:54 but for two: below)
  for (const id of ['l-sfx', 'sound-mix']) assert.ok(open.has(id), id);
  for (const id of ['l-open', 'free-2', 'pull-test-60', 'hitstop-count', 'late-rise', 'late-rise-test', 'attack-values', 'body-count', 'spar-shift-early', 'drag-speed']) assert.ok(!open.has(id) && decided.get(id).at === '2026-11-28 21:54', `${id}: answered at 21:54`);
  assert.ok(!open.has('free'), 'the old free memo stays with its answer');
});

test('every card answered at 21:54 is decided with the pick and memo as sent, says where its fix stands, and what is left is asked', () => {
  const { picks, notes } = ANSWERS_1128B,
    open = new Set(QUESTIONS.map((q) => q.id)),
    decided = new Map(DECIDED_LIST.map((d) => [d.id, d]));
  // (the 제출 of 11-28 21:54: 13 cards, 12 picks and 3 memos, docs/answers-2026-11-28b.md)
  assert.equal(Object.keys(picks).length, 12);
  assert.equal(Object.keys(notes).length, 3);
  assert.equal(new Set([...Object.keys(picks), ...Object.keys(notes)]).size, 13);
  for (const id of [...Object.keys(picks), ...Object.keys(notes)]) {
    assert.ok(!(id in ANSWERS_1128.picks) && !(id in ANSWERS_1128.notes), `${id}: not answered at 02:02 too`);
    assert.ok(!open.has(id), `${id} was answered and is still asked`);
    const d = decided.get(id);
    assert.ok(d, `${id} is not in 정해진 것`);
    assert.equal(d.at, '2026-11-28 21:54');
    assert.equal(d.how, 'page');
    if (notes[id]) assert.equal(d.memo, notes[id], `${id}: its memo as written`);
    else assert.equal(d.memo, '', `${id}: no memo`);
    assert.ok(d.done, `${id}: where it stands is not said`);
  }
  // (the pick by its labels, as sent)
  const said = { 'pull-test-60': '넓은 시드의 비율 시험', 'hitstop-count': '안 셈', 'late-rise': '그대로', 'late-rise-test': '다르게', 'attack-values': '더 공격적으로', 'body-count': '주사위대로', 'limit-cross-arm-hand': 'P 단계에서 길을 다시 짬', 'limit-shins': 'R 단계에서', 'limit-fall-5d': '받아들임', 'spar-shift-early': '끝 무렵에만', 'drag-speed': '그대로', 'l-open': 'P1 · "안 고른 것만" 보기 · 답한 카드 접기 · 묶음별 다음', 'free-2': '(메모만)' };
  for (const [id, s] of Object.entries(said)) assert.equal(decided.get(id).said, s, id);
  assert.equal(decided.get('late-rise').memo, '카운트다운에 대한 실제 복싱 룰을 먼저 확인해주세요.');
  assert.equal(decided.get('late-rise-test').memo, '8에 일어나도 자세만 서둘러 갖추면 인정합니다.');
  assert.equal(decided.get('free-2').memo, '도발 발동이 너무 잦습니다.');
  // (where each stands: fixed now in fix round 3, put off to its stage, or done as it is)
  // (fix round 3 is merged: each says what came of it — fixed, checked with the values kept, or fixed in part)
  for (const id of ['body-count', 'hitstop-count', 'pull-test-60', 'attack-values', 'spar-shift-early', 'free-2']) assert.match(decided.get(id).done, /^\*\*고침\*\*\(O[12]\)/, id);
  assert.match(decided.get('late-rise').done, /^\*\*확인함 · 값 그대로\*\*\(O1\).*docs\/count-rules\.md/);
  assert.match(decided.get('late-rise-test').done, /^\*\*일부 고침\*\*\(O1\).*엎드림 · 옆은 아직/);
  assert.match(decided.get('limit-cross-arm-hand').done, /^\*\*P 단계에서\*\*/);
  assert.match(decided.get('limit-shins').done, /^\*\*R 단계에서\*\*/);
  assert.match(decided.get('limit-fall-5d').done, /^\*\*받아들임\*\*/);
  assert.match(decided.get('drag-speed').done, /^\*\*그대로\*\*/);
  assert.match(decided.get('l-open').done, /^\*\*고침\*\*/);
  // (what is left to ask: the two not answered again, the chat's question about the old game screen, a new free memo)
  // (and the questions of the shift and wave rework plans of 11-28, each with its plan's default as ★)
  // (11-30: the stopped stage-S work's questions first, then the stage's, and what may be thrown away once the next session has it)
  assert.deepEqual(CARDS.filter((c) => c.kind !== 'note').map((c) => c.id), ['wip-wave-near', 'wip-wave-count', 'wip-shift-upper', 'wip-roll-count', 'pinned-turn', 'leap-values', 'late-rise-prone', 'wave-liver', 'screen-cut', 'shift-hook-start', 'shift-hook-target', 'shift-dark', 'l-sfx', 'sound-mix', 'del-session-1130', 'del-ref-open-done', 'del-input-mjs', 'del-wip-patches', 'free-3']);
  assert.deepEqual(['shift-hook-start', 'shift-hook-target', 'shift-dark'].map((id) => question(id).star), ['early', 'ribs', 'no']);
  // (the two wave cards, answered in the chat of 11-29: the side-on reading, and one fixed direction)
  for (const [id, said] of [['wave-read', '옆모습: 앞어깨가 상대를 가리킴'], ['wave-other-side', '방향 고정(거울 없음)']]) {
    const d = DECIDED_LIST.find((x) => x.id === id);
    assert.ok(d && d.at === '2026-11-29 (채팅)' && d.said === said, id);
  }
  // (each stopped work's comparison is a recorded group, and the cards with a ★ name one of their options)
  for (const id of ['wip-wave-near', 'wip-wave-count', 'wip-shift-upper', 'wip-roll-count', 'pinned-turn', 'leap-values']) assert.ok(CARDS.find((c) => c.id === id).clips, `${id}: its builds side by side`);
  assert.deepEqual(question('screen-cut').opts.map((o) => o[0]), ['drop', 'back', 'other']);
  assert.match(question('screen-cut').opts[1][1], /사다리 · COUNTER! · 진동/);
  assert.ok(!open.has('free-2'), 'the free memo of 21:54 stays with its answer');
});

test('nothing counts as picked until picked; the stars button picks only when pressed', () => {
  const n = counts({}, {});
  assert.equal(n.picked, 0);
  assert.equal(n.memos, 0);
  assert.equal(n.of, QUESTIONS.filter((q) => !q.parent && q.opts.length).length);
  // (the questions with choices still open, every one: after the 제출 of 21:54 three, and the five of the rework plans)
  assert.deepEqual(QUESTIONS.filter((q) => !q.parent && q.opts.length).map((q) => q.id), ['wip-wave-near', 'wip-wave-count', 'wip-shift-upper', 'wip-roll-count', 'pinned-turn', 'leap-values', 'late-rise-prone', 'wave-liver', 'screen-cut', 'shift-hook-start', 'shift-hook-target', 'shift-dark', 'l-sfx', 'sound-mix', 'del-session-1130', 'del-ref-open-done', 'del-input-mjs', 'del-wip-patches']);
  assert.equal(answersText({}, {}), '');
  // (the one group with a ★ left: exactly its ★ picked; the others, with none, left alone)
  const starred = starRest('stage', {}),
    stars = QUESTIONS.filter((q) => !q.parent && q.star && CARDS.find((c) => c.id === q.card).group === 'stage');
  assert.deepEqual(starred, { 'screen-cut': 'back', 'shift-hook-start': 'early', 'shift-hook-target': 'ribs', 'shift-dark': 'no' });
  assert.equal(Object.keys(starred).length, stars.length);
  for (const [k, v] of Object.entries(starred)) assert.equal(v, question(k).star, `${k}: picked ${v}, not its ★`);
  for (const k of Object.keys(starred)) assert.equal(CARDS.find((c) => c.id === question(k).card).group, 'stage');
  for (const g of ['look', 'now', 'free']) assert.deepEqual(starRest(g, {}), {}, `${g}: no ★, nothing picked`);
  // (an answer already given stays, in the group and out of it; a question with no ★ is left alone; a follow-up opened by an
  // answer is picked only if it has a ★)
  const kept = starRest('stage', { 'screen-cut': 'other', 'l-sfx': 'sfx-1' });
  assert.deepEqual(kept, { 'screen-cut': 'other', 'l-sfx': 'sfx-1', 'shift-hook-start': 'early', 'shift-hook-target': 'ribs', 'shift-dark': 'no' }, 'screen-cut.how has no ★');
  const given = starRest('stage', { 'l-sfx': 'sfx-1', 'sound-mix': 'fix' });
  assert.deepEqual(given, { 'l-sfx': 'sfx-1', 'sound-mix': 'fix', ...({ 'screen-cut': 'back', 'shift-hook-start': 'early', 'shift-hook-target': 'ribs', 'shift-dark': 'no' }) });
  assert.equal(starRest('now', { 'sound-mix': 'fix' })['sound-mix.how'], undefined, 'sound-mix.how has no ★');
});

test('the answers as text hold every pick and memo of an open question', () => {
  const picks = { 'screen-cut': 'back', 'l-sfx': 'sfx-1,sfx-p1', 'sound-mix': 'fix', 'sound-mix.how': 'louder,shorter' },
    notes = { 'screen-cut': '첫 줄\n둘째 줄', 'screen-cut.how': '닫힌 질문의 메모', 'free-3': '자유 메모', 'sound-mix.how': '믹스 메모' };
  const text = answersText(picks, notes, '머리');
  assert.match(text, /^머리\n/);
  for (const [k, v] of Object.entries(picks)) for (const x of v.split(',')) assert.match(text, new RegExp(`${k.replace(/\./g, '\\.')}: .*${x}`), `${k} ${x}`);
  assert.match(text, /screen-cut: back \(사다리 · COUNTER! · 진동은 다시 얹음\) · 메모: 첫 줄 \/ 둘째 줄/);
  assert.match(text, /free-3: 메모: 자유 메모/);
  assert.match(text, /  - sound-mix\.how: louder \(더 크게\), shorter \(더 짧게\) · 메모: 믹스 메모/);
  assert.doesNotMatch(text, /닫힌 질문/, 'a memo on a follow-up that is not open');
  assert.ok(text.indexOf('## 단계에서 나온 것') < text.indexOf('## 카탈로그 점검에서 찾은 것'));
  assert.ok(text.indexOf('## 카탈로그 점검에서 찾은 것') < text.indexOf('## 지금 정할 것'));
  // (a memo with no pick on a card with choices is sent too)
  assert.match(answersText({}, { 'l-sfx': '소리 메모' }), /^## 카탈로그 점검에서 찾은 것\n- l-sfx: 메모: 소리 메모$/);
  // (a follow-up whose parent changed is no longer sent)
  assert.doesNotMatch(answersText({ 'sound-mix': 'good', 'sound-mix.how': 'louder' }, {}), /sound-mix\.how/);
  assert.doesNotMatch(answersText({ 'screen-cut': 'drop' }, { 'screen-cut.how': '메모' }), /screen-cut\.how/);
  const n = counts(picks, notes);
  assert.equal(n.picked, 3);
  assert.equal(n.follow, 1);
  assert.equal(n.memos, 3);
});

test('where the answers are kept and sent', () => {
  assert.equal(STORE.doc, 'picks/open');
  assert.equal(SEND.server, 'Claude Code Remote');
  assert.equal(SEND.tool, 'create_session');
  assert.equal(SEND.repo, 'moedisoya13/moedisoya13');
  assert.equal(SEND.branch, 'claude/vibrant-ritchie-xornhd');
  assert.equal(SEND.title, '프로 복서');
  assert.ok(MODELS.length >= 1);
});

test('the page is made as an artifact with every file it loads', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'open-')),
    out = path.join(dir, 'open.html'),
    files = JSON.parse(execFileSync(process.execPath, [path.join(root, 'tools/artifact.mjs'), 'open.html', 'src/open.mjs', out], { cwd: root, encoding: 'utf8' })),
    page = readFileSync(out, 'utf8');
  assert.match(page, /^<title>미결 카탈로그 · 프로 복서<\/title>/);
  assert.match(page, /<script type="module" src="src\/open\.mjs"><\/script>/);
  assert.doesNotMatch(page, /<html|<head>|<body/);
  for (const f of ['src/open.mjs', 'src/open.data.mjs', 'src/open.clips.mjs', 'src/open.old.mjs', 'src/open.old.data.mjs', 'src/replay.mjs', 'src/clips/index.mjs', 'assets/manifest.json', 'assets/boxer.splats.txt']) assert.ok(files[f], f);
  for (const g of Object.values(CLIPS)) for (const c of g.clips) for (const f of [c.file, c.poster]) if (f) assert.ok(files[f], f);
  for (const i of ITEMS.filter((x) => CARDS.some((c) => c.id === x.id && c.old)))
    for (const k of (i.groups || []).flatMap((g) => g.rows.flat())) for (const f of [k.video, k.image]) if (f) assert.ok(files[f], `${i.id}: ${f}`);
  for (const [k, v] of Object.entries(files)) assert.ok(existsSync(path.join(root, typeof v === 'string' ? v : v.from)), k);
});
