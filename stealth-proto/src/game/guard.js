import { Fsm, RUN } from '../engine/fsm.js';
import { PHASE } from './alert.js';
import { CFG } from './config.js';
import { findPath } from './nav.js';
import { anchor, tileOf } from './room.js';
import { castVision, dirFromVector } from './vision.js';

// What a guard does is this table. Each state runs one primitive from PRIMS
// below; the code it returns picks the next state.
//
//   patrol ──seen──▶ react ──done──▶ chase ──lost──▶ converge ──arrived──▶ sweep
//      ▲                                                 │ calm              │ calm
//      └──────────────arrived────────── goHome ◀─────────┴───────────────────┘
//
// `alarm` (someone else raised the alert) sends patrol, sweep and goHome to
// converge; `seen` from converge or sweep goes straight back to chase.
export const GUARD_FSM = {
  patrol: { run: 'patrol', on: { seen: 'react', alarm: 'converge' } },
  react: { enter: 'startle', run: 'wait', arg: CFG.guard.reactTicks, on: { done: 'chase' } },
  chase: { run: 'chase', on: { lost: 'converge', caught: 'hold' } },
  converge: { run: 'converge', on: { seen: 'chase', arrived: 'sweep', calm: 'goHome' } },
  sweep: { run: 'sweep', on: { seen: 'chase', alarm: 'converge', calm: 'goHome' } },
  goHome: { run: 'goHome', on: { seen: 'react', alarm: 'converge', arrived: 'patrol' } },
  hold: { run: 'idle' },
};

// ---- movement helpers ----

function stepToward(g, x, y, speed) {
  const dx = x - g.x;
  const dy = y - g.y;
  const d = Math.hypot(dx, dy);
  if (d <= speed) {
    g.x = x;
    g.y = y;
    g.animDist += d;
    g.moving = d > 0;
    return true;
  }
  g.x += (dx / d) * speed;
  g.y += (dy / d) * speed;
  g.dir = dirFromVector(dx, dy);
  g.animDist += speed;
  g.moving = true;
  return false;
}

function planTo(g, world, tx, ty) {
  const { room } = world;
  g.goal = [tx, ty];
  g.path = findPath(room.walkable, room.w, room.h, tileOf(g), [tx, ty]);
  return g.path !== null;
}

function hasGoal(g, tx, ty) {
  return g.path && g.goal && g.goal[0] === tx && g.goal[1] === ty;
}

// Walk the planned path. True once the last tile is reached.
function followPath(g, speed) {
  if (!g.path || g.path.length === 0) return true;
  const p = anchor(g.path[0][0], g.path[0][1]);
  if (stepToward(g, p.x, p.y, speed)) g.path.shift();
  return g.path.length === 0;
}

function face(g, target) {
  if (target.x !== g.x || target.y !== g.y) g.dir = dirFromVector(target.x - g.x, target.y - g.y);
}

function advanceRoute(g) {
  g.routeIdx = (g.routeIdx + 1) % g.route.length;
  g.wait = 0;
  g.path = null;
}

// The tile the guard should be standing on to resume its route.
function resumeTile(g) {
  for (let n = 0; n < g.route.length; n++) {
    const cmd = g.route[(g.routeIdx - n + g.route.length) % g.route.length];
    if (cmd.to) return cmd.to;
  }
  return g.home;
}

// ---- primitives ----

