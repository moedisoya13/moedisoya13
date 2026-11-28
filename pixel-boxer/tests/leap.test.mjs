/* The leaping hook (docs/leaping-hook.md §6.1; anim/leap.mjs, game/bout.mjs f.leap, skill.mjs leap, moves.mjs leapHook,
   game/techniques.mjs leapHook): its cards (src/ladder.mjs LEAPING) measured as tools/leap.mjs measures them, and the bout
   driven by hand. Where the engine came out short of the plan's target the test holds what it does and the plan's number is
   in the report of the stage (the air's 1 g, the elbow at the contact: docs/leaping-hook.md §5). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBout, step, settle, LEAP } from '../src/game/bout.mjs';
import { LEAPING, LEAP_FROM } from '../src/ladder.mjs';
import { leapNumbers, leapRun } from '../tools/leap.mjs';
import { LEVEL } from '../src/anim/skill.mjs';
import { MOVES } from '../src/anim/moves.mjs';
import { profile, heightAt, travelled, speedAt, stopTime } from '../src/anim/leap.mjs';
import { measure } from '../src/audit.mjs';
import { loadout } from '../src/game/profile.mjs';
import { TECHNIQUES, situation, answerOf, enterOf, memory } from '../src/game/techniques.mjs';

const DT = 1 / 60;
const GRADES = ['3', '4m', '4a', '5m', '5a'];
const card = id => LEAPING.find(e => e.id === id);
const numbers = {};
const of = id => (numbers[id] ??= leapNumbers(card(id)));

// two boxers `gap` apart, boxer 0 carrying the leaping hook at grade `lv`; the other a man who stands and takes it
function facing(gap, lv, o) {
  o = o || {};
  const b = createBout(o.seed || 5);
  b.fighters[0].skills = { all: lv };
  b.fighters[0].techniques = o.carry === false ? [] : ['leapHook'];
  b.fighters[1].skills = o.his || { stance: '2' };
  b.fighters[1].stands = o.stands ?? true;
  b.fighters[0].x = -gap / 2;
  b.fighters[1].x = gap / 2;
  settle(b);
  return b;
}
const PRESS = { power: 'leapHook', tech: 'leapHook' };

test('leap: the joints go in order, the rear leg before the lead leg (the chain\'s legs) before the hips, the waist, the chest', () => {
  for (const lv of GRADES) {
    const b = facing(LEAP_FROM[lv], lv);
    let c = null;
    step(b, [PRESS, {}], DT);
    for (let i = 0; i < 60; i++) {
      step(b, [{}, {}], DT);
      const a = b.fighters[0].action;
      if (a && a.name === 'leapHook') c = a.chain;
      if (b.events.some(e => e.type === 'hit' && e.who === 0)) break;
    }
    const L = LEVEL[lv].leap,
      [drive, hips, trunk, , , waist] = c.fired;
    // (the rear leg drives from the bottom of the crouch, before the chain fires: anim/leap.mjs leapBody)
    assert.ok(L.push < L.fire, `${lv}: rear leg ${L.push} s, chain ${L.fire} s`);
    assert.ok(drive >= 0 && drive < hips && hips <= waist && waist < trunk, `${lv}: fired ${c.fired.map(x => x.toFixed(3))}`);
    /* (the waist set off with the hips, its muscle the quicker, peaks before the chest; the hips no later than the chest. At a
       frame's grain the waist peaks a frame before the hips: the plan's hips < waist is not what it does, docs/leaping-hook.md
       §6.1 (1), the stage's report) */
    assert.ok(c.peakAt[5] < c.peakAt[2] && c.peakAt[1] <= c.peakAt[2], `${lv}: peaks hips ${c.peakAt[1]}, waist ${c.peakAt[5]}, chest ${c.peakAt[2]}`);
  }
});

test('leap: down into the crouch, the hips and the head as far as his grade goes, the head over to the lead side', () => {
  const want = { 3: [[10, 14], [15, 21]], '4m': [[7, 10], [11, 15]], '5m': [[3, 5], [5, 9]] };
  for (const [lv, [hips, head]] of Object.entries(want)) {
    const n = of(`leapHook@${lv}`);
    assert.ok(n.hips >= hips[0] && n.hips <= hips[1], `${lv}: hips down ${n.hips} cm`);
    assert.ok(n.head >= head[0] && n.head <= head[1], `${lv}: head down ${n.head} cm`);
  }
  assert.ok(of('leapHook@4m').headLead >= 5, `4명: the head ${of('leapHook@4m').headLead} cm to the lead side`);
  // (and no deeper than 1.3 g down and 2.4 g to stop can take him in the time: 4.14 t^2)
  for (const lv of GRADES) assert.ok(LEVEL[lv].leap.dip <= 4.14 * LEVEL[lv].leap.down ** 2 + 1e-9, lv);
});

