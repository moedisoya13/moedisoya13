import { CellGrid, SOLID, OPAQUE } from '../engine/grid.js';

export const TILE = 16; // art tiles are 2 x 2 cells
export const EXIT = 4; // cell flag, on top of the engine's SOLID and OPAQUE

// Map legend:
//   #  wall          blocks movement and sight
//   S  bookshelf     blocks movement and sight
//   D  desk          blocks movement only: guards see over it
//   .  floor
//   P  where the intruder starts      L  the ledger      E  the way out
//
// Guard routes are lists of commands: walk `to` a tile, or `look` in a
// direction (0 = up, clockwise to 7) for a number of ticks.
export const ARCHIVE = {
  name: '기록 보관실',
  tiles: [
    '############',
    '#..........#',
    '#.SS.SS..L.#',
    '#........D.#',
    '#.SS.SS....#',
    '#..........#',
    '####..######',
    '#..........#',
    '#.D..SSS...#',
    '#..........#',
    '#..SS...SS.#',
    '#..........#',
    '#.SS..D....#',
    '#..........#',
    '#P........E#',
    '############',
  ],
  guards: [
    {
      id: 'A',
      at: [1, 9],
      dir: 2,
      route: [
        { to: [10, 9] },
        { look: 4, ticks: 40 },
        { to: [10, 11] },
        { to: [1, 11] },
        { look: 0, ticks: 40 },
        { to: [1, 9] },
      ],
    },
    {
      id: 'B',
      at: [10, 5],
      dir: 6,
      route: [
        { to: [1, 5] },
        { to: [1, 1] },
        { look: 2, ticks: 40 },
        { to: [10, 1] },
        { to: [10, 5] },
        { look: 6, ticks: 50 },
      ],
    },
  ],
};

const ATTR = { '#': SOLID | OPAQUE, S: SOLID | OPAQUE, D: SOLID, E: EXIT };
const BLOCKING = '#SD';

export function buildRoom(def) {
  const h = def.tiles.length;
  const w = def.tiles[0].length;
  const grid = new CellGrid(w * 2, h * 2);
  const found = {};
  def.tiles.forEach((row, ty) => {
    if (row.length !== w) throw new Error(`room: row ${ty} is ${row.length} tiles wide, expected ${w}`);
    [...row].forEach((ch, tx) => {
      grid.fill(tx * 2, ty * 2, 2, 2, ATTR[ch] ?? 0);
      if ('PLE'.includes(ch)) found[ch] = [tx, ty];
    });
  });
  for (const ch of 'PLE') {
    if (!found[ch]) throw new Error(`room: map has no "${ch}" tile`);
  }
  const tileAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= w || ty >= h ? '#' : def.tiles[ty][tx]);
  return {
    name: def.name,
    w,
    h,
    grid,
    tileAt,
    walkable: (tx, ty) => !BLOCKING.includes(tileAt(tx, ty)),
    start: found.P,
    ledger: found.L,
    exit: found.E,
    guards: def.guards,
  };
}

// Where an actor's feet rest when it stands on a tile.
export function anchor(tx, ty) {
  return { x: tx * TILE + 8, y: ty * TILE + 11 };
}

export function tileOf(p) {
  return [Math.floor(p.x / TILE), Math.floor(p.y / TILE)];
}
