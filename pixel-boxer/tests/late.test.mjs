/* A man who gets up too late (the user's answer of 2026-11-28 to a-count-ten, docs/audit-2026-11-25.md: "일어선 후 비틀대며 다시
   쓰러집니다"): one whose rise would end after ten would have counted him out gets up, staggers with his legs going, goes
   down again, and it is the knockout (game/match.mjs: MATCH.late; game/bout.mjs: legsGo, collapse). One who gets up in
   time fights on. And one who starts up late hurries (the user's answer of 2026-11-28b, late-rise-test: "8에 일어나도
   자세만 서둘러 갖추면 인정합니다"; the real rule, docs/count-rules.md: up and ready before ten, and the fight goes on): the last
   of his way up, up off the canvas into his guard, played as much faster as it must be to have him in it by the time ten
   would have counted him out, as much as it can be within the physics audit and as he has the will for (MATCH.hurry).
   Hurried in time, he fights on; too late a start, or too little in him, and he is up too late all the same. Scripted: red walks in throwing crosses at blue, left on
   1 health and doing nothing, until one puts him down (onto his back); the referee is then told the count blue rises at, and
   what is in him. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, stepMatch, MATCH, hurryOf } from '../src/game/match.mjs';
import { MOVES } from '../src/anim/moves.mjs';
import { cuesOf } from '../src/game/audio.mjs';
import { auditor, measure, SCRIPTS, GETUP } from '../src/audit.mjs';
import { step } from '../src/game/bout.mjs';
import { freshBout, drive } from '../src/footwork.mjs';

const DT = 1 / 60;

// the script, to `after` seconds past the end (the result, or his first moment back in the fight): the match's own events
// in order, blue's state frame by frame from the knockdown on, and every frame from his rise on audited. up: the count he
// rises at; will: what is in him (left out, what the dice gave him at the knockdown); audited: to so many seconds past the end
function knockedDown(up, after, will, audited = Infinity) {
  const m = createMatch({ seed: 1, rounds: 1, roundTime: 60 }),
    blue = m.bout.fighters[1],
    a = auditor(),
    seen = [],
    frames = [];
  blue.hp = 1;
  a.begin({ id: `late rise: up at ${up}` });
  let rose = false,
    ended = null;
  for (let k = 0; k < 60 * 30; k++) {
    const red = m.bout.fighters[0],
      far = Math.hypot(blue.x - red.x, blue.z - red.z);
    stepMatch(m, DT, [{ move: far > 0.95 ? [(blue.x - red.x) / far, (blue.z - red.z) / far] : [0, 0], power: far < 1.05 && k % 20 === 0 ? 'cross' : false }, {}]);
    for (const e of m.events) {
      if (e.type === 'down') (m.count.up = up), will !== undefined && (m.count.will = will);
      if (['down', 'count', 'up', 'stagger', 'collapse', 'result'].includes(e.type)) seen.push({ ...e, t: m.bout.t });
      if (e.type === 'up') rose = true;
    }
    if (seen.length) frames.push({ t: m.bout.t, phase: m.phase, down: blue.down, doing: blue.action ? blue.action.name : null, pace: blue.action ? blue.action.pace || 1 : null, x: blue.x, z: blue.z, legs: !!blue.legsGone });
    if (rose && (ended === null || m.bout.t - ended <= audited + 1e-9)) a.frame(m.bout, k);
    if (ended === null && seen.length && (m.phase === 'over' || m.phase === 'fight')) ended = m.bout.t;
    if (ended !== null && m.bout.t - ended >= after) break;
  }
  return { m, seen, frames, audit: a.result() };
}
const types = seen => seen.filter(e => e.type !== 'count').map(e => e.type);

// (the physics audit's held checks, in every frame from his rise to `after` seconds after it is over)
const clean = audit => Object.entries(audit.found).filter(([, c]) => c.bad).map(([n, c]) => `${n}: ${JSON.stringify(c.cases.slice(0, 3))}`);
// (how long is left, begun on count n, before ten would have counted him out)
const LEFT = n => 10 * MATCH.count - (n - 1) * MATCH.count;

// (how long a way up takes, the last of it, from `from` on, played `pace` times as fast)
const lasts = (rise, pace, from) => from + (MOVES[rise].dur - from) / pace;

/* up too late: he staggers, goes down again, and it is the knockout. `up`, `will`: as the referee is told; `pace`: how much
   faster than his own the last of his way up was played (hurried all he could, and still late) */
