// Gouache painting engine: seeded noise, brush strokes, and the shading compositor.
export const TAU = Math.PI * 2;
export const FACES = ['front', 'back', 'right', 'left', 'top', 'bottom'];
// Superellipse exponent shared by the icon mask and the cube (iOS-icon-like squircle).
export const SQ_N = 4.6;
// Key light (points toward the light), shared by the 2D icons and the 3D cube.
export const LIGHT = normalize3([-0.42, 0.75, 0.51]);

export function normalize3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const ss = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash3(x, y, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(s, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const sm = (t) => t * t * (3 - 2 * t);
export function vnoise3(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
  const a = hash3(xi, yi, zi, s), b = hash3(xi + 1, yi, zi, s);
  const c = hash3(xi, yi + 1, zi, s), d = hash3(xi + 1, yi + 1, zi, s);
  const e = hash3(xi, yi, zi + 1, s), f = hash3(xi + 1, yi, zi + 1, s);
  const g = hash3(xi, yi + 1, zi + 1, s), h = hash3(xi + 1, yi + 1, zi + 1, s);
  const ab = a + (b - a) * xf, cd = c + (d - c) * xf, ef = e + (f - e) * xf, gh = g + (h - g) * xf;
  const abcd = ab + (cd - ab) * yf, efgh = ef + (gh - ef) * yf;
  return abcd + (efgh - abcd) * zf;
}
export function fbm3(x, y, z, s, oct = 3) {
  let a = 0.5, f = 1, sum = 0, n = 0;
  for (let i = 0; i < oct; i++) {
    sum += a * vnoise3(x * f, y * f, z * f, s + i * 17);
    n += a;
    a *= 0.5;
    f *= 2.03;
  }
  return sum / n;
}

// Face (u,v) in [-1,1]^2 (u right, v up, seen from outside) -> point on the unit cube.
export function faceP(face, u, v) {
  switch (face) {
    case 'front': return [u, v, 1];
    case 'back': return [-u, v, -1];
    case 'right': return [1, v, -u];
    case 'left': return [-1, v, u];
    case 'top': return [u, 1, -v];
    default: return [u, -1, v];
  }
}

// One dab per grid cell, never leaving its cell. Returns coverage 0..1 (0 = miss).
export const SPK = { id: 0 };
export function speck2(a, b, cell, seed, dens, rMin, rMax, elong) {
  const ga = a / cell, gb = b / cell;
  const ia = Math.floor(ga), ib = Math.floor(gb);
  if (hash3(ia, ib, 7, seed) > dens) return 0;
  const ca = ia + 0.5 + (hash3(ia, ib, 11, seed) - 0.5) * 0.4;
  const cb = ib + 0.5 + (hash3(ia, ib, 13, seed) - 0.5) * 0.4;
  const r = rMin + (rMax - rMin) * hash3(ia, ib, 17, seed);
  let da = ga - ca, db = gb - cb;
  if (elong) {
    const th = hash3(ia, ib, 19, seed) * Math.PI;
    const c = Math.cos(th), s = Math.sin(th);
    const p = da * c + db * s, q = -da * s + db * c;
    da = p / elong;
    db = q;
  }
  const d2 = da * da + db * db;
  if (d2 >= r * r) return 0;
  SPK.id = hash3(ia, ib, 23, seed);
  return 1 - Math.sqrt(d2) / r;
}

// ---------- canvas drawing helpers ----------
export function smoothClosed(ctx, pts) {
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.closePath();
}
export function blob(ctx, cx, cy, rx, ry, rot, fill, rnd, wob = 0.1, n = 12) {
  const pts = [], c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, r = 1 + (rnd() - 0.5) * 2 * wob;
    const px = Math.cos(a) * rx * r, py = Math.sin(a) * ry * r;
    pts.push([cx + px * c - py * s, cy + px * s + py * c]);
  }
  smoothClosed(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
}
export function strokeLine(ctx, pts, w, col, cap = 'round') {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1];
    if (i === pts.length - 2) ctx.quadraticCurveTo(p[0], p[1], q[0], q[1]);
    else ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  if (pts.length === 2) ctx.lineTo(pts[1][0], pts[1][1]);
  ctx.lineWidth = w;
  ctx.strokeStyle = col;
  ctx.lineCap = cap;
  ctx.lineJoin = 'round';
  ctx.stroke();
}
// A loaded flat brush: parallel bristle lines with uneven pigment.
export function brush(ctx, x, y, ang, len, w, col, alpha, rnd, soft = 0) {
  const n = Math.max(4, Math.round(w / (soft ? 9 : 4.5)));
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  const bend = (rnd() - 0.5) * 0.25 * len;
  ctx.lineCap = 'round';
  ctx.lineWidth = (w / n) * 1.7;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n - 0.5, off = t * w;
    const edge = Math.min(1, (0.5 - Math.abs(t)) * 5);
    const a = alpha * (soft ? 0.85 + 0.15 * rnd() : 0.55 + 0.45 * rnd()) * (0.45 + 0.55 * edge);
    const l0 = (-len / 2) * (0.75 + 0.35 * rnd()), l1 = (len / 2) * (0.75 + 0.35 * rnd());
    const k = 1 + (rnd() - 0.5) * (soft ? 0.015 : 0.05);
    ctx.strokeStyle = `rgba(${clamp(col[0] * k, 0, 255) | 0},${clamp(col[1] * k, 0, 255) | 0},${clamp(col[2] * k, 0, 255) | 0},${a})`;
    const sx = x + nx * off + dx * l0, sy = y + ny * off + dy * l0;
    const ex = x + nx * off + dx * l1, ey = y + ny * off + dy * l1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(x + nx * (off + bend), y + ny * (off + bend), ex, ey);
    ctx.stroke();
  }
}

