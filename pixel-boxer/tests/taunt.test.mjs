// A show-off's taunts, in a sparring round (src/spar/plan.mjs, STYLE show and SPAR.taunt) and in a match (game/bout.mjs, his
// dice, TAUNT.again). The user, 2026-11-28: "도발은 5% 수준으로" (package H: 17% and 16% of these sparring rounds down to 5%),
// and then, the memo on the open catalogue v5: "도발 발동이 너무 잦습니다" (package O2): now no more than 3% of the round, and
// never two taunts of one man within 30 s of each other. Before O2 (70caae0): on the sparring rounds below 4암 taunted 6.2% of
// the round (42 taunts in ten rounds, as little as 1.0 s apart), 5암 5.3% (42, 0.9 s); in the game page's matches (seeds 1-50)
// 4암 3.8 taunts a round, 5암 3.2, as little as one step apart. After: 2.2% (12) and 1.8% (13); 1.2 and 1.0 a round.
// The rounds were fixed before the change, not chosen after it: sparring, seeds 1-10, the show-off as the red corner (4암,
// then 5암) against LEVELS[seed % 7], each round counted up to its knockdown, his frames in a taunt over the round's; a match,
// 4암 against 5암 (both counted), seeds 1000 + i*7919 for i 0-5 (tools/balance.mjs's), 3 x 60 s, each corner's own advice,
// the fighting frames (phase 'fight').
import test from 'node:test';
import assert from 'node:assert/strict';
import { planOf, replayOf, SPAR } from '../src/spar/plan.mjs';
import { createMatch, stepMatch, nextRound, cornerAdvice } from '../src/game/match.mjs';
import { blank } from '../src/game/profile.mjs';
import { LEVELS } from '../src/anim/skill.mjs';
import { MOVES } from '../src/anim/moves.mjs';

const taunting = f => !!(f.action && MOVES[f.action.name].taunt);
// (the shortest time between two of one man's taunts, seconds: Infinity for fewer than two)
const least = times => times.slice(1).reduce((m, t, j) => Math.min(m, t - times[j]), Infinity);

/* Each taunt seen in a round (both men): how many, how many were ended by his walking (a stick held more than 0.3 and no
   guard as it ended: his feet stand for a taunt, src/spar/plan.mjs feet), how many were over within two frames. (Moved here
   from tests/spar.test.mjs, where it was counted on the look's two rounds, seeds 13 and 16, at least ten taunts in them; with
   fewer taunts (O2) those two rounds have too few, so it is counted on them and on this file's twenty rounds as well.) */
function seen(plan, k, bout, on, tally) {
  bout.fighters.forEach((f, i) => {
    const t = taunting(f) ? f.action : null;
    if (t && (!on[i] || on[i].a !== t)) (on[i] = { a: t, n: 0 }), tally.n++;
    if (t) on[i].n++;
    else if (on[i]) {
      const inp = plan.inputs[k][i] || {};
      if (Math.hypot(...(inp.move || [0, 0])) > 0.3 && !inp.cover) tally.walked++;
      if (on[i].n <= 2) tally.short++;
      on[i] = null;
    }
  });
}

// (the twenty sparring rounds, played once for the two tests below)
let rounds = null;
function forced() {
  if (rounds) return rounds;
  rounds = { tally: { n: 0, walked: 0, short: 0 } };
  for (const grade of ['4a', '5a']) {
    const r = (rounds[grade] = { frames: 0, on: 0, taunts: 0, gap: Infinity });
    for (let seed = 1; seed <= 10; seed++) {
      const plan = planOf(seed, { grades: [grade, LEVELS[seed % 7]] }),
        times = [],
        now = [null, null];
      replayOf(plan, (bout, k) => {
        if (k >= plan.ko.step) return;
        r.frames++;
        if (taunting(bout.fighters[0])) r.on++;
        for (const e of bout.events) if (e.type === 'taunt' && e.who === 0) times.push(bout.t);
        seen(plan, k, bout, now, rounds.tally);
      });
      r.taunts += times.length;
      r.gap = Math.min(r.gap, least(times));
    }
  }
  return rounds;
}

test('sparring: a show-off taunts no more than 3% of the round, never twice within 30 s, at each of his grades', () => {
  assert.equal(SPAR.taunt, 30);
  for (const grade of ['4a', '5a']) {
    const r = forced()[grade],
      say = `${grade}: ${((100 * r.on) / r.frames).toFixed(1)}% of the round taunting, ${r.taunts} taunts in ten rounds, ${r.gap.toFixed(1)} s apart at the least`;
    assert.ok(r.on / r.frames <= 0.03, say);
    assert.ok(r.gap >= 30, say);
    // (he still taunts: in half the rounds or more)
    assert.ok(r.taunts >= 5, say);
  }
});

/* A show-off's taunts are seen (look 2026-11-26 spar-1: 43 of 44 ended on their first frame or two, his feet walking him out
   of them while the lane counted each as an action): his feet stand while he taunts, so a taunt goes on until it is over or
   something takes him out of it (a punch coming, a blow); never his own walking. On the look's two rounds (4암 in both) and
   the twenty above. */
test('sparring: a taunt is not walked out of: the show-off\'s feet stand for it', () => {
  const tally = Object.assign({}, forced().tally);
  for (const seed of [13, 16]) {
    const plan = planOf(seed),
      now = [null, null];
    replayOf(plan, (bout, k) => k < plan.ko.step && seen(plan, k, bout, now, tally));
  }
  const { n, walked, short } = tally;
  assert.ok(n >= 10, `${n} taunts in the rounds`);
  assert.equal(walked, 0, `${walked} of ${n} taunts ended by his walking`);
  assert.ok(short <= n * 0.1, `${short} of ${n} taunts over within 2 frames`);
});

test('a match: a show-off taunts no more than 3% of the round, never twice within 30 s, at each of his grades', () => {
  const out = { '4a': { frames: 0, on: 0, taunts: 0, gap: Infinity }, '5a': { frames: 0, on: 0, taunts: 0, gap: Infinity } },
    grades = ['4a', '5a'];
  for (let i = 0; i < 6; i++) {
    const m = createMatch({ seed: 1000 + i * 7919, sheets: [blank(), blank()], skills: grades.map(g => ({ all: g })), rounds: 3, roundTime: 60 }),
      times = [[], []];
    while (m.phase !== 'over') {
      if (m.phase === 'break') {
        nextRound(m, [cornerAdvice(m, 0), cornerAdvice(m, 1)]);
        continue;
      }
      stepMatch(m, 1 / 60);
      for (const e of m.bout.events) if (e.type === 'taunt') times[e.who].push(m.bout.t);
      if (m.phase !== 'fight') continue;
      grades.forEach((g, k) => (out[g].frames++, taunting(m.bout.fighters[k]) && out[g].on++));
    }
    grades.forEach((g, k) => ((out[g].taunts += times[k].length), (out[g].gap = Math.min(out[g].gap, least(times[k])))));
  }
  for (const [grade, r] of Object.entries(out)) {
    const say = `${grade}: ${((100 * r.on) / r.frames).toFixed(1)}% of the round taunting, ${r.taunts} taunts in six matches, ${r.gap.toFixed(1)} s apart at the least`;
    assert.ok(r.on / r.frames <= 0.03, say);
    assert.ok(r.gap >= 30, say);
    assert.ok(r.taunts >= 1, say);
  }
});