function staysLate(up, will, pace) {
  const { m, seen, frames, audit } = knockedDown(up, 2, will);
  assert.deepEqual(types(seen), ['down', 'up', 'stagger', 'collapse', 'result'], JSON.stringify(seen));
  const at = type => seen.find(e => e.type === type),
    rose = at('up'),
    stagger = at('stagger'),
    collapse = at('collapse'),
    result = at('result');
  assert.equal(rose.n, up);
  // (his way up off his back, the last of it hurried as much as he could and no more)
  const rising = frames.filter(f => f.t > rose.t && f.t < stagger.t && f.doing === 'rise');
  assert.ok(rising.length > 0 && rising.every(f => Math.abs(f.pace - pace) < 1e-3), `paces ${[...new Set(rising.map(f => f.pace))]}, not ${pace}`);
  assert.ok(Math.abs((rose.hurry || 1) - pace) < 1e-3, JSON.stringify(rose));
  // (late all the same: his rise ends after the moment ten counts out a man still lying there)
  assert.ok(stagger.t - rose.t > LEFT(up) + 0.1, `up ${rose.t.toFixed(2)}, on his feet ${stagger.t.toFixed(2)}`);
  assert.ok(Math.abs(stagger.t - rose.t - lasts('rise', pace, MATCH.hurry.rise.from)) < 2 / 60, `on his feet ${(stagger.t - rose.t).toFixed(3)} s after he started up`);
  // (no number called after he started up, ten least of all)
  assert.ok(Math.max(...seen.filter(e => e.type === 'count').map(e => e.n)) <= up);
  // on his feet, his legs going, for MATCH.late.reel; a few steps' way; not counted as fighting
  const reel = frames.filter(f => f.t >= stagger.t && f.t < collapse.t);
  assert.ok(Math.abs(collapse.t - stagger.t - MATCH.late.reel) < 2 * DT, (collapse.t - stagger.t).toFixed(3));
  assert.ok(reel.every(f => !f.down && f.doing === null && f.legs && f.phase === 'count'), JSON.stringify(reel.find(f => f.down || f.doing || f.phase !== 'count')));
  const went = Math.hypot(reel[reel.length - 1].x - reel[0].x, reel[reel.length - 1].z - reel[0].z);
  assert.ok(went > 0.2 && went < 1, `went ${went.toFixed(2)} m`);
  // down again: onto a knee where he stands (the knee knockdown's own move), and he stays down
  const fell = frames.filter(f => f.t >= collapse.t);
  assert.ok(fell.every(f => f.down && f.doing === 'drop'), JSON.stringify(fell.find(f => !f.down || f.doing !== 'drop')));
  // (and not slid across the canvas on the way down: a centimetre or two a frame at the most)
  for (let i = 1; i < fell.length; i++) assert.ok(Math.hypot(fell[i].x - fell[i - 1].x, fell[i].z - fell[i - 1].z) < 0.025, `frame ${i} after the collapse`);
  // the knockout, once he is down
  assert.deepEqual([result.how, result.winner], ['KO', 0]);
  assert.ok(Math.abs(result.t - collapse.t - MATCH.late.settle) < 2 * DT);
  assert.equal(m.phase, 'over');
  assert.equal(m.bout.over, 0, 'the winner is the one who cheers');
  assert.ok(audit.seen > 2 * 60 * 5, `${audit.seen} frames`);
  assert.deepEqual(clean(audit), []);
}

test('late: up at eight off his back with too little in him to hurry it enough, he staggers, goes down again, and it is a knockout', () => {
  // (will 0.3, half of what hurrying it all the way takes: 1.38 times as fast, where 1.71 would have had him up by ten)
  const H = MATCH.hurry.rise,
    pace = 1 + (H.most - 1) * (0.3 / MATCH.hurry.will);
  assert.ok(lasts('rise', pace, H.from) > LEFT(8) + 0.1, String(pace));
  staysLate(8, 0.3, pace);
});

test('late: up at nine off his back, too late a start, he staggers, goes down again, and it is a knockout, however much is in him', () => {
  // (hurried all the last of his way up can be, MATCH.hurry: 1.79 s, and only 1.2 left)
  staysLate(9, 1, MATCH.hurry.rise.most);
});

