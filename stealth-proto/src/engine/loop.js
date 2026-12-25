// Fixed-step loop. update() runs at exactly TICK_HZ no matter the display's
// refresh rate, so every speed and timer in the game is counted in ticks.

export const TICK_HZ = 60;
const STEP_MS = 1000 / TICK_HZ;
const MAX_STEPS_PER_FRAME = 5;

export function createLoop({ update, render, raf = requestAnimationFrame, caf = cancelAnimationFrame }) {
  let acc = 0;
  let last = null;
  let handle = 0;
  let running = false;

  function frame(t) {
    if (!running) return;
    if (last === null) last = t;
    acc += t - last;
    last = t;
    let steps = 0;
    while (acc >= STEP_MS && steps < MAX_STEPS_PER_FRAME) {
      update();
      acc -= STEP_MS;
      steps++;
    }
    // After a stall (tab hidden, slow device) drop the backlog instead of
    // fast-forwarding the game.
    if (steps === MAX_STEPS_PER_FRAME) acc = 0;
    render();
    handle = raf(frame);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = null;
      acc = 0;
      handle = raf(frame);
    },
    stop() {
      running = false;
      caf(handle);
    },
    get running() {
      return running;
    },
  };
}