export function newCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Paint one full-bleed square cube face.
export function paintFace(def, face, S) {
  const fi = FACES.indexOf(face);
  const cv = newCanvas(S, S);
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const f = { face, fi, u: 0, v: 0 };
  for (let y = 0, i = 0; y < S; y++) {
    const v = 1 - ((y + 0.5) / S) * 2;
    for (let x = 0; x < S; x++, i += 4) {
      const u = ((x + 0.5) / S) * 2 - 1;
      f.u = u;
      f.v = v;
      const c = def.base(faceP(face, u, v), f);
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Brush patches, coloured from the base underneath, fading out toward the face border so
  // neighbouring faces meet on the seam-continuous base.
  const st = def.stroke;
  const sc = newCanvas(S, S), sctx = sc.getContext('2d');
  const rnd = mulberry32(def.seed * 31 + fi * 7 + 1);
  const w = st.w * S, len = st.len * S, step = w * 0.78;
  for (let yy = -step; yy < S + step; yy += step) {
    for (let xx = -step; xx < S + step; xx += step) {
      const x = xx + (rnd() - 0.5) * step * 1.3, y = yy + (rnd() - 0.5) * step * 1.3;
      const px = clamp(Math.round(x), 0, S - 1), py = clamp(Math.round(y), 0, S - 1);
      const j = (py * S + px) * 4;
      const k = 1 + (rnd() - 0.5) * 2 * st.jit, w2 = (rnd() - 0.5) * st.jit * 0.8;
      const col = [clamp(d[j] * (k + w2), 0, 255), clamp(d[j + 1] * k, 0, 255), clamp(d[j + 2] * (k - w2), 0, 255)];
      const u = (x / S) * 2 - 1, v = 1 - (y / S) * 2;
      const ang = st.dir(face, u, v) + (rnd() - 0.5) * (st.spread ?? 0.5);
      brush(sctx, x, y, ang, len * (0.6 + 0.8 * rnd()), w * (0.7 + 0.6 * rnd()), col, st.alpha, rnd, st.soft ? 1 : 0);
    }
  }
  sctx.globalCompositeOperation = 'destination-in';
  sctx.filter = `blur(${S * 0.022}px)`;
  sctx.fillRect(S * 0.055, S * 0.055, S * 0.89, S * 0.89);
  sctx.filter = 'none';
  ctx.drawImage(sc, 0, 0);

  // Per-pixel pass: crumbs / grains / flecks plus dry-brush streaks.
  const img2 = ctx.getImageData(0, 0, S, S), e = img2.data;
  const sa = st.streakAng ? st.streakAng(face) : 0, cs = Math.cos(sa), sn = Math.sin(sa);
  const c = [0, 0, 0];
  for (let y = 0, i = 0; y < S; y++) {
    const v = 1 - ((y + 0.5) / S) * 2;
    for (let x = 0; x < S; x++, i += 4) {
      const u = ((x + 0.5) / S) * 2 - 1;
      c[0] = e[i]; c[1] = e[i + 1]; c[2] = e[i + 2];
      if (def.speck) {
        f.u = u;
        f.v = v;
        def.speck(c, faceP(face, u, v), f);
      }
      const p = u * cs + v * sn, q = -u * sn + v * cs;
      const sf = st.soft ? 0.45 : 1;
      const n = vnoise3(p * 5, q * 85 * sf, fi * 9.1, def.seed) * 0.6 + vnoise3(p * 11, q * 190 * sf, fi * 3.7, def.seed + 3) * 0.4;
      const m = 1 + (n - 0.5) * (st.streak ?? 0.07);
      e[i] = clamp(c[0] * m, 0, 255); e[i + 1] = clamp(c[1] * m, 0, 255); e[i + 2] = clamp(c[2] * m, 0, 255);
    }
  }
  ctx.putImageData(img2, 0, 0);

  if (def.details) def.details(ctx, face, S, mulberry32(def.seed * 977 + fi * 13 + 5));
  return cv;
}

// Gouache shading compositor.
// alb: RGBA albedo. lit: RGBA with R = diffuse (half-lambert), G = specular. Both W x H.
// Lighting is quantised into flat value steps with brushy, noise-warped borders; shadows are
// hue-shifted rather than just darkened; highlights are opaque warm-white dabs; then paper tooth.
export function gouache(alb, lit, W, H, o) {
  const out = new ImageData(W, H);
  const od = out.data, ad = alb.data, ld = lit.data;
  const k = W / 1024, seed = o.seed || 1;
  const sT = o.shadowTint || [0.8, 0.73, 0.86], dT = o.deepTint || [0.6, 0.52, 0.7];
  const warp = (o.warp ?? 2.6) * k, gloss = o.gloss || 0, e = 0.022;
  const bn = o.bandNoise ?? 0.1;
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i += 4) {
      const wx = (vnoise3(x / (38 * k), y / (38 * k), 1.7, seed) - 0.5) * 2 * warp;
      const wy = (vnoise3(x / (38 * k), y / (38 * k), 9.3, seed + 5) - 0.5) * 2 * warp;
      const sx = clamp(Math.round(x + wx), 0, W - 1), sy = clamp(Math.round(y + wy), 0, H - 1);
      const j = (sy * W + sx) * 4;
      const a = ad[j + 3];
      if (!a) continue;
      let r = ad[j], g = ad[j + 1], b = ad[j + 2];
      if (a < 255) { const ia = 255 / a; r = Math.min(255, r * ia); g = Math.min(255, g * ia); b = Math.min(255, b * ia); }
      const nz = fbm3(x / (70 * k), y / (70 * k), 3.1, seed + 9, 3) - 0.5;
      const dl = ld[j] / 255 + nz * bn;
      const sh = 1 - ss(0.5 - e, 0.5 + e, dl), dp = 1 - ss(0.27 - e, 0.27 + e, dl), hi = ss(0.86 - e, 0.86 + e, dl);
      let mr = 1 + (sT[0] - 1) * sh, mg = 1 + (sT[1] - 1) * sh, mb = 1 + (sT[2] - 1) * sh;
      mr += (dT[0] - mr) * dp; mg += (dT[1] - mg) * dp; mb += (dT[2] - mb) * dp;
      r *= mr; g *= mg; b *= mb;
      const la = hi * (o.lightAmt ?? 0.16);
      r += (255 - r) * la; g += (250 - g) * la; b += (236 - b) * la;
      if (gloss > 0) {
        const sp = (ld[j + 1] / 255) * gloss + nz * 0.12;
        const h1 = ss(0.2, 0.26, sp) * 0.28 + ss(0.46, 0.52, sp) * 0.6;
        r += (255 - r) * h1; g += (250 - g) * h1; b += (238 - b) * h1;
      }
      const gr = 1 + (hash3(x, y, 5, seed) - 0.5) * 0.045 + (vnoise3(x / (2.6 * k), y / (2.6 * k), 0.5, seed + 2) - 0.5) * 0.06;
      od[i] = clamp(r * gr, 0, 255); od[i + 1] = clamp(g * gr, 0, 255); od[i + 2] = clamp(b * gr, 0, 255);
      od[i + 3] = a;
    }
  }
  return out;
}

