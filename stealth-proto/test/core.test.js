import test from 'node:test';
import assert from 'node:assert/strict';
import { CellGrid, SOLID, OPAQUE } from '../src/engine/grid.js';
import { Fsm, RUN, validateFsm } from '../src/engine/fsm.js';
import { quantize8 } from '../src/engine/input.js';
import { AlertCounter, PHASE } from '../src/game/alert.js';
import { CFG } from '../src/game/config.js';
import { GUARD_FSM, PRIMS } from '../src/game/guard.js';
import { findPath } from '../src/game/nav.js';
import { ARCHIVE, buildRoom } from '../src/game/room.js';
import { buildCones, castVision, lineClear } from '../src/game/vision.js';

test('grid: a box stops flush against a solid cell and slides on the free axis', () => {
  const g = new CellGrid(8, 8);
  g.fill(4, 0, 1, 8, SOLID); // wall column at x 32..40
  const r = g.moveBox({ x: 20, y: 20, w: 10, h: 6 }, 5, 3);
  assert.equal(r.x, 22); // right edge at 32
  assert.equal(r.y, 23);
  assert.equal(r.hitX, true);
  assert.equal(r.hitY, false);
  const l = g.moveBox({ x: 41, y: 20, w: 10, h: 6 }, -3, 0);
  assert.equal(l.x, 40);
});

test('grid: outside the grid counts as wall', () => {
  const g = new CellGrid(4, 4);
  assert.equal(g.has(-1, 0, SOLID), true);
  assert.equal(g.moveBox({ x: 1, y: 1, w: 4, h: 4 }, -5, 0).x, 0);
});

test('fsm: result codes pick the next state; unknown names are rejected', () => {
  const log = [];
  const prims = { a: () => 'go', b: () => RUN, hello: () => log.push('enter b') };
  const fsm = new Fsm({ one: { run: 'a', on: { go: 'two' } }, two: { enter: 'hello', run: 'b' } }, prims, 'one');
  fsm.tick();
  assert.equal(fsm.state, 'two');
  fsm.tick();
  fsm.tick();
  assert.deepEqual(log, ['enter b']);
  assert.equal(fsm.ticks, 2);
  assert.throws(() => validateFsm({ x: { run: 'nope' } }, prims));
  assert.throws(() => validateFsm({ x: { run: 'a', on: { go: 'missing' } } }, prims));
  validateFsm(GUARD_FSM, PRIMS);
});

test('input: drags snap to eight directions with a dead zone', () => {
  assert.deepEqual(quantize8(3, 3), { x: 0, y: 0 });
  assert.deepEqual(quantize8(40, 2), { x: 1, y: 0 });
  assert.deepEqual(quantize8(-30, -28), { x: -1, y: -1 });
  assert.deepEqual(quantize8(1, 50), { x: 0, y: 1 });
});

test('vision: cone faces forward, walls block it, desks do not', () => {
  const cones = buildCones(CFG.vision);
  const up = new Set(cones[0].map(([x, y]) => `${x},${y}`));
  assert.ok(up.has('0,-7'), 'sees 7 cells ahead');
  assert.ok(!up.has('0,3'), 'does not see behind');
  assert.ok(!up.has('6,0'), 'does not see far to the side');
  assert.ok(up.has('1,0'), 'near field covers the side');
  // every facing is the same cone rotated: equal sizes for straight and for diagonal facings
  assert.equal(cones[0].length, cones[2].length);
  assert.equal(cones[1].length, cones[3].length);

  const g = new CellGrid(16, 16);
  g.fill(8, 5, 1, 1, SOLID | OPAQUE);
  assert.equal(lineClear(g, 8, 8, 8, 2), false);
  assert.equal(lineClear(g, 8, 8, 8, 6), true);
  g.fill(8, 5, 1, 1, SOLID); // low desk
  assert.equal(lineClear(g, 8, 8, 8, 2), true);

  const lit = new Uint8Array(16 * 16);
  const list = [];
  g.fill(8, 5, 1, 1, SOLID | OPAQUE);
  castVision(g, cones[0], 8, 8, lit, list);
  assert.equal(lit[6 * 16 + 8], 1);
  assert.equal(lit[4 * 16 + 8], 0, 'cell behind the wall is dark');
  castVision(g, cones[4], 8, 8, lit, list);
  assert.equal(lit[6 * 16 + 8], 0, 'old result is cleared');
});

test('alert: pinned while seen, then burns through both phases', () => {
  const a = new AlertCounter(CFG.alert);
  assert.equal(a.phase, PHASE.CALM);
  a.sight(10, 20);
  a.tick();
  assert.equal(a.held, true);
  assert.equal(a.value, 200);
  let alertTicks = 0;
  while (a.phase === PHASE.ALERT) {
    a.tick();
    alertTicks++;
  }
  assert.equal(alertTicks, 100 * CFG.alert.alertTicksPerUnit);
  let evasionTicks = 0;
  while (a.phase === PHASE.EVASION) {
    a.tick();
    evasionTicks++;
  }
  assert.equal(evasionTicks, 100 * CFG.alert.evasionTicksPerUnit);
  assert.equal(a.lastSeen, null);
});

test('room: every patrol waypoint is reachable from the one before', () => {
  const room = buildRoom(ARCHIVE);
  for (const def of room.guards) {
    let at = def.at;
    for (const cmd of [...def.route, ...def.route]) {
      if (!cmd.to) continue;
      const path = findPath(room.walkable, room.w, room.h, at, cmd.to);
      assert.ok(path, `guard ${def.id}: no way from ${at} to ${cmd.to}`);
      at = cmd.to;
    }
    assert.deepEqual(at, def.at, `guard ${def.id}: route does not loop back to its start`);
  }
  assert.ok(findPath(room.walkable, room.w, room.h, room.start, room.ledger));
  assert.ok(findPath(room.walkable, room.w, room.h, room.ledger, room.exit));
});

test('nav: no cutting through a corner', () => {
  const open = (x, y) => !(x === 1 && y === 0);
  assert.deepEqual(findPath(open, 3, 3, [0, 0], [1, 1]), [[0, 1], [1, 1]]);
});