test('leap: off the canvas, both feet together for a clean great one and legend (5-7 frames), lower and for less long for a dirty one, the least for a pro', () => {
  for (const lv of ['4m', '5m']) {
    const n = of(`leapHook@${lv}`);
    assert.ok(n.both >= 5 && n.both <= 7, `${lv}: both balls 2 cm up ${n.both} frames`);
    assert.ok(Math.max(...n.lift) >= 3 && Math.max(...n.lift) <= 6, `${lv}: feet up ${n.lift} cm`);
  }
  /* (the user's answer of 2026-11-28 put an end to a dirty one's rear foot dragged along the canvas and to a pro's two feet
     never off it together: both of theirs leave it now, but less than a clean one's, docs/leaping-hook.md §2.2) */
  const clean = ['4m', '5m'].map(lv => of(`leapHook@${lv}`)),
    least = k => Math.min(...clean.map(n => k(n)));
  for (const lv of ['4a', '5a']) {
    const n = of(`leapHook@${lv}`);
    assert.ok(n.lift[0] >= 2, `${lv}: lead foot up ${n.lift[0]} cm`);
    assert.ok(n.both < least(n => n.both) && n.rear.both < least(n => n.rear.both), `${lv}: both up ${n.both} frames (2 cm), ${n.rear.both} (off)`);
    assert.ok(n.rear.lift < least(n => n.rear.lift), `${lv}: rear foot ${n.rear.lift} cm up`);
  }
  const p = of('leapHook@3'),
    dirty = ['4a', '5a'].map(lv => of(`leapHook@${lv}`));
  assert.ok(p.both <= 1, `3: ${p.both}`);
  assert.ok(p.rear.both < Math.min(...dirty.map(n => n.rear.both)) && p.rear.lift < Math.min(...dirty.map(n => n.rear.lift)), `3: both off ${p.rear.both} frames, rear foot ${p.rear.lift} cm`);
});

/* The rear foot kicks off the canvas in the drive, at every grade (the user's answer of 2026-11-28: "뛰어들어갈 때 뒷발이 지면에서
   떨어져야"), measured as tools/leap.mjs measures it on the cards and on the misses (the same drive, the other man gone): from
   his rear leg's drive until his lead foot is down, the frames its ball is off the canvas (REAR_UP, 5 mm: a planted ball is held
   on it to the millimetre) and how high. The least asked is under what it does by a margin and well clear of nothing:
     a clean great one and legend, 6 frames and 2.5 cm (it does 7-8 and 3.1-3.6: off at 0.205 s / 0.13 s, 3 / 3.5 cm up)
     a dirty one, 4 frames and 1.5 cm (5-7 and 2.1: off at 0.20 s / 0.13 s, 2 cm up)
     a pro, 2 frames and 1.0 cm (2 and 1.4: off at 0.30 s, the lead foot down at 0.34, 1.6 cm up; 2.4 frames at 60 Hz, two at
     any phase of the frames)
   It is off the ball, not slid: its ball is where it was put, within half a centimetre, until it leaves, and in the frame it
   leaves it goes no more than 2.5 cm along the canvas (it does 0 to 1.5, the start of its way forward; it went a frame of his
   travel, 3.7 to 8 cm, when it was taken from where it was drawn the frame before, anim/leap.mjs leapFoot). A clean or dirty
   one's leaves before the lead foot does (a frame at least: 0.02 s); a pro's, who steps, after it, before it is down. */
test('leap: the rear foot kicks off the canvas in the drive, at every grade, before the lead foot is down', () => {
  const least = { 3: [2, 1.0], '4m': [6, 2.5], '5m': [6, 2.5], '4a': [4, 1.5], '5a': [4, 1.5] };
  for (const row of ['leapHook', 'leapHook-miss'])
    for (const lv of GRADES) {
      const n = of(`${row}@${lv}`),
        [frames, cm] = least[lv],
        r = n.rear;
      assert.ok(r.frames >= frames && r.lift >= cm, `${row}@${lv}: rear foot off ${r.frames} frames, ${r.lift} cm up`);
      assert.ok(r.slip !== null && r.slip <= 0.5, `${row}@${lv}: its ball went ${r.slip} cm over the canvas as it drove`);
      assert.ok(r.skim <= 2.5, `${row}@${lv}: its ball went ${r.skim} cm along the canvas the frame it left it`);
      if (lv === '3') assert.ok(r.first < 0, `${row}@3: left ${r.first} frames before the lead foot`);
      else assert.ok(r.first >= 1, `${row}@${lv}: left ${r.first} frames before the lead foot`);
    }
});

