import { OPAQUE } from '../engine/grid.js';

// Eight facings, 0 = up, clockwise.
export const DIR_VEC = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

export function dirFromVector(dx, dy) {
  return Math.round(Math.atan2(dx, -dy) / (Math.PI / 4)) & 7;
}

// Precompute, for each facing, the cell offsets a guard could see if nothing
// stood in the way: a cone ahead plus a short-range field to the sides.
export function buildCones({ range, halfAngleDeg, nearRange, nearHalfAngleDeg }) {
  return DIR_VEC.map(([fx, fy]) => {
    const fl = Math.hypot(fx, fy);
    const cells = [];
    for (let dy = -range; dy <= range; dy++) {
      for (let dx = -range; dx <= range; dx++) {
        if (dx === 0 && dy === 0) continue;
        const dist = Math.hypot(dx, dy);
        if (dist > range + 0.5) continue;
        const cos = (dx * fx + dy * fy) / (dist * fl);
        const ang = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
        if (ang <= halfAngleDeg + 1e-9 || (dist <= nearRange && ang <= nearHalfAngleDeg)) {
          cells.push([dx, dy]);
        }
      }
    }
    return cells;
  });
}

// Walk the cells between two points; sight fails on the first opaque one.
export function lineClear(grid, x0, y0, x1, y1) {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (x !== x1 || y !== y1) {
    const e2 = 2 * err;
    let mx = 0;
    let my = 0;
    if (e2 > -dy) {
      err -= dy;
      mx = sx;
    }
    if (e2 < dx) {
      err += dx;
      my = sy;
    }
    // A diagonal step may not squeeze between two opaque corners.
    if (mx && my && grid.has(x + mx, y, OPAQUE) && grid.has(x, y + my, OPAQUE)) return false;
    x += mx;
    y += my;
    if ((x !== x1 || y !== y1) && grid.has(x, y, OPAQUE)) return false;
  }
  return true;
}

// Mark every cell visible from (cx, cy) with the given cone.
// `lit` is a grid-sized byte buffer; `list` holds the indices set in it, so
// the previous result can be cleared without touching the whole buffer.
export function castVision(grid, cone, cx, cy, lit, list) {
  for (const i of list) lit[i] = 0;
  list.length = 0;
  const mark = (x, y) => {
    const i = y * grid.w + x;
    lit[i] = 1;
    list.push(i);
  };
  if (grid.inside(cx, cy)) mark(cx, cy);
  for (const [dx, dy] of cone) {
    const x = cx + dx;
    const y = cy + dy;
    if (!grid.inside(x, y) || grid.has(x, y, OPAQUE)) continue;
    if (lineClear(grid, cx, cy, x, y)) mark(x, y);
  }
  return list;
}
