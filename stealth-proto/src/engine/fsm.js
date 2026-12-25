// Table-driven state machine.
//
// A state names one primitive. Every tick the primitive runs and returns a
// result code; the state's `on` table maps codes to the next state. A code
// with no entry keeps the current state. Behaviour is therefore data: to
// change what an actor does, edit its table, not its code.
//
//   const table = {
//     patrol: { run: 'patrol', on: { seen: 'react' } },
//     react:  { enter: 'faceTarget', run: 'wait', arg: 20, on: { done: 'chase' } },
//   };

export const RUN = 'run'; // "still working, call me again next tick"

export class Fsm {
  constructor(table, prims, start) {
    validateFsm(table, prims);
    if (!table[start]) throw new Error(`fsm: unknown start state "${start}"`);
    this.table = table;
    this.prims = prims;
    this.state = start;
    this.ticks = 0; // ticks spent in the current state
    this.entered = false;
  }

  get arg() {
    return this.table[this.state].arg;
  }

  tick(actor, world) {
    const st = this.table[this.state];
    if (!this.entered) {
      this.entered = true;
      if (st.enter) this.prims[st.enter](actor, world, this);
    }
    const code = this.prims[st.run](actor, world, this);
    this.ticks++;
    const next = st.on ? st.on[code] : undefined;
    if (next) this.go(next);
    return code;
  }

  go(name) {
    if (!this.table[name]) throw new Error(`fsm: unknown state "${name}"`);
    this.state = name;
    this.ticks = 0;
    this.entered = false;
  }
}

export function validateFsm(table, prims) {
  for (const [name, st] of Object.entries(table)) {
    if (!prims[st.run]) throw new Error(`fsm: state "${name}" runs unknown primitive "${st.run}"`);
    if (st.enter && !prims[st.enter]) throw new Error(`fsm: state "${name}" enters unknown primitive "${st.enter}"`);
    for (const [code, next] of Object.entries(st.on ?? {})) {
      if (!table[next]) throw new Error(`fsm: state "${name}" maps "${code}" to unknown state "${next}"`);
    }
  }
}