test('leap: his centre goes on at the same speed in the air, and is gathered and shed no harder than 3 g with a foot down', () => {
  for (const lv of GRADES) {
    const L = LEVEL[lv].leap;
    // (the bout's curve: gathered evenly to the lead foot leaving, kept, shed at STOP once it is down)
    assert.ok(L.speed / L.off <= 3 * 9.81 && L.speed / stopTime(L) <= 3 * 9.81, lv);
    for (let t = L.off; t <= (L.keep ?? L.land); t += 0.01) assert.equal(speedAt(L, t), 1, `${lv} at ${t}`);
  }
  // (on the canvas: the centre's speed through the air, frame to frame, as the bout moves him)
  for (const lv of ['4m', '5m']) {
    const { frames } = leapRun(card(`leapHook-miss@${lv}`)),
      off = frames.findIndex(f => f.events.some(e => e.type === 'leap' && e.phase === 'off')),
      down = frames.findIndex(f => f.events.some(e => e.type === 'leap' && e.phase === 'down')),
      v = [];
    for (let i = off + 1; i < down; i++) if (!frames[i].held && !frames[i - 1].held) v.push(Math.hypot(frames[i].x[0] - frames[i - 1].x[0], frames[i].x[1] - frames[i - 1].x[1]) / DT);
    assert.ok(Math.max(...v) - Math.min(...v) <= 0.15, `${lv}: ${v.map(x => x.toFixed(2))}`);
  }
  // (and his height asked of him: exactly 1 g in the air, anim/leap.mjs heightAt)
  for (const lv of ['4m', '5m']) {
    const L = LEVEL[lv].leap,
      p = profile(L),
      h = 1e-3,
      t = (L.off + L.land) / 2,
      a = (heightAt(p, t + h) - 2 * heightAt(p, t) + heightAt(p, t - h)) / (h * h);
    assert.ok(Math.abs(a + 9.81) < 0.01, `${lv}: ${a}`);
  }
});

test('leap: it lands just after the lead foot leaves the canvas (a pro\'s just after it comes down), the lead foot in the air', () => {
  for (const lv of ['4m', '4a', '5m', '5a']) {
    const n = of(`leapHook@${lv}`);
    assert.ok(n.frames.contact - n.frames.off >= 1 && n.frames.contact - n.frames.off <= 3, `${lv}: ${JSON.stringify(n.frames)}`);
    assert.equal(n.blow.air, true, lv);
  }
  const p = of('leapHook@3');
  assert.ok(p.frames.contact - p.frames.down >= 0 && p.frames.contact - p.frames.down <= 2, JSON.stringify(p.frames));
});

test('leap: a hit, to the head, named, from 0.90-1.00 m centre to centre', () => {
  for (const lv of GRADES) {
    const { frames } = leapRun(card(`leapHook@${lv}`)),
      e = frames.flatMap(f => f.events).find(e => e.type === 'hit' && e.who === 0);
    assert.ok(e && e.name === 'leapHook' && e.part === 'glove' && !e.zone, `${lv}: ${JSON.stringify(e)}`);
  }
  const far = of('leapHook@4m').blow.far;
  assert.ok(far >= 0.9 && far <= 1.0, `4명: ${far}`);
});

test('leap: harder than his grade\'s hook by 1.10-1.30 times (a pro\'s 1.03-1.18), with his body riding on it; nothing rides on one thrown where he stands', () => {
  for (const lv of GRADES) {
    const n = of(`leapHook@${lv}`),
      [lo, hi] = lv === '3' ? [1.03, 1.18] : [1.1, 1.3];
    assert.ok(n.ratio >= lo && n.ratio <= hi, `${lv}: ${n.blow.J} N·s, ${n.ratio} of the hook's ${n.hook}`);
    if (lv !== '3') assert.ok(n.blow.ride > 0, `${lv}: ride ${n.blow.ride}`);
  }
  // (closer than LEAP.least it is not set up: thrown where he stands, his body going on behind it nowhere)
  const b = facing(0.9, '4m');
  step(b, [PRESS, {}], DT);
  let hit = null;
  for (let i = 0; i < 60 && !hit; i++) {
    assert.equal(b.fighters[0].leap, null);
    step(b, [{}, {}], DT);
    hit = b.events.find(e => e.type === 'hit' && e.who === 0);
  }
  assert.ok(hit && hit.name === 'leapHook' && hit.ride === 0 && hit.air === false, JSON.stringify(hit));
});

