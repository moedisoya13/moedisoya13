// Movement input from two sources: a floating touch stick and the keyboard.
// Both reduce to the same thing: one of eight directions, or none.

const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export const STICK_DEADZONE = 10; // CSS px before a drag counts as a direction
export const STICK_RADIUS = 44; // how far the knob travels

// Snap a drag vector to the nearest of eight directions.
export function quantize8(dx, dy, deadzone = STICK_DEADZONE) {
  if (Math.hypot(dx, dy) < deadzone) return { x: 0, y: 0 };
  const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  const a = octant * (Math.PI / 4);
  return { x: Math.round(Math.cos(a)), y: Math.round(Math.sin(a)) };
}

export class Input {
  constructor() {
    this.held = new Set();
    // Stick state is public so the page can draw it.
    this.stick = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  }

  attach(surface, win = window) {
    win.addEventListener('keydown', (e) => {
      if (KEYS[e.code]) {
        this.held.add(e.code);
        e.preventDefault();
      }
    });
    win.addEventListener('keyup', (e) => this.held.delete(e.code));
    win.addEventListener('blur', () => this.release());

    surface.addEventListener('pointerdown', (e) => {
      if (this.stick.active || e.target.closest('button, a, label, input')) return;
      this.stick = { active: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
      surface.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });
    surface.addEventListener('pointermove', (e) => {
      if (!this.stick.active || e.pointerId !== this.stick.id) return;
      this.stick.x = e.clientX;
      this.stick.y = e.clientY;
    });
    const end = (e) => {
      if (e.pointerId === this.stick.id) this.stick.active = false;
    };
    surface.addEventListener('pointerup', end);
    surface.addEventListener('pointercancel', end);
  }

  release() {
    this.held.clear();
    this.stick.active = false;
  }

  // Current direction as { x, y } with each component in -1, 0, 1.
  axis() {
    if (this.stick.active) {
      return quantize8(this.stick.x - this.stick.ox, this.stick.y - this.stick.oy);
    }
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      x += KEYS[code][0];
      y += KEYS[code][1];
    }
    return { x: Math.sign(x), y: Math.sign(y) };
  }
}
