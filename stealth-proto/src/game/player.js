import { dirFromVector } from './vision.js';

export class Player {
  constructor(x, y) {
    this.x = x; // feet centre
    this.y = y;
    this.dir = 0;
    this.animDist = 0;
    this.moving = false;
  }

  // `axis` is { x, y } with each component in -1, 0, 1.
  update(axis, world) {
    this.moving = false;
    if (!axis.x && !axis.y) return;
    const { speed, boxW, boxH } = world.cfg.player;
    const k = axis.x && axis.y ? Math.SQRT1_2 : 1; // same speed on diagonals
    const box = { x: this.x - boxW / 2, y: this.y - boxH, w: boxW, h: boxH };
    const r = world.grid.moveBox(box, axis.x * speed * k, axis.y * speed * k);
    const nx = r.x + boxW / 2;
    const ny = r.y + boxH;
    const moved = Math.hypot(nx - this.x, ny - this.y);
    this.x = nx;
    this.y = ny;
    this.dir = dirFromVector(axis.x, axis.y);
    if (moved > 0) {
      this.moving = true;
      this.animDist += moved;
    }
  }
}