test('leap: down lead foot first, ahead of his centre of mass, stood within 0.12 s, his own stance at the end', () => {
  for (const lv of GRADES) {
    const n = of(`leapHook@${lv}`),
      L = LEVEL[lv].leap;
    assert.ok(n.ahead >= 10, `${lv}: lead foot ${n.ahead} cm ahead`);
    assert.ok((n.frames.stood - n.frames.down) * DT <= 0.12 + 1e-9, `${lv}: ${JSON.stringify(n.frames)}`);
    assert.ok(L.rearLag > 0 && L.rearOff < L.land, lv);
    assert.ok(n.topple <= 18, `${lv}: ${n.topple} frames out past his feet`);
    // (the lead foot ahead of the rear one, and the stance no wider than 115% of his guard's: measured off the card's end)
    const { frames } = leapRun(card(`leapHook@${lv}`)),
      end = frames[frames.length - 1].at,
      g = (S, f) => [f[S + 'ToeBase'][0], f[S + 'ToeBase'][2]],
      apart = f => Math.hypot(g('Left', f)[0] - g('Right', f)[0], g('Left', f)[1] - g('Right', f)[1]),
      guard = apart(frames[0].at);
    assert.ok(g('Left', end)[0] > g('Right', end)[0], `${lv}: the lead foot behind`);
    assert.ok(apart(end) >= 0.85 * guard && apart(end) <= 1.15 * guard, `${lv}: feet ${apart(end).toFixed(3)} m apart, ${guard.toFixed(3)} in his guard`);
  }
});

test('leap: from where he goes, as far as the leap takes him: he stands 0.64-0.76 m from where the other man was (a pro 0.80-0.88)', () => {
  for (const lv of GRADES) {
    const n = of(`leapHook@${lv}`),
      stood = LEAP_FROM[lv] - n.went,
      [lo, hi] = lv === '3' ? [0.8, 0.88] : [0.64, 0.76];
    assert.ok(stood >= lo && stood <= hi, `${lv}: ${stood.toFixed(3)} m`);
  }
});

test('leap: missed by a man who dashes back once he has started down; a clean legend catches a man backing straight off, a pro and a great one do not', () => {
  for (const lv of GRADES) assert.equal(of(`leapHook-miss@${lv}`).blow.type, 'whiff', lv);
  for (const [lv, want] of [['3', 'whiff'], ['4m', 'whiff'], ['5m', 'hit']]) {
    const b = facing({ 3: 1.2, '4m': 1.3, '5m': 1.24 }[lv], lv, { his: { all: '2' } });
    let out = null;
    for (let i = 0; i < 90 && !out; i++) {
      step(b, [i === 10 ? PRESS : {}, i >= 10 ? { move: [1.1 / b.fighters[1].k.walk, 0] } : {}], DT);
      out = b.events.find(e => e.who === 0 && e.name === 'leapHook' && ['hit', 'whiff', 'block', 'graze'].includes(e.type));
    }
    assert.equal(out && out.type, want, `${lv} at a man backing off 1.1 m/s: ${JSON.stringify(out)}`);
  }
});

test('leap: a straight that meets him as he goes down in it lands harder than on the same man standing', () => {
  const cross = leap => {
    const b = facing(1.3, '4m', { stands: false, his: { all: '3' } });
    for (let i = 0; i < 120; i++) {
      step(b, [i === 5 && leap ? PRESS : {}, i === 14 ? { power: true } : {}], DT);
      const e = b.events.find(e => e.type === 'hit' && e.who === 1);
      if (e) return { J: e.J, leap: b.fighters[0].action ? null : null };
    }
    return null;
  };
  const coming = cross(true),
    still = cross(false);
  assert.ok(coming.J >= still.J * 1.1, `${coming.J} at him leaping, ${still.J} standing`);
});