test('late: up at eight off his back with it in him, he hurries his way up, is in his guard by ten, and fights on', () => {
  // (audited to half a second after he is back: then it is red's crosses at him, the script's, not his way up)
  const { m, seen, frames, audit } = knockedDown(8, 2, MATCH.hurry.will, 0.5);
  assert.deepEqual(types(seen), ['down', 'up'], JSON.stringify(seen));
  const H = MATCH.hurry.rise,
    rose = seen.find(e => e.type === 'up'),
    pace = (MOVES.rise.dur - H.from) / (LEFT(8) - H.from);
  assert.equal(rose.n, 8);
  // (the last of it, from sitting up with the rear knee drawn in, as much faster as it must be, 1.71 times, and no more: within
  // what it can be, MATCH.hurry)
  assert.ok(pace > 1.5 && pace <= H.most, String(pace));
  assert.ok(Math.abs(lasts('rise', pace, H.from) - LEFT(8)) < 1e-9);
  assert.ok(Math.abs(rose.hurry - pace) < 1e-3, JSON.stringify(rose));
  const rising = frames.filter(f => f.t > rose.t && f.doing === 'rise');
  assert.ok(rising.length > 0 && rising.every(f => Math.abs(f.pace - pace) < 1e-3), `paces ${[...new Set(rising.map(f => f.pace))]}`);
  // in his guard, and back in the fight, by the time ten would have counted him out (within a frame of it)
  const back = frames.find(f => f.phase === 'fight');
  assert.ok(back && back.t - rose.t <= LEFT(8) + DT + 1e-6, `back in the fight ${back && (back.t - rose.t).toFixed(3)} s after he started up, ${LEFT(8).toFixed(2)} left`);
  assert.ok(back.t - rose.t > LEFT(8) - 0.1, 'and not much sooner: hurried no more than he must');
  assert.ok(Math.max(...seen.filter(e => e.type === 'count').map(e => e.n)) <= 8);
  assert.equal(m.result, null);
  assert.ok(frames.every(f => !f.legs), 'his legs are his own');
  // (and he fights on: not down again, for the two seconds after)
  assert.ok(frames.filter(f => f.t > back.t).every(f => !f.down), 'not down again');
  assert.ok(audit.seen > 2 * 60 * 2, `${audit.seen} frames`);
  assert.deepEqual(clean(audit), []);
});

test('late: up in time (at six, off his back), he is on his feet by ten and fights on, his way up his own', () => {
  const { m, seen, frames } = knockedDown(6, 2);
  assert.deepEqual(types(seen), ['down', 'up'], JSON.stringify(seen));
  assert.equal(seen.find(e => e.type === 'up').hurry, undefined, 'not hurried');
  assert.equal(m.phase, 'fight');
  assert.equal(m.result, null);
  const back = frames.find(f => f.phase === 'fight');
  assert.ok(back && back.t - seen.find(e => e.type === 'up').t < 10 * MATCH.count - 6 * MATCH.count + 1e-6, 'back in the fight before ten');
  assert.ok(frames.every(f => !f.legs), 'his legs are his own');
  // (and he fights on: not down again, for the two seconds after)
  const after = frames.filter(f => f.t > back.t);
  assert.ok(after.every(f => !f.down), 'not down again');
});

test('late: the rule is the rise\'s own length against ten, the last of it hurried as much as it must be and can be', () => {
  /* (off his back or front the rise is 2.3 s, off his side 2.4: begun on seven, it is never late (off his side it ends just as
     ten would be out); begun on eight, 1.8 s are left: off his back the last 1.2 s of it, from 1.1 s in, are hurried 1.71
     times, and he is in time, if he has the will for it (MATCH.hurry.will, and less in proportion: with 0.3 in him 1.38 times,
     late); off his front or side it is not hurried, and is late; begun on nine, late however it is hurried. Off a knee,
     1.15 s, never) */
  const at = (rise, n, will) => {
    const h = hurryOf(rise, n, will);
    return `${h.late ? 'late' : 'up'} ${h.pace.toFixed(2)}`;
  };
  const table = ['rise', 'riseFront', 'riseSide', 'riseKnee', 'riseLiver'].map(r => [7, 8, 9].map(n => [0.3, MATCH.hurry.will, 1].map(w => at(r, n, w))));
  assert.deepEqual(table, [
    [['up 1.00', 'up 1.00', 'up 1.00'], ['late 1.38', 'up 1.71', 'up 1.71'], ['late 1.38', 'late 1.75', 'late 1.75']],
    [['up 1.00', 'up 1.00', 'up 1.00'], ['late 1.00', 'late 1.00', 'late 1.00'], ['late 1.00', 'late 1.00', 'late 1.00']],
    [['up 1.00', 'up 1.00', 'up 1.00'], ['late 1.00', 'late 1.00', 'late 1.00'], ['late 1.00', 'late 1.00', 'late 1.00']],
    [['up 1.00', 'up 1.00', 'up 1.00'], ['up 1.00', 'up 1.00', 'up 1.00'], ['up 1.00', 'up 1.00', 'up 1.00']],
    [['up 1.00', 'up 1.00', 'up 1.00'], ['up 1.00', 'up 1.00', 'up 1.00'], ['up 1.00', 'up 1.00', 'up 1.00']]
  ]);
  // (hurried just enough, he is up as ten would be out, not a hair after)
  const h = hurryOf('rise', 8, 1);
  assert.ok(!h.late && Math.abs(lasts('rise', h.pace, h.from) - LEFT(8)) < 1e-9);
});

