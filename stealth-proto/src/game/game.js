import { AlertCounter } from './alert.js';
import { CFG } from './config.js';
import { Guard } from './guard.js';
import { Player } from './player.js';
import { ARCHIVE, EXIT, anchor, buildRoom, tileOf } from './room.js';
import { buildCones } from './vision.js';

// The whole game state, and the order things happen in each tick.
// It has no drawing and no DOM, so it runs the same in a browser and in tests.
export class Game {
  constructor(cfg = CFG, roomDef = ARCHIVE) {
    this.cfg = cfg;
    this.roomDef = roomDef;
    this.cones = buildCones(cfg.vision);
    this.reset();
  }

  reset() {
    this.room = buildRoom(this.roomDef);
    this.grid = this.room.grid;
    const s = anchor(this.room.start[0], this.room.start[1]);
    this.player = new Player(s.x, s.y);
    this.guards = this.room.guards.map((def) => new Guard(def, this.grid));
    this.alert = new AlertCounter(this.cfg.alert);
    this.tick = 0;
    this.state = 'play'; // play | caught | clear
    this.hasLedger = false;
    this.caughtBy = null;
    for (const g of this.guards) g.think(this);
  }

  update(axis) {
    if (this.state !== 'play') return;
    this.tick++;

    this.player.update(axis, this);

    this.guards.forEach((g, i) => {
      if ((this.tick + i) % this.cfg.guard.thinkEvery === 0) g.think(this);
      g.act(this);
    });

    this.alert.tick();

    const [tx, ty] = tileOf({ x: this.player.x, y: this.player.y - 3 });
    if (!this.hasLedger && tx === this.room.ledger[0] && ty === this.room.ledger[1]) {
      this.hasLedger = true;
    }
    const [cx, cy] = this.grid.cellAt(this.player.x, this.player.y - 3);
    if (this.caughtBy) {
      this.state = 'caught';
    } else if (this.hasLedger && this.grid.has(cx, cy, EXIT)) {
      this.state = 'clear';
    }
  }
}
