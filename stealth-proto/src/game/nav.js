// Shortest path over tiles, eight-way. A diagonal step is allowed only when
// both tiles beside it are open, so nobody cuts through a corner.
// Returns the tiles to visit after `from`; [to] when already there; null when
// there is no way.

const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];

export function findPath(walkable, w, h, from, to) {
  if (!walkable(to[0], to[1])) return null;
  if (from[0] === to[0] && from[1] === to[1]) return [to];
  const prev = new Int32Array(w * h).fill(-1);
  const start = from[1] * w + from[0];
  const goal = to[1] * w + to[0];
  const queue = [start];
  prev[start] = start;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === goal) break;
    const cx = cur % w;
    const cy = (cur - cx) / w;
    for (const [dx, dy] of STEPS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || !walkable(nx, ny)) continue;
      if (dx && dy && (!walkable(cx + dx, cy) || !walkable(cx, cy + dy))) continue;
      const n = ny * w + nx;
      if (prev[n] !== -1) continue;
      prev[n] = cur;
      queue.push(n);
    }
  }
  if (prev[goal] === -1) return null;
  const path = [];
  for (let n = goal; n !== start; n = prev[n]) path.push([n % w, Math.floor(n / w)]);
  return path.reverse();
}
