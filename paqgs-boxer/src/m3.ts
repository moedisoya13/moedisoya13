// 3x3 rotations as nine numbers by rows and vectors as [x, y, z] (the layout pixel-boxer's rig/m3.mjs uses): what
// src/retarget.ts and src/motion.ts share. Angles are radians. No dependencies.
export type V3 = [number, number, number];
export type M3 = number[];

export const I3 = (): M3 => [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const mul = (A: M3, C: M3): M3 => [
  A[0] * C[0] + A[1] * C[3] + A[2] * C[6], A[0] * C[1] + A[1] * C[4] + A[2] * C[7], A[0] * C[2] + A[1] * C[5] + A[2] * C[8],
  A[3] * C[0] + A[4] * C[3] + A[5] * C[6], A[3] * C[1] + A[4] * C[4] + A[5] * C[7], A[3] * C[2] + A[4] * C[5] + A[5] * C[8],
  A[6] * C[0] + A[7] * C[3] + A[8] * C[6], A[6] * C[1] + A[7] * C[4] + A[8] * C[7], A[6] * C[2] + A[7] * C[5] + A[8] * C[8],
];
export const app = (R: M3, v: number[]): V3 => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
export const tr = (A: M3): M3 => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]];
export const rx = (a: number): M3 => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
export const ry = (a: number): M3 => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
export const rz = (a: number): M3 => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
export const add = (a: number[], b: number[]): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: number[], b: number[]): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a: number[], s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: number[], b: number[]): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: number[]) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: number[]): V3 => scl(a, 1 / (len(a) || 1));
export const col = (R: M3, i: number): V3 => [R[i], R[3 + i], R[6 + i]];
export const fromCols = (x: number[], y: number[], z: number[]): M3 => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
/** the least turn that takes the direction a to the direction b (both of length 1) */
export const arc = (a: number[], b: number[]): M3 => {
  const v = cross(a, b), c = dot(a, b);
  if (c < -0.999999) return I3();
  const f = 1 / (1 + c);
  return [1 - f * (v[1] * v[1] + v[2] * v[2]), f * v[0] * v[1] - v[2], f * v[0] * v[2] + v[1],
    f * v[0] * v[1] + v[2], 1 - f * (v[0] * v[0] + v[2] * v[2]), f * v[1] * v[2] - v[0],
    f * v[0] * v[2] - v[1], f * v[1] * v[2] + v[0], 1 - f * (v[0] * v[0] + v[1] * v[1])];
};


/** a rotation as a quaternion [x, y, z, w] */
export function quat(m: M3): [number, number, number, number] {
  const t = m[0] + m[4] + m[8];
  let q: [number, number, number, number];
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); q = [(m[7] - m[5]) * s, (m[2] - m[6]) * s, (m[3] - m[1]) * s, 0.25 / s]; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); q = [0.25 * s, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
  else if (m[4] > m[8]) { const s = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); q = [(m[1] + m[3]) / s, 0.25 * s, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
  else { const s = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, 0.25 * s, (m[3] - m[1]) / s]; }
  return q;
}

