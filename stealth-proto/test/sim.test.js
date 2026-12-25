// Whole-game runs without a browser: the same Game the page uses, driven by
// scripted input.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PHASE } from '../src/game/alert.js';
import { Game } from '../src/game/game.js';
import { anchor } from '../src/game/room.js';

const still = { x: 0, y: 0 };

test('left alone, guards keep patrolling and nobody is seen', () => {
  const game = new Game();
  const start = game.guards.map((g) => [g.x, g.y]);
  let moved = 0;
  for (let i = 0; i < 60 * 60; i++) {
    game.update(still);
    if (game.guards[0].x !== start[0][0] || game.guards[0].y !== start[0][1]) moved++;
  }
  assert.equal(game.alert.phase, PHASE.CALM);
  assert.equal(game.state, 'play');
  assert.ok(moved > 1000, 'guard A moves');
  assert.ok(game.guards.every((g) => g.state === 'patrol'));
});

test('player walks at 1 px per tick and is stopped by walls', () => {
  const game = new Game();
  const x0 = game.player.x;
  for (let i = 0; i < 20; i++) game.update({ x: 1, y: 0 });
  assert.equal(game.player.x, x0 + 20);
  for (let i = 0; i < 200; i++) game.update({ x: -1, y: 0 });
  assert.equal(game.player.x - game.cfg.player.boxW / 2, 16, 'flush against the left wall');
});

test('seen -> react -> chase -> lost -> converge -> sweep -> home -> patrol', () => {
  const game = new Game();
  const [a] = game.guards;
  // Stand in the corridor guard A walks along, a few tiles ahead of it.
  const p = anchor(5, 9);
  game.player.x = p.x;
  game.player.y = p.y;
  const seen = new Set();
  let t = 0;
  for (; t < 600 && a.state !== 'chase'; t++) {
    game.update(still);
    seen.add(a.state);
  }
  assert.ok(seen.has('react'), 'guard is startled first');
  assert.equal(a.state, 'chase');
  assert.equal(game.alert.phase, PHASE.ALERT);
  assert.equal(game.alert.value, game.alert.max);
  assert.ok(game.guards[1].state === 'converge', 'the other guard is called in');

  // Vanish: put the intruder back at the start, far from both guards.
  const s = anchor(game.room.start[0], game.room.start[1]);
  game.player.x = s.x;
  game.player.y = s.y;
  const order = [];
  for (t = 0; t < 60 * 60 && !(a.state === 'patrol' && game.guards[1].state === 'patrol'); t++) {
    game.update(still);
    if (order.at(-1) !== a.state) order.push(a.state);
    if (game.state !== 'play') break;
  }
  assert.equal(game.state, 'play', `unexpected end: ${game.state}`);
  assert.equal(game.alert.phase, PHASE.CALM);
  assert.ok(game.guards.every((g) => g.state === 'patrol'), `states: ${game.guards.map((g) => g.state)}`);
  const joined = order.join('>');
  assert.match(joined, /chase>converge>sweep.*goHome>patrol$/, joined);
});

test('a guard that reaches the intruder ends the run', () => {
  const game = new Game();
  const p = anchor(3, 9);
  game.player.x = p.x;
  game.player.y = p.y;
  for (let t = 0; t < 600 && game.state === 'play'; t++) game.update(still);
  assert.equal(game.state, 'caught');
  assert.equal(game.caughtBy, 'A');
});

test('taking the ledger and reaching the exit clears the room', () => {
  const game = new Game();
  const l = anchor(game.room.ledger[0], game.room.ledger[1]);
  game.player.x = l.x;
  game.player.y = l.y;
  game.update(still);
  assert.equal(game.hasLedger, true);
  const e = anchor(game.room.exit[0], game.room.exit[1]);
  game.player.x = e.x;
  game.player.y = e.y;
  game.update(still);
  assert.equal(game.state, 'clear');
});
