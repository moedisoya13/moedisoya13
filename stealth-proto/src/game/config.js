// Every tuning number lives here. Distances are pixels, times are ticks
// (60 per second), speeds are pixels per tick.

export const CFG = {
  view: { w: 192, h: 256 },

  player: {
    speed: 1,
    boxW: 10, // collision box at the feet
    boxH: 6,
  },

  guard: {
    patrolSpeed: 0.5,
    chaseSpeed: 1.1,
    convergeSpeed: 0.8,
    returnSpeed: 0.5,
    thinkEvery: 2, // sight is recomputed every other tick, guards taking turns
    reactTicks: 24, // frozen "!" moment before the chase starts
    loseSightTicks: 30, // chase gives up this long after the last sighting
    sweepTurnTicks: 36, // quarter turn interval while looking around
    catchDist: 8,
  },

  // Sight is a cone of cells in front of the guard plus a small near field.
  vision: {
    range: 7, // cells
    halfAngleDeg: 33,
    nearRange: 1.5,
    nearHalfAngleDeg: 100,
  },

  // One counter drives the whole room: full while someone sees the intruder,
  // then it burns down through two phases.
  alert: {
    units: 100, // per phase
    alertTicksPerUnit: 5, // 100 units = 8.3 s
    evasionTicksPerUnit: 6, // 100 units = 10 s
  },

  anim: {
    pxPerStep: 6, // walk frames advance by distance, so feet never slide
  },
};
