import { CELL } from '../engine/grid.js';
import { TILE } from './room.js';

// Column of each tile in assets/tiles.png.
const T = { floorA: 0, floorB: 1, wallTop: 2, wallFace: 3, shelfTop: 4, shelfFace: 5, desk: 6, exitOff: 7, exitOn: 8, ledger: 9 };

// Sheet rows: 0 facing down, 1 facing up, 2 side (drawn facing right).
// Returns [row, flip] for a facing 0..7 (0 = up, clockwise).
const FACING = [[1, false], [2, false], [2, false], [2, false], [0, false], [2, true], [2, true], [2, true]];
// Walk cycles, as columns: 0 stand, 1 step A, 2 step B.
const CYCLE_FRONT = [1, 0, 2, 0];
const CYCLE_SIDE = [1, 2, 1, 0];

const LIGHT = {
  patrol: 'rgba(255, 190, 40, 0.42)',
  goHome: 'rgba(255, 190, 40, 0.42)',
  converge: 'rgba(255, 130, 30, 0.45)',
  sweep: 'rgba(255, 130, 30, 0.45)',
  react: 'rgba(240, 60, 50, 0.5)',
  chase: 'rgba(240, 60, 50, 0.5)',
  hold: 'rgba(240, 60, 50, 0.5)',
};
const MARK = { react: '!', chase: '!', hold: '!', converge: '?', sweep: '?' };
const GLYPH = {
  '!': ['##', '##', '##', '..', '##'],
  '?': ['###', '..#', '.##', '...', '.#.'],
};

function tileColumn(room, tx, ty, hasLedger) {
  const ch = room.tileAt(tx, ty);
  if (ch === '#') return room.tileAt(tx, ty + 1) === '#' ? T.wallTop : T.wallFace;
  if (ch === 'S') return room.tileAt(tx, ty + 1) === 'S' ? T.shelfTop : T.shelfFace;
  if (ch === 'D') return T.desk;
  if (ch === 'E') return hasLedger ? T.exitOn : T.exitOff;
  return (tx + ty) % 2 ? T.floorB : T.floorA;
}

function drawActor(ctx, sheet, a, pxPerStep) {
  const [row, flip] = FACING[a.dir];
  const step = Math.floor(a.animDist / pxPerStep) % 4;
  const col = a.moving ? (row === 2 ? CYCLE_SIDE : CYCLE_FRONT)[step] : 0;
  const x = Math.round(a.x);
  const y = Math.round(a.y);
  ctx.fillStyle = 'rgba(40, 50, 80, 0.3)'; // ground shadow
  ctx.fillRect(x - 5, y - 2, 10, 3);
  ctx.fillRect(x - 4, y - 3, 8, 5);
  sheet.draw(ctx, col, row, x - 8, y - 22, flip);
}

function drawGlyph(ctx, ch, x, y, color) {
  const rows = GLYPH[ch];
  ctx.fillStyle = '#1b2033';
  ctx.fillRect(x - 1, y - 1, rows[0].length + 2, rows.length + 2);
  ctx.fillStyle = color;
  rows.forEach((r, j) => {
    [...r].forEach((c, i) => {
      if (c === '#') ctx.fillRect(x + i, y + j, 1, 1);
    });
  });
}

// Draw one frame. `art` holds the three sheets; `opts.vision` toggles the
// sight grid.
export function drawGame(ctx, game, art, opts) {
  const { room, grid, guards, player, alert } = game;

  for (let ty = 0; ty < room.h; ty++) {
    for (let tx = 0; tx < room.w; tx++) {
      art.tiles.draw(ctx, tileColumn(room, tx, ty, game.hasLedger), 0, tx * TILE, ty * TILE);
    }
  }

  // Sight: one square per lit cell, with a 1 px gap so the grid shows.
  if (opts.vision) {
    for (const g of guards) {
      ctx.fillStyle = LIGHT[g.state];
      for (const i of g.litList) {
        ctx.fillRect((i % grid.w) * CELL, Math.floor(i / grid.w) * CELL, CELL - 1, CELL - 1);
      }
    }
    if (alert.lastSeen) {
      const x = Math.round(alert.lastSeen.x);
      const y = Math.round(alert.lastSeen.y) - 3;
      ctx.fillStyle = '#c0281f';
      for (let k = -3; k <= 3; k++) {
        ctx.fillRect(x + k, y + k, 1, 1);
        ctx.fillRect(x + k, y - k, 1, 1);
      }
    }
  }

  if (!game.hasLedger) {
    art.tiles.draw(ctx, T.ledger, 0, room.ledger[0] * TILE, room.ledger[1] * TILE);
  }

  const actors = [
    { a: player, sheet: art.mori },
    ...guards.map((g) => ({ a: g, sheet: art.warden })),
  ].sort((p, q) => p.a.y - q.a.y);
  for (const { a, sheet } of actors) drawActor(ctx, sheet, a, game.cfg.anim.pxPerStep);

  for (const g of guards) {
    const ch = MARK[g.state];
    if (ch) drawGlyph(ctx, ch, Math.round(g.x) - 1, Math.round(g.y) - 31, ch === '!' ? '#ff5a46' : '#ffd15c');
  }
}
