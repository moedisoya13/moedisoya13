// The world is a grid of 8 px cells. Each cell holds one byte of attribute
// flags. Movement and sight both read this grid and nothing else.

export const CELL = 8;
export const SOLID = 1; // blocks movement
export const OPAQUE = 2; // blocks sight

const EPS = 1e-6;

export class CellGrid {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.cells = new Uint8Array(w * h);
  }

  inside(cx, cy) {
    return cx >= 0 && cy >= 0 && cx < this.w && cy < this.h;
  }

  // Everything outside the grid behaves like a wall.
  get(cx, cy) {
    return this.inside(cx, cy) ? this.cells[cy * this.w + cx] : SOLID | OPAQUE;
  }

  has(cx, cy, flag) {
    return (this.get(cx, cy) & flag) !== 0;
  }

  fill(cx, cy, w, h, attr) {
    for (let y = cy; y < cy + h; y++) {
      for (let x = cx; x < cx + w; x++) {
        if (this.inside(x, y)) this.cells[y * this.w + x] = attr;
      }
    }
  }

  cellAt(px, py) {
    return [Math.floor(px / CELL), Math.floor(py / CELL)];
  }

  // Does the pixel box touch any cell carrying `flag`?
  boxHits(x, y, w, h, flag = SOLID) {
    const x0 = Math.floor(x / CELL);
    const y0 = Math.floor(y / CELL);
    const x1 = Math.floor((x + w - EPS) / CELL);
    const y1 = Math.floor((y + h - EPS) / CELL);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (this.has(cx, cy, flag)) return true;
      }
    }
    return false;
  }

  // Move a box by (dx, dy), one axis at a time, stopping flush against solid
  // cells. Blocked on one axis still slides along the other.
  moveBox(box, dx, dy) {
    let { x, y } = box;
    const { w, h } = box;
    let hitX = false;
    let hitY = false;

    let rem = dx;
    while (rem !== 0) {
      const s = Math.max(-1, Math.min(1, rem));
      if (!this.boxHits(x + s, y, w, h)) {
        x += s;
      } else {
        x = s > 0 ? Math.floor((x + w + s - EPS) / CELL) * CELL - w : (Math.floor((x + s) / CELL) + 1) * CELL;
        hitX = true;
        break;
      }
      rem -= s;
    }

    rem = dy;
    while (rem !== 0) {
      const s = Math.max(-1, Math.min(1, rem));
      if (!this.boxHits(x, y + s, w, h)) {
        y += s;
      } else {
        y = s > 0 ? Math.floor((y + h + s - EPS) / CELL) * CELL - h : (Math.floor((y + s) / CELL) + 1) * CELL;
        hitY = true;
        break;
      }
      rem -= s;
    }

    return { x, y, hitX, hitY };
  }
}