/* Hurried, a way up keeps within the physics audit: every knockdown card whose way up is hurried (src/defense.mjs: off his
   back, down-back; the matches above hold it as well, begun on eight and nine), the last of it played at the most it is
   hurried (MATCH.hurry), at a little more, and at half that much faster, and left where it gets up (the card would walk him
   back to his place): from his rise to 1.5 s after the card's end, nothing the audit holds is broken, and, from the last
   frame he lay in to the end of the part of the rise blended out of it, no joint of his legs moves GETUP (8 cm) in a frame
   (tests/fall.test.mjs holds the same at his own pace). Measured, the whole of the rise off his back hurried alike, as it
   was first tried: 1.35 times broke falling faster than gravity (1.54 g on the card), and in the match above 1.25 and 1.28
   times did (2.5, 2.6 g) as the rear knee swings round under him; the last of it alone, from MATCH.hurry.rise.from, was clean
   from 1.1 to 2 times on the card and in the match. */
test('late: a hurried way up, every knockdown card\'s, as fast as it is ever hurried, breaks nothing the physics audit holds', () => {
  const DT = 1 / 60,
    said = [],
    hurried = [];
  for (const id of ['down-back', 'down-knee', 'down-side', 'down-front', 'down-liver']) {
    const card = SCRIPTS.find(e => e.id === id);
    for (const by of [0.5, 1, 1.15]) {
      let rose = null,
        name = null,
        pace = 1,
        prev = null,
        legs = 0;
      const e = Object.assign({}, card, { loop: card.loop + 1.5, me: t => (rose === null ? card.me(t) : null) }),
        bout = freshBout(e),
        f = bout.fighters[0],
        a = auditor();
      a.begin(e);
      for (let tick = 0; tick < Math.round(e.loop / DT); tick++) {
        step(bout, drive(e, bout, tick * DT, DT), DT);
        bout.fighters[1].hp = 1000;
        if (rose === null && f.action && f.action.name.startsWith('rise')) {
          (rose = tick), (name = f.action.name);
          const H = MATCH.hurry[name];
          if (H) (pace = 1 + (H.most - 1) * by), (f.action.pace = pace), (f.action.slow = [0, H.from]);
        }
        if (rose === null) continue;
        a.frame(bout, tick);
        if (bout.stop > 0) continue;
        const m = measure(f);
        if (prev && f.action && f.action.name === name && f.action.t <= (MOVES[name].blend || 0))
          for (const n in m.at) if (/Leg|Shin|Foot|ToeBase/.test(n)) legs = Math.max(legs, Math.hypot(...m.at[n].map((v, j) => v - prev.at[n][j])));
        prev = m;
      }
      assert.ok(rose !== null, `${id}: he got up`);
      if (pace === 1) continue;
      hurried.push(`${id} ${name}`);
      for (const b of clean(a.result())) said.push(`${id} ${name} x${pace}: ${b}`);
      if (legs >= GETUP) said.push(`${id} ${name} x${pace}: his legs ${(legs * 100).toFixed(1)} cm in a frame`);
    }
  }
  assert.deepEqual([...new Set(hurried)], ['down-back rise']);
  assert.deepEqual(said, []);
});

test('late: a man going down again is heard as a knockdown\'s breath going out of him', () => {
  assert.deepEqual(cuesOf({ type: 'collapse', who: 1 }, {}).map(q => q.name), ['exhale']);
  assert.deepEqual(cuesOf({ type: 'stagger', who: 1 }, {}), []);
});