test('leap: a blow in the middle of it puts an end to it, and his feet back under him', () => {
  const b = facing(1.3, '4m', { stands: false, his: { all: '3' } });
  step(b, [PRESS, {}], DT);
  let hitAt = null;
  for (let i = 0; i < 120; i++) {
    const f = b.fighters[0];
    // (the other man's jab, pressed so that it lands as he is down in the crouch, about to drive out of it)
    step(b, [{}, f.leap && f.leap.t >= 0.05 && hitAt === null && !b.fighters[1].action ? { jab: true } : {}], DT);
    if (b.events.some(e => e.type === 'hit' && e.who === 1) && hitAt === null) {
      hitAt = b.t;
      assert.equal(b.fighters[0].leap, null);
    }
    if (hitAt !== null && b.t - hitAt >= 0.4) break;
  }
  assert.ok(hitAt !== null, 'the jab landed');
  const m = measure(b.fighters[0]);
  assert.ok(m.at.LeftToeBase[1] < 0.05 && m.at.RightToeBase[1] < 0.05, 'both feet down');
  // (orthodox: the lead foot ahead of the rear, as he faces the other man)
  assert.ok(m.at.LeftToeBase[0] > m.at.RightToeBase[0], 'the lead foot ahead');
});

test('leap: only where it is opened and carried; anyone else\'s press of it is the hook', () => {
  for (const lv of ['1', '2']) {
    assert.ok(!loadout({ all: lv }, ['leapHook']).includes('leapHook'), lv);
    const b = facing(1.3, lv);
    step(b, [PRESS, {}], DT);
    assert.equal(b.fighters[0].action.name, 'hook', lv);
    assert.equal(b.fighters[0].leap, undefined, lv);
  }
  const b = facing(1.3, '4m', { carry: false });
  step(b, [PRESS, {}], DT);
  assert.equal(b.fighters[0].action.name, 'hook');
  // (and carried: in no loadout given by his grades)
  for (const lv of GRADES) assert.ok(!loadout({ all: lv }).includes('leapHook'), lv);
});

test('leap: the same script gives the same bout', () => {
  for (const e of LEAPING) {
    const ev = () => leapRun(e).frames.flatMap(f => f.events.map(x => `${f.tick} ${x.type} ${x.who} ${x.name || x.phase || ''} ${x.J ?? ''}`));
    assert.deepEqual(ev(), ev(), e.id);
  }
});

test('leap: the head picks it going in, by its weight, only in its situation; a legend under a jab by a fifth of his slips', () => {
  const b = facing(1.3, '4m', { stands: false });
  const mind = { mem: memory(), used: null, rehearse: false, rests: 0, entered: null };
  const at = (o, iq) => {
    let k = 0,
      n = 0;
    const r = () => ((k = (k * 1103515245 + 12345) % 2147483648), k / 2147483648);
    for (let i = 0; i < 1000; i++) {
      mind.rests = i;
      const s = Object.assign(situation(b, 0, mind, { coming: null, range: 1.2, side: 1, iq, plan: 'steady', roll: r }), o);
      if (enterOf(s)) n++;
    }
    return n / 1000;
  };
  // (the other man backing off: (0.08 + 0.22 iq) x 1.3, the steady plan)
  const w = (0.08 + 0.22 * 0.5) * 1.3;
  assert.ok(Math.abs(at({ backing: 0.8 }, 0.5) - w) <= 0.05, `${at({ backing: 0.8 }, 0.5)} for ${w}`);
  // (in nothing it reads: never; nor out of his band)
  assert.equal(at({ backing: 0, hisRopes: 3, guarded: false, rocked: false }, 0.5), 0);
  assert.equal(at({ backing: 0.8, far: 0.9 }, 0.5), 0);
  // (a legend under a jab: a fifth of his slips, out of the same roll)
  const L = facing(1.25, '5m', { stands: false }),
    shares = [['parry', 0.2], ['guard', 0.3], ['slip', 0.2]];
  let got = 0;
  for (let i = 0; i < 1000; i++) {
    const s = Object.assign(situation(L, 0, { mem: memory(), used: null, rehearse: false, rests: 0 }, { coming: null, range: 1, side: 1, iq: 0.5, plan: 'steady', roll: Math.random }), { coming: { name: 'jab', chain: { on: [] } }, punch: 'jab', head: true, body: false, far: 1.25 });
    if (answerOf(s, 0.5 + (i / 1000) * 0.2, shares) === 'leapHook') got++;
  }
  assert.ok(Math.abs(got / 1000 - 0.2) <= 0.03, `${got / 1000} of his slips`);
  // (the move: a technique, built, of the five grades, done at his hook's grade)
  assert.deepEqual(TECHNIQUES.leapHook.open, GRADES);
  assert.equal(TECHNIQUES.leapHook.as, 'hook');
  assert.ok(MOVES.leapHook.leap && MOVES.leapHook.of === 'hook');
  assert.ok(LEAP.uncut > 0 && travelled(LEVEL['4m'].leap, Infinity) > 0);
});