export const PRIMS = {
  // Follow the route: walk to a tile, or stand and look.
  patrol(g, world) {
    if (g.sees) return 'seen';
    if (world.alert.phase === PHASE.ALERT) return 'alarm';
    const cmd = g.route[g.routeIdx];
    if (cmd.to) {
      if (!hasGoal(g, cmd.to[0], cmd.to[1])) planTo(g, world, cmd.to[0], cmd.to[1]);
      if (followPath(g, world.cfg.guard.patrolSpeed)) advanceRoute(g);
    } else {
      g.dir = cmd.look;
      if (++g.wait >= cmd.ticks) advanceRoute(g);
    }
    return RUN;
  },

  // The moment of discovery: turn to the intruder and raise the alert.
  startle(g, world) {
    face(g, world.player);
    g.unseen = 0;
    world.alert.sight(world.player.x, world.player.y);
  },

  wait(g, world, fsm) {
    if (g.sees) world.alert.sight(world.player.x, world.player.y);
    return fsm.ticks >= fsm.arg ? 'done' : RUN;
  },

  // Run the intruder down. Without sight, head for the last sighting and give
  // up after a short grace period.
  chase(g, world) {
    const { player, alert, cfg } = world;
    if (Math.hypot(player.x - g.x, player.y - g.y) <= cfg.guard.catchDist) {
      world.caughtBy = g.id;
      return 'caught';
    }
    if (g.sees) {
      alert.sight(player.x, player.y);
      g.unseen = 0;
    } else if (++g.unseen > cfg.guard.loseSightTicks) {
      return 'lost';
    }
    const target = g.sees || !alert.lastSeen ? player : alert.lastSeen;
    const [tx, ty] = tileOf(target);
    if (!hasGoal(g, tx, ty)) planTo(g, world, tx, ty);
    if (g.path && g.path.length <= 1) {
      stepToward(g, target.x, target.y, cfg.guard.chaseSpeed); // last stretch: straight at the target
    } else {
      followPath(g, cfg.guard.chaseSpeed);
    }
    if (g.sees) face(g, player);
    return RUN;
  },

  // Go to wherever the intruder was last seen, by anyone.
  converge(g, world) {
    const { alert, cfg } = world;
    if (g.sees) return 'seen';
    if (alert.phase === PHASE.CALM || !alert.lastSeen) return 'calm';
    if (g.knownStamp !== alert.stamp || !g.path) {
      g.knownStamp = alert.stamp;
      const [tx, ty] = tileOf(alert.lastSeen);
      if (!planTo(g, world, tx, ty)) return 'arrived';
    }
    return followPath(g, cfg.guard.convergeSpeed) ? 'arrived' : RUN;
  },

  // Stand and look around, a quarter turn at a time.
  sweep(g, world, fsm) {
    const { alert, cfg } = world;
    if (g.sees) return 'seen';
    if (alert.phase === PHASE.CALM) return 'calm';
    if (alert.stamp !== g.knownStamp) return 'alarm';
    if (fsm.ticks > 0 && fsm.ticks % cfg.guard.sweepTurnTicks === 0) g.dir = (g.dir + 2) & 7;
    return RUN;
  },

  // Walk back to the route.
  goHome(g, world) {
    if (g.sees) return 'seen';
    if (world.alert.phase === PHASE.ALERT) return 'alarm';
    const [tx, ty] = resumeTile(g);
    if (!hasGoal(g, tx, ty)) planTo(g, world, tx, ty);
    return followPath(g, world.cfg.guard.returnSpeed) ? 'arrived' : RUN;
  },

  idle() {
    return RUN;
  },
};

export class Guard {
  constructor(def, grid) {
    const p = anchor(def.at[0], def.at[1]);
    this.id = def.id;
    this.x = p.x;
    this.y = p.y;
    this.dir = def.dir;
    this.home = def.at;
    this.route = def.route;
    this.routeIdx = 0;
    this.wait = 0;
    this.path = null;
    this.goal = null;
    this.knownStamp = -1;
    this.unseen = 0;
    this.sees = false;
    this.lit = new Uint8Array(grid.w * grid.h); // cells this guard can see right now
    this.litList = [];
    this.animDist = 0;
    this.moving = false;
    this.fsm = new Fsm(GUARD_FSM, PRIMS, 'patrol');
  }

  get state() {
    return this.fsm.state;
  }

  // Recompute sight. Runs every other tick; guards take turns.
  think(world) {
    const { grid, player, cones } = world;
    const [cx, cy] = grid.cellAt(this.x, this.y - 3);
    castVision(grid, cones[this.dir], cx, cy, this.lit, this.litList);
    const [px, py] = grid.cellAt(player.x, player.y - 3);
    this.sees = grid.inside(px, py) && this.lit[py * grid.w + px] === 1;
  }

  // Runs every tick.
  act(world) {
    this.moving = false;
    this.fsm.tick(this, world);
  }
}
