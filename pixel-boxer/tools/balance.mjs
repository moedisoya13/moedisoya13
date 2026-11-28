#!/usr/bin/env node
/* Many matches, unwatched, between two kinds of boxer: who wins, and how.
     node tools/balance.mjs                       even fighters, both sides: is the ring fair?
     node tools/balance.mjs power=70              one attribute raised on one side, against an even fighter
     node tools/balance.mjs --n 40 --rounds 3 --time 60
     node tools/balance.mjs --leap 4m             the leaping hook (game/techniques.mjs leapHook): a man of that grade at
                                                  everything who carries it, against the same man who does not; how many he
                                                  threw, landed, put a man down with, and how often he was hit in the middle of
                                                  one (docs/leaping-hook.md §6.2)
   Each pairing is fought with the boxers both ways round, so that a side of the ring cannot pass for an attribute. */
import { createMatch, finish, stepMatch, nextRound, cornerAdvice } from '../src/game/match.mjs';
import { blank, loadout } from '../src/game/profile.mjs';

const args = process.argv.slice(2),
  opt = (name, d) => {
    const i = args.indexOf('--' + name);
    return i >= 0 ? Number(args[i + 1]) : d;
  },
  N = opt('n', 24),
  rounds = opt('rounds', 3),
  roundTime = opt('time', 60),
  change = Object.fromEntries(args.filter(a => a.includes('=')).map(a => a.split('=')).map(([k, v]) => [k, Number(v)])),
  leapAt = args.includes('--leap') ? args[args.indexOf('--leap') + 1] : null;

export function series(a, b, n, o) {
  o = o || {};
  const out = { n, wins: [0, 0], draws: 0, how: {}, sides: [0, 0], rounds: 0, landed: [0, 0], thrown: [0, 0], downs: [0, 0], leap: { thrown: 0, landed: 0, blocked: 0, missed: 0, downs: 0, hitIn: 0, J: 0 } };
  for (let i = 0; i < n; i++) {
    const swap = i % 2 === 1,
      // (o.skills, o.techniques: each side's, `a`'s first, as the sheets are)
      two = x => (x ? (swap ? [x[1], x[0]] : x) : undefined),
      m = createMatch({ seed: 1000 + i * 7919, sheets: swap ? [b, a] : [a, b], skills: two(o.skills), techniques: two(o.techniques), rounds: o.rounds || 3, roundTime: o.roundTime || 60 }),
      as = swap ? 1 : 0; // which side `a` was on
    let r;
    if (o.techniques) {
      // (fought step by step, to count `a`'s leaping hooks as they go: as finish does it)
      let guard = 0;
      while (m.phase !== 'over' && guard++ < 60 * 60 * 60) {
        if (m.phase === 'break') nextRound(m, [cornerAdvice(m, 0), cornerAdvice(m, 1)]);
        else {
          // (in a leaping hook as the step starts: a blow in it puts an end to it, game/bout.mjs strike)
          const leaping = !!m.bout.fighters[as].leap;
          stepMatch(m);
          for (const e of m.bout.events) {
            if (e.type === 'punch' && e.who === as && e.name === 'leapHook') out.leap.thrown++;
            if (e.who === as && e.name === 'leapHook' && e.type === 'hit') (out.leap.landed++, (out.leap.J += e.J)), e.down && out.leap.downs++;
            if (e.who === as && e.name === 'leapHook' && e.type === 'block') out.leap.blocked++;
            if (e.who === as && e.name === 'leapHook' && e.type === 'whiff') out.leap.missed++;
            if (e.type === 'hit' && e.on === as && leaping) out.leap.hitIn++;
          }
        }
      }
      r = m.result;
    } else r = finish(m);
    if (r.winner === null) out.draws++;
    else {
      out.wins[r.winner === as ? 0 : 1]++;
      out.sides[r.winner]++;
    }
    out.how[r.how] = (out.how[r.how] || 0) + 1;
    out.rounds += r.round;
    for (const round of m.stats)
      for (const side of [0, 1]) {
        const who = side === as ? 0 : 1;
        out.landed[who] += round[side].landed;
        out.thrown[who] += round[side].thrown;
        out.downs[who] += round[side].downs;
      }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = Object.assign(blank(), change),
    b = blank(),
    t0 = performance.now(),
    skills = leapAt ? [{ all: leapAt }, { all: leapAt }] : undefined,
    r = series(a, b, N, { rounds, roundTime, skills, techniques: leapAt ? [[...loadout(skills[0]), 'leapHook'], loadout(skills[1])] : undefined }),
    pct = (x, y) => (y ? Math.round((100 * x) / y) + '%' : '-');
  console.log(`${JSON.stringify(change) === '{}' ? 'even' : JSON.stringify(change)} vs even, ${N} matches of ${rounds} x ${roundTime}s (${((performance.now() - t0) / 1000).toFixed(1)}s)`);
  console.log(`  wins ${r.wins[0]} : ${r.wins[1]}, draws ${r.draws}   by side of the ring ${r.sides[0]} : ${r.sides[1]}`);
  console.log(`  how ${JSON.stringify(r.how)}, average length ${(r.rounds / N).toFixed(1)} rounds`);
  console.log(`  landed ${r.landed[0]}/${r.thrown[0]} (${pct(r.landed[0], r.thrown[0])}) vs ${r.landed[1]}/${r.thrown[1]} (${pct(r.landed[1], r.thrown[1])}), knockdowns ${r.downs[0]} : ${r.downs[1]}`);
  if (leapAt) {
    const L = r.leap;
    console.log(`  leaping hooks (${leapAt}, the first side carries it): ${L.thrown} thrown, ${L.landed} landed (${pct(L.landed, L.thrown)}, ${L.landed ? (L.J / L.landed).toFixed(0) : '-'} N·s on the average), ${L.blocked} blocked, ${L.missed} missed, ${L.downs} put him down; hit in the middle of one ${L.hitIn} times; won ${pct(r.wins[0], r.wins[0] + r.wins[1])} of the decided ones`);
  }
}