// Flat face -> puffed squircle icon (the "drawn" view of one side).
export function makeIcon(tex, def, S) {
  const n = SQ_N;
  const src = tex.getContext('2d').getImageData(0, 0, S, S);
  const alb = new ImageData(S, S), lit = new ImageData(S, S);
  const ad = alb.data, ld = lit.data, sd = src.data;
  const L = LIGHT, Hv = normalize3([L[0], L[1], L[2] + 1]);
  for (let y = 0, i = 0; y < S; y++) {
    const v = 1 - ((y + 0.5) / S) * 2;
    for (let x = 0; x < S; x++, i += 4) {
      const u = ((x + 0.5) / S) * 2 - 1;
      const au = Math.abs(u), av = Math.abs(v);
      const q = Math.pow(au, n) + Math.pow(av, n);
      const edge = (1 - Math.pow(q, 1 / n)) * (S / 2);
      if (edge <= 0) continue;
      ad[i] = sd[i]; ad[i + 1] = sd[i + 1]; ad[i + 2] = sd[i + 2];
      ad[i + 3] = clamp(edge, 0, 1) * 255;
      let gu = Math.sign(u) * Math.pow(au, n - 1), gv = Math.sign(v) * Math.pow(av, n - 1);
      const gl = Math.hypot(gu, gv) || 1;
      const th = Math.pow(q, 0.62) * (Math.PI / 2) * 0.97;
      const st = Math.sin(th), N = [(gu / gl) * st, (gv / gl) * st, Math.cos(th)];
      const diff = (N[0] * L[0] + N[1] * L[1] + N[2] * L[2]) * 0.5 + 0.5;
      const spec = Math.pow(Math.max(0, N[0] * Hv[0] + N[1] * Hv[1] + N[2] * Hv[2]), 38);
      ld[i] = diff * 255; ld[i + 1] = spec * 255; ld[i + 3] = 255;
    }
  }
  const out = gouache(alb, lit, S, S, { seed: def.seed * 3 + 1, gloss: def.gloss, shadowTint: def.shadowTint, deepTint: def.deepTint });
  const cv = newCanvas(S, S);
  cv.getContext('2d').putImageData(out, 0, 0);
  return cv;
}
