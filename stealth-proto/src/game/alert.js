// The room's single alert counter.
//
//   seen            counter pinned at the top
//   ALERT phase     counter burns down through the upper half
//   EVASION phase   counter burns down through the lower half, more slowly
//   0               calm again
//
// Guards read the phase to decide what to do; none of them keeps a private
// alert state.

export const PHASE = { CALM: 'calm', ALERT: 'alert', EVASION: 'evasion' };

export class AlertCounter {
  constructor(cfg) {
    this.cfg = cfg;
    this.value = 0;
    this.sub = 0;
    this.held = false; // someone saw the intruder on the last tick
    this.seenNow = false;
    this.lastSeen = null; // { x, y } of the latest sighting
    this.stamp = 0; // goes up with every sighting, so guards can tell fresh from stale
  }

  get max() {
    return this.cfg.units * 2;
  }

  get phase() {
    if (this.value === 0) return PHASE.CALM;
    return this.value > this.cfg.units ? PHASE.ALERT : PHASE.EVASION;
  }

  // What the HUD shows: units left in the current phase.
  get display() {
    if (this.value === 0) return 0;
    return this.value > this.cfg.units ? this.value - this.cfg.units : this.value;
  }

  // Called by a guard on every tick it sees the intruder.
  sight(x, y) {
    this.value = this.max;
    this.sub = 0;
    this.lastSeen = { x, y };
    this.stamp++;
    this.seenNow = true;
  }

  // Once per tick, after the guards have run.
  tick() {
    this.held = this.seenNow;
    this.seenNow = false;
    if (this.held || this.value === 0) return;
    const per = this.value > this.cfg.units ? this.cfg.alertTicksPerUnit : this.cfg.evasionTicksPerUnit;
    if (++this.sub >= per) {
      this.sub = 0;
      this.value--;
      if (this.value === 0) this.lastSeen = null;
    }
  }
}
