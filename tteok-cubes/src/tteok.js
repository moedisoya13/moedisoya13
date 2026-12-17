// The eight tteok, each described as a paintable soft cube.
//   base(P, f)  seam-continuous colour at cube point P (f = {face, fi, u, v})
//   speck(c, P, f)  per-pixel crumbs / grains, mutates c
//   details(ctx, face, S, rnd)  garnish and marks painted on top
import { hex, mix, css, ss, fbm3, vnoise3, hash3, speck2, SPK, blob, strokeLine, smoothClosed, TAU, clamp } from './engine.js';

const X = (u, S) => ((u + 1) / 2) * S;
const Y = (v, S) => ((1 - v) / 2) * S;
const set = (c, t, k) => { c[0] += (t[0] - c[0]) * k; c[1] += (t[1] - c[1]) * k; c[2] += (t[2] - c[2]) * k; };
const mul = (c, m) => { c[0] *= m; c[1] *= m; c[2] *= m; };
const mottle = (P, seed, f = 1.4) => fbm3(P[0] * f + 7.3, P[1] * f + 1.1, P[2] * f + 4.7, seed, 3);

// Steamed rice-flour crumb: darker pores and lighter crumbs.
function crumb(c, f, seed, amt = 1) {
  let k = speck2(f.u, f.v, 0.03, seed + f.fi * 101, 0.5, 0.1, 0.24);
  if (k) mul(c, 1 - 0.11 * amt * Math.min(1, k * 3));
  k = speck2(f.u + 0.37, f.v + 0.11, 0.022, seed + 50 + f.fi * 101, 0.4, 0.1, 0.22);
  if (k) set(c, [255, 253, 246], 0.5 * amt * Math.min(1, k * 3));
  k = speck2(f.u + 0.71, f.v + 0.53, 0.058, seed + 90 + f.fi * 101, 0.3, 0.1, 0.2);
  if (k) mul(c, 1 - 0.16 * amt * Math.min(1, k * 3));
}

// ---------- garnish painters ----------
function jujubeFlower(ctx, x, y, r, rnd) {
  blob(ctx, x + r * 0.1, y + r * 0.14, r * 1.05, r * 1.05, 0, 'rgba(70,40,70,0.22)', rnd, 0.06);
  blob(ctx, x, y, r, r, rnd() * TAU, css(hex('#8a2a22')), rnd, 0.07, 14);
  blob(ctx, x, y, r * 0.8, r * 0.8, rnd() * TAU, css(hex('#a8392c')), rnd, 0.07, 12);
  const pts = [], a0 = rnd() * TAU;
  for (let i = 0; i <= 26; i++) {
    const t = i / 26, a = a0 + t * TAU * 2.1, rr = r * (0.1 + 0.62 * t);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  strokeLine(ctx, pts, r * 0.17, css(hex('#e7bd7c')));
  blob(ctx, x - r * 0.42, y - r * 0.5, r * 0.2, r * 0.09, -0.7, 'rgba(255,225,200,0.7)', rnd, 0.1, 8);
}
function seedLeaf(ctx, x, y, len, ang, rnd, pal = ['#6f8a45', '#8fa95c', '#c3d596']) {
  const c = Math.cos(ang), s = Math.sin(ang), w = len * 0.26;
  const P = (a, b) => [x + a * c - b * s, y + a * s + b * c];
  const shape = (ox, oy, wk) => {
    ctx.beginPath();
    let p = P(0, 0); ctx.moveTo(p[0] + ox, p[1] + oy);
    let q = P(len * 0.45, -w * wk), e = P(len, 0); ctx.quadraticCurveTo(q[0] + ox, q[1] + oy, e[0] + ox, e[1] + oy);
    q = P(len * 0.45, w * wk); ctx.quadraticCurveTo(q[0] + ox, q[1] + oy, p[0] + ox, p[1] + oy);
    ctx.closePath();
  };
  shape(len * 0.04, len * 0.07, 1.05); ctx.fillStyle = 'rgba(70,40,70,0.2)'; ctx.fill();
  shape(0, 0, 1); ctx.fillStyle = css(hex(pal[0])); ctx.fill();
  shape(-len * 0.01, -len * 0.015, 0.72); ctx.fillStyle = css(hex(pal[1])); ctx.fill();
  strokeLine(ctx, [P(len * 0.15, -w * 0.12), P(len * 0.5, -w * 0.2), P(len * 0.8, -w * 0.05)], len * 0.045, css(hex(pal[2]), 0.9));
}
function pineNut(ctx, x, y, len, ang, rnd) {
  seedLeaf(ctx, x, y, len, ang, rnd, ['#d9c594', '#efe2bd', '#fff8e2']);
}
function sesame(ctx, x, y, len, ang, rnd, pal = ['#c9a45f', '#f3e3b8', '#fffaf0']) {
  const c = Math.cos(ang), s = Math.sin(ang);
  blob(ctx, x + len * 0.12, y + len * 0.16, len * 0.52, len * 0.3, ang, 'rgba(90,40,60,0.25)', rnd, 0.05, 8);
  blob(ctx, x, y, len * 0.5, len * 0.3, ang, css(hex(pal[0])), rnd, 0.08, 8);
  blob(ctx, x - c * len * 0.04 - len * 0.03, y - s * len * 0.04 - len * 0.04, len * 0.4, len * 0.21, ang, css(hex(pal[1])), rnd, 0.08, 8);
  blob(ctx, x - len * 0.1, y - len * 0.1, len * 0.12, len * 0.06, ang, css(hex(pal[2]), 0.9), rnd, 0.05, 6);
}
function needlePair(ctx, S, x, y, ang, len, rnd) {
  const draw = (ox, oy, w, col) => {
    for (const da of [-0.075, 0.075]) {
      const a = ang + da, nx = -Math.sin(a), ny = Math.cos(a), bow = len * 0.035 * Math.sign(da);
      strokeLine(ctx, [[x + ox, y + oy], [x + ox + Math.cos(a) * len * 0.5 + nx * bow, y + oy + Math.sin(a) * len * 0.5 + ny * bow],
        [x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len]], w, col);
    }
  };
  draw(S * 0.008, S * 0.013, S * 0.015, 'rgba(60,90,70,0.3)');
  draw(0, 0, S * 0.0125, css(hex('#3d6136')));
  draw(-S * 0.0025, -S * 0.003, S * 0.0042, css(hex('#8db27a'), 0.95));
  blob(ctx, x - Math.cos(ang) * S * 0.01, y - Math.sin(ang) * S * 0.01, S * 0.024, S * 0.013, ang, css(hex('#7a5132')), rnd, 0.1, 8);
}
function chestnut(ctx, x, y, r, rnd) {
  const rot = rnd() * TAU;
  blob(ctx, x + r * 0.1, y + r * 0.16, r, r * 0.82, rot, 'rgba(30,10,10,0.35)', rnd, 0.3, 6);
  blob(ctx, x, y, r, r * 0.8, rot, css(hex('#c39a4c')), rnd, 0.32, 6);
  blob(ctx, x - r * 0.1, y - r * 0.12, r * 0.78, r * 0.56, rot + 0.4, css(hex('#e8cd80')), rnd, 0.32, 5);
  blob(ctx, x - r * 0.28, y - r * 0.26, r * 0.34, r * 0.2, rot, css(hex('#f8e8b0')), rnd, 0.3, 5);
  strokeLine(ctx, [[x + r * 0.1, y - r * 0.3], [x + r * 0.2, y + r * 0.1], [x + r * 0.05, y + r * 0.45]], r * 0.07, css(hex('#a87f3a'), 0.7));
}
function jujubeStrip(ctx, x, y, len, ang, rnd) {
  const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c, bow = len * (0.12 + rnd() * 0.14);
  const pts = (o) => [[x - c * len / 2 + nx * o, y - s * len / 2 + ny * o], [x + nx * (bow + o), y + ny * (bow + o)], [x + c * len / 2 + nx * o, y + s * len / 2 + ny * o]];
  strokeLine(ctx, pts(len * 0.07).map((p) => [p[0] + len * 0.03, p[1] + len * 0.05]), len * 0.25, 'rgba(25,8,8,0.35)');
  strokeLine(ctx, pts(len * 0.06), len * 0.24, css(hex('#d7a968')));
  strokeLine(ctx, pts(0), len * 0.22, css(hex('#8a261f')));
  strokeLine(ctx, pts(-len * 0.035), len * 0.07, css(hex('#c2523f')));
}
// Pressed (debossed) line of a tteoksal stamp: dark groove with a lit lower lip.
function groove(ctx, S, path, w = 0.012) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.save(); ctx.translate(S * 0.004, S * 0.005);
  ctx.lineWidth = S * w * 0.9; ctx.strokeStyle = css(hex('#8cab6f'), 0.9); path(); ctx.stroke(); ctx.restore();
  ctx.lineWidth = S * w; ctx.strokeStyle = css(hex('#3f5a35')); path(); ctx.stroke();
  ctx.save(); ctx.translate(-S * 0.002, -S * 0.0025);
  ctx.lineWidth = S * w * 0.35; ctx.strokeStyle = css(hex('#2f4729'), 0.8); path(); ctx.stroke(); ctx.restore();
}
const circle = (ctx, x, y, r) => () => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); };

// ---------- shared layer helpers ----------
const ringAngle = (P) => Math.atan2(P[2], P[0]);

const WHITE = hex('#f3ecdf'), WHITE_D = hex('#e6dccb'), WHITE_L = hex('#fbf7ee');
const flowDir = (face, u, v) => (face === 'top' || face === 'bottom' ? 0.5 + 0.4 * u : -0.25 + 0.35 * v + 0.2 * u);

// 1. 송편 — pale jade half-moon skin, pinched seam over the top, finger marks, pine needles.
const SP = { a: hex('#cfe0bb'), b: hex('#bbd2a6'), flank: hex('#a3bf8e'), pinch: hex('#8fae7c'), crest: hex('#e9f3da') };
const songpyeon = {
  id: 'songpyeon', ko: '송편', en: 'Songpyeon', seed: 11, gloss: 0.6,
  shadowTint: [0.8, 0.82, 0.86], deepTint: [0.58, 0.64, 0.7],
  note: '솔잎에 쪄낸 반달 떡. 옥색 피, 윗면을 넘어가는 꼬집은 이음매, 손자국, 솔잎.',
  stroke: { w: 0.07, len: 0.24, jit: 0.03, alpha: 0.6, dir: flowDir, streak: 0.03, soft: true },
  base(P) { return mix(SP.a, SP.b, ss(0.32, 0.68, mottle(P, 11))); },
  // The pinched seam: over the top face and down the middle of both sides (painted after the brush pass).
  speck(c, P, f) {
    const s = f.face === 'top' ? 1 : f.face === 'left' || f.face === 'right' ? ss(-0.7, 0.1, P[1]) : 0;
    if (s <= 0) return;
    const z = P[2];
    const t = f.face === 'top' ? P[0] : f.face === 'left' ? -2 + P[1] : 2 - P[1];
    const sp = 0.36, k = Math.round(t / sp), side = k & 1 ? 1 : -1;
    const zc = z + 0.045 * Math.cos((t / sp) * Math.PI), az = Math.abs(zc);
    set(c, SP.flank, (1 - ss(0.12, 0.36, az)) * 0.75 * s);
    const dx = (t - k * sp) / 0.13, dz = (z - side * 0.165) / 0.08;
    set(c, SP.pinch, (1 - ss(0.55, 1.0, dx * dx + dz * dz)) * 0.95 * s);
    set(c, SP.pinch, (1 - ss(0.0, 0.03, Math.abs(zc + 0.085))) * 0.8 * s);
    set(c, SP.crest, (1 - ss(0.05, 0.075, az)) * s);
    set(c, [255, 255, 247], (1 - ss(0.008, 0.026, Math.abs(zc - 0.022))) * 0.85 * s);
  },
  details(ctx, face, S, rnd) {
    const N = (u, v, a, l) => needlePair(ctx, S, X(u, S), Y(v, S), a, l * S, rnd);
    if (face === 'front' || face === 'back') {
      // finger pleats pressed in just under the seam
      for (let i = 0; i < 5; i++) {
        const u = -0.72 + i * 0.36 + (rnd() - 0.5) * 0.04, x = X(u, S);
        blob(ctx, x, Y(0.7, S), S * 0.062, S * 0.125, (rnd() - 0.5) * 0.2, css(SP.flank, 0.85), rnd, 0.1);
        blob(ctx, x - S * 0.006, Y(0.74, S), S * 0.03, S * 0.08, (rnd() - 0.5) * 0.2, css(SP.pinch, 0.45), rnd, 0.1);
        strokeLine(ctx, [[x + S * 0.07, Y(0.9, S)], [x + S * 0.078, Y(0.74, S)], [x + S * 0.072, Y(0.58, S)]], S * 0.014, css(SP.crest, 0.8));
      }
    }
    if (face === 'front') { N(-0.62, -0.52, -0.3, 0.36); N(0.5, -0.2, -2.6, 0.33); }
    if (face === 'back') { N(0.5, -0.52, -2.75, 0.36); N(-0.55, -0.2, -0.5, 0.3); }
    if (face === 'top') { N(-0.6, -0.76, -0.12, 0.34); N(0.62, 0.7, 3.0, 0.3); }
    if (face === 'right') N(-0.5, -0.66, -0.3, 0.34);
    if (face === 'left') N(0.5, -0.66, -2.84, 0.34);
    if (face === 'bottom') N(-0.3, 0.1, 0.5, 0.36);
  },
};

// 2. 인절미 — pounded rice cake rolled in roasted soybean powder.
const IJ = { a: hex('#dcbd7e'), b: hex('#cfa867'), l: hex('#ecd7a2'), d: hex('#b08544'), rice: hex('#f4ecd9') };
const injeolmi = {
  id: 'injeolmi', ko: '인절미', en: 'Injeolmi', seed: 23, gloss: 0,
  shadowTint: [0.84, 0.74, 0.74], deepTint: [0.66, 0.52, 0.56],
  note: '볶은 콩고물을 듬뿍 묻힌 찰떡. 고물이 덜 묻은 곳으로 흰 떡살이 비침.',
  stroke: { w: 0.06, len: 0.16, jit: 0.05, alpha: 0.55, dir: (f, u, v) => 0.6 + u * 0.5 - v * 0.4, spread: 1.4, streak: 0.06 },
  base(P) {
    let c = mix(IJ.a, IJ.b, ss(0.3, 0.7, mottle(P, 23, 1.7)));
    const p = fbm3(P[0] * 2.3 + 11, P[1] * 2.3 + 3, P[2] * 2.3 + 8, 77, 3);
    c = mix(c, IJ.l, ss(0.55, 0.62, p) * 0.35);
    return mix(c, IJ.rice, ss(0.665, 0.7, p) * 0.92);
  },
  speck(c, P, f) {
    let k = speck2(f.u, f.v, 0.013, 300 + f.fi, 0.6, 0.12, 0.26);
    if (k) set(c, SPK.id > 0.45 ? IJ.l : IJ.d, 0.55 * Math.min(1, k * 3));
    k = speck2(f.u + 0.3, f.v + 0.7, 0.021, 340 + f.fi, 0.35, 0.12, 0.25);
    if (k) set(c, IJ.d, 0.5 * Math.min(1, k * 3));
    k = speck2(f.u + 0.6, f.v + 0.2, 0.075, 380 + f.fi, 0.3, 0.12, 0.24);
    if (k) set(c, [240, 224, 178], 0.55 * Math.min(1, k * 2.5));
  },
  details(ctx, face, S, rnd) {
    // soft folds where the dough was pulled and cut
    for (let i = 0; i < 2; i++) {
      const x = S * (0.25 + rnd() * 0.5), y = S * (0.25 + rnd() * 0.5), a = rnd() * TAU, l = S * (0.16 + rnd() * 0.12);
      const pts = [[x - Math.cos(a) * l, y - Math.sin(a) * l], [x + Math.sin(a) * l * 0.35, y - Math.cos(a) * l * 0.35], [x + Math.cos(a) * l, y + Math.sin(a) * l]];
      strokeLine(ctx, pts, S * 0.034, css(hex('#bf9552'), 0.2));
      strokeLine(ctx, pts.map((p) => [p[0] - S * 0.012, p[1] - S * 0.016]), S * 0.02, css(hex('#f1deab'), 0.26));
    }
    // little heaps of loose powder
    for (let i = 0; i < 5; i++) blob(ctx, S * (0.14 + rnd() * 0.72), S * (0.14 + rnd() * 0.72), S * (0.02 + rnd() * 0.02), S * (0.014 + rnd() * 0.012), rnd() * TAU, css(hex('#f0dfb0'), 0.7), rnd, 0.25, 8);
  },
};

// 3. 백설기 — snow-white steamed cake with jujube-flower garnish.
const baekseolgi = {
  id: 'baekseolgi', ko: '백설기', en: 'Baekseolgi', seed: 37, gloss: 0,
  shadowTint: [0.89, 0.87, 0.94], deepTint: [0.79, 0.77, 0.87],
  note: '눈처럼 흰 설기. 포슬포슬한 단면에 대추꽃과 호박씨 고명.',
  stroke: { w: 0.055, len: 0.2, jit: 0.022, alpha: 0.6, dir: (f) => (f === 'top' || f === 'bottom' ? 0.6 : 0.05), streak: 0.035 },
  base(P) { const m = mottle(P, 37); return mix(mix(WHITE_D, WHITE, ss(0.25, 0.5, m)), WHITE_L, ss(0.5, 0.75, m)); },
  speck(c, P, f) { crumb(c, f, 400, 0.85); },
  details(ctx, face, S, rnd) {
    const garnish = (u, v, r, rot) => {
      const x = X(u, S), y = Y(v, S);
      seedLeaf(ctx, x, y, r * 2.3, rot + 2.5, rnd);
      seedLeaf(ctx, x, y, r * 2.3, rot + 0.64, rnd);
      seedLeaf(ctx, x, y, r * 2.0, rot - 1.2, rnd);
      jujubeFlower(ctx, x, y, r, rnd);
    };
    if (face === 'front') garnish(0, 0.05, S * 0.115, 0.3);
    if (face === 'top') {
      garnish(0, 0, S * 0.1, 0);
      for (let i = 0; i < 4; i++) {
        const a = i * (TAU / 4) + TAU / 8;
        pineNut(ctx, X(Math.cos(a) * 0.6, S), Y(Math.sin(a) * 0.6, S), S * 0.075, -a + 0.3, rnd);
        pineNut(ctx, X(Math.cos(a) * 0.6, S), Y(Math.sin(a) * 0.6, S), S * 0.075, -a - 0.5, rnd);
      }
    }
  },
};

// 4. 무지개떡 — rainbow layers: white, mugwort green, gardenia yellow, pink on top.
const MJ = [hex('#f3ecdf'), hex('#a8c482'), hex('#f1d470'), hex('#eea3b2')];
const MJ_B = [-0.5, 0.0, 0.5];
function mujiLayer(P) {
  const th = ringAngle(P);
  let c = MJ[0], idx = 0;
  for (let k = 0; k < 3; k++) {
    const b = MJ_B[k] + 0.03 * Math.sin(3 * th + k * 2.1) + (fbm3(P[0] * 3 + k, P[2] * 3, k * 5.1, 55, 2) - 0.5) * 0.09;
    const t = ss(b - 0.012, b + 0.012, P[1]);
    c = mix(c, MJ[k + 1], t);
    if (t > 0.5) idx = k + 1;
  }
  return [c, idx];
}
const mujigae = {
  id: 'mujigae', ko: '무지개떡', en: 'Mujigae-tteok', seed: 41, gloss: 0,
  shadowTint: [0.87, 0.83, 0.9], deepTint: [0.74, 0.69, 0.8],
  note: '색색의 쌀가루를 켜켜이 안쳐 찐 설기. 아래부터 흰색·쑥색·치자색·분홍.',
  stroke: { w: 0.04, len: 0.22, jit: 0.04, alpha: 0.5, dir: (f, u, v) => (f === 'top' || f === 'bottom' ? 0.5 : 0.03 * Math.sin(u * 5)), spread: 0.25, streak: 0.05 },
  base(P) { const [c] = mujiLayer(P); return mix(c, [c[0] * 0.93, c[1] * 0.93, c[2] * 0.93], ss(0.4, 0.75, mottle(P, 41, 2))); },
  speck(c, P, f) { crumb(c, f, 500, 1); },
  details(ctx, face, S, rnd) {
    if (face !== 'top') return;
    // knife scores on the top of the steamed slab
    for (const t of [-0.34, 0.34]) {
      for (const horiz of [true, false]) {
        const a = [horiz ? X(-0.86, S) : X(t, S), horiz ? Y(t, S) : Y(-0.86, S)], b = [horiz ? X(0.86, S) : X(t, S), horiz ? Y(t, S) : Y(0.86, S)];
        const m = [(a[0] + b[0]) / 2 + (rnd() - 0.5) * S * 0.02, (a[1] + b[1]) / 2 + (rnd() - 0.5) * S * 0.02];
        strokeLine(ctx, [a, m, b], S * 0.008, css(hex('#d77f92'), 0.75));
        strokeLine(ctx, [a, m, b].map((p) => [p[0] + S * 0.004, p[1] + S * 0.005]), S * 0.004, css(hex('#f9cdd4'), 0.9));
      }
    }
  },
};

// 5. 팥시루떡 — white rice layers between crumbled red-bean layers.
const SR = { bean: hex('#7b3a33'), beanD: hex('#622b28'), beanL: hex('#96503f'), skin: hex('#43191c'), flesh: hex('#cba18a') };
const SR_B = [-0.76, -0.13, 0.13, 0.76]; // bean | rice | bean | rice | bean
function siruBean(P) {
  const th = ringAngle(P);
  let bean = 1;
  for (let k = 0; k < 4; k++) {
    const b = SR_B[k] + 0.025 * Math.sin(4 * th + k * 1.7) + (fbm3(P[0] * 4 + k * 3, P[2] * 4, P[1] * 4, 66, 3) - 0.5) * 0.14;
    const t = ss(b - 0.01, b + 0.01, P[1]);
    bean = k % 2 === 0 ? bean * (1 - t) + 0 * t : bean + (1 - bean) * t;
  }
  return bean;
}
const siru = {
  id: 'siru', ko: '팥시루떡', en: 'Pat-sirutteok', seed: 53, gloss: 0,
  shadowTint: [0.86, 0.82, 0.9], deepTint: [0.7, 0.64, 0.76],
  note: '붉은팥 고물과 멥쌀가루를 시루에 켜켜이 쪄낸 떡. 위아래와 가운데가 팥고물.',
  stroke: { w: 0.04, len: 0.18, jit: 0.05, alpha: 0.5, dir: (f, u) => (f === 'top' || f === 'bottom' ? 0.7 : 0.04 * Math.sin(u * 6)), spread: 0.35, streak: 0.06 },
  base(P) {
    const bean = siruBean(P), m = mottle(P, 53, 2.2);
    const bc = mix(mix(SR.beanD, SR.bean, ss(0.25, 0.5, m)), SR.beanL, ss(0.55, 0.8, m));
    const wc = mix(WHITE_D, WHITE_L, ss(0.3, 0.7, m));
    return mix(wc, bc, bean);
  },
  speck(c, P, f) {
    const bean = siruBean(P);
    if (bean > 0.5) {
      let k = speck2(f.u + 0.77, f.v + 0.61, 0.02, 680 + f.fi, 0.55, 0.12, 0.25);
      if (k) set(c, SPK.id > 0.5 ? [170, 112, 92] : SR.skin, 0.65 * Math.min(1, k * 3));
      k = speck2(f.u + 0.41, f.v + 0.17, 0.043, 640 + f.fi, 0.62, 0.14, 0.27, 1.2);
      if (k) set(c, SPK.id > 0.62 ? SR.flesh : SPK.id > 0.3 ? SR.skin : SR.beanL, 0.9 * Math.min(1, k * 4));
      k = speck2(f.u, f.v, 0.092, 600 + f.fi, 0.6, 0.15, 0.25, 1.35);
      if (k) { // whole or split beans
        const id = SPK.id, e = Math.min(1, k * 5);
        if (id > 0.58) { set(c, SR.flesh, e); if (k < 0.28) set(c, [150, 96, 80], 0.6); if (k > 0.7) set(c, [226, 190, 168], 0.7); }
        else { set(c, id > 0.25 ? SR.skin : [104, 44, 42], e); if (k > 0.62) set(c, [150, 78, 70], 0.75); }
      }
    } else {
      crumb(c, f, 700, 0.9);
      const k = speck2(f.u + 0.23, f.v + 0.47, 0.045, 720 + f.fi, 0.13, 0.1, 0.22);
      if (k) set(c, SPK.id > 0.5 ? SR.bean : SR.beanL, 0.85 * Math.min(1, k * 4));
    }
  },
};

// 6. 꿀떡 — glossy pink ball, sesame seeds, honey-sesame syrup running over the top-front edge.
const KK = { a: hex('#f3aab7'), b: hex('#ea93a5'), l: hex('#f9c9d0'), honey: hex('#b8731f'), honeyD: hex('#8f5413'), honeyL: hex('#f2c665') };
const kkul = {
  id: 'kkul', ko: '꿀떡', en: 'Kkultteok', seed: 67, gloss: 0.85,
  shadowTint: [0.84, 0.7, 0.8], deepTint: [0.68, 0.48, 0.62],
  note: '참기름을 발라 반들반들한 분홍 꿀떡. 통깨와, 한입 베면 흐르는 깨꿀.',
  stroke: { w: 0.075, len: 0.26, jit: 0.03, alpha: 0.6, dir: flowDir, streak: 0.03, soft: true },
  base(P) { const m = mottle(P, 67, 1.2); return mix(mix(KK.b, KK.a, ss(0.25, 0.5, m)), KK.l, ss(0.6, 0.85, m) * 0.7); },
  details(ctx, face, S, rnd) {
    const U0 = -0.36, U1 = 0.44; // honey span along the shared top/front edge
    const honeyFill = (path) => { path(); ctx.fillStyle = css(KK.honey); ctx.fill(); };
    if (face === 'top') {
      const path = () => {
        const pts = [[U0 - 0.05, -1.02], [U0 - 0.02, -0.75], [-0.42, -0.5], [-0.3, -0.24], [-0.02, -0.14], [0.26, -0.2], [0.5, -0.42], [0.52, -0.7], [U1 + 0.02, -0.86], [U1 + 0.05, -1.02]]
          .map(([u, v]) => [X(u, S), Y(v, S)]);
        smoothClosed(ctx, pts);
      };
      ctx.save(); ctx.translate(S * 0.008, S * 0.012); path(); ctx.fillStyle = 'rgba(150,50,90,0.25)'; ctx.fill(); ctx.restore();
      honeyFill(path);
      ctx.fillStyle = css(KK.honey); ctx.fillRect(X(U0, S), Y(-0.8, S), X(U1, S) - X(U0, S), S * 0.11);
      strokeLine(ctx, [[X(-0.3, S), Y(-0.42, S)], [X(-0.05, S), Y(-0.27, S)], [X(0.22, S), Y(-0.3, S)]], S * 0.022, css(KK.honeyL, 0.95));
      strokeLine(ctx, [[X(0.36, S), Y(-0.5, S)], [X(0.4, S), Y(-0.6, S)]], S * 0.014, css(KK.honeyL, 0.9));
      strokeLine(ctx, [[X(-0.3, S), Y(-0.86, S)], [X(0.05, S), Y(-0.94, S)], [X(0.38, S), Y(-0.88, S)]], S * 0.03, css(KK.honeyD, 0.55));
      for (let i = 0; i < 9; i++) sesame(ctx, X(-0.3 + rnd() * 0.66, S), Y(-0.86 + rnd() * 0.6, S), S * 0.034, rnd() * TAU, rnd, ['#6d4a1d', '#e9cf8f', '#fff4d0']);
    }
    if (face === 'front') {
      const drips = [[U0, -0.03, 0.62], [-0.2, -0.08, 0.86], [-0.03, 0.1, 0.34], [0.14, 0.05, 0.74], [0.3, 0.14, 0.9]];
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(X(U0, S), Y(1.02, S));
        ctx.lineTo(X(U0, S), Y(0.8, S));
        const xs = [U0, -0.22, -0.06, 0.1, 0.27, U1], bottoms = [0.5, 0.82, 0.18, 0.86, 0.62];
        for (let i = 0; i < 5; i++) {
          const a = xs[i], b = xs[i + 1], v = bottoms[i], w = (b - a);
          ctx.bezierCurveTo(X(a + w * 0.05, S), Y(v - 0.14, S), X(b - w * 0.05, S), Y(v - 0.14, S), X(b, S), Y(i < 4 ? 0.84 : 0.8, S));
        }
        ctx.lineTo(X(U1, S), Y(1.02, S));
        ctx.closePath();
      };
      ctx.save(); ctx.translate(S * 0.01, S * 0.012); path(); ctx.fillStyle = 'rgba(150,50,90,0.25)'; ctx.fill(); ctx.restore();
      honeyFill(path);
      strokeLine(ctx, [[X(-0.31, S), Y(0.9, S)], [X(-0.305, S), Y(0.62, S)], [X(-0.3, S), Y(0.52, S)]], S * 0.016, css(KK.honeyL, 0.95));
      strokeLine(ctx, [[X(0.155, S), Y(0.72, S)], [X(0.16, S), Y(0.42, S)], [X(0.17, S), Y(0.3, S)]], S * 0.018, css(KK.honeyL, 0.95));
      strokeLine(ctx, [[X(0.39, S), Y(0.92, S)], [X(0.4, S), Y(0.76, S)]], S * 0.022, css(KK.honeyD, 0.5));
      strokeLine(ctx, [[X(-0.1, S), Y(0.92, S)], [X(-0.09, S), Y(0.56, S)]], S * 0.02, css(KK.honeyD, 0.45));
      void drips;
      for (const [u, v] of [[-0.14, 0.78], [0.06, 0.66], [0.33, 0.6], [-0.27, 0.72], [0.2, 0.88], [0.02, 0.9]]) sesame(ctx, X(u, S), Y(v, S), S * 0.034, rnd() * TAU, rnd, ['#6d4a1d', '#e9cf8f', '#fff4d0']);
    }
    // toasted sesame scattered on the skin
    const n = { top: 16, front: 10, back: 12, right: 10, left: 10, bottom: 4 }[face];
    for (let i = 0; i < n; i++) {
      let u = -0.78 + rnd() * 1.56, v = -0.78 + rnd() * 1.56;
      if (face === 'top' && u > -0.55 && u < 0.62 && v < -0.05) v = 0.05 + rnd() * 0.7;
      if (face === 'front' && u > -0.48 && u < 0.56 && v > 0.0) v = -0.75 + rnd() * 0.7;
      sesame(ctx, X(u, S), Y(v, S), S * (0.03 + rnd() * 0.008), rnd() * TAU, rnd);
    }
  },
};

// 7. 약식 — soy-and-honey glutinous rice with jujube, chestnut and pine nuts.
const YS = { a: hex('#6a3a1f'), d: hex('#522b17'), l: hex('#83502a'), g1: hex('#9c6331'), g2: hex('#b97a3c'), g3: hex('#d9a25a') };
const yaksik = {
  id: 'yaksik', ko: '약식', en: 'Yaksik', seed: 71, gloss: 0.42,
  shadowTint: [0.76, 0.7, 0.82], deepTint: [0.54, 0.46, 0.64],
  note: '간장·꿀·참기름에 버무려 찐 찹쌀밥. 윤기 도는 갈색 밥알에 대추·밤·잣.',
  stroke: { w: 0.05, len: 0.14, jit: 0.07, alpha: 0.5, dir: (f, u, v) => u * 2 + v * 3, spread: 2.5, streak: 0.05 },
  base(P) { const m = mottle(P, 71, 2.4); return mix(mix(YS.d, YS.a, ss(0.2, 0.5, m)), YS.l, ss(0.55, 0.85, m)); },
  speck(c, P, f) {
    for (let L = 0; L < 3; L++) {
      const k = speck2(f.u + L * 0.37, f.v + L * 0.59, 0.05 + L * 0.005, 800 + L * 31 + f.fi, 0.74, 0.1, 0.145, 2.2);
      if (!k) continue;
      const id = SPK.id;
      set(c, id > 0.6 ? YS.g2 : id > 0.25 ? YS.g1 : YS.l, Math.min(1, k * 4) * 0.9);
      if (id > 0.45 && k > 0.55) set(c, YS.g3, 0.75);
    }
  },
  details(ctx, face, S, rnd) {
    const n = face === 'top' ? [3, 3, 7] : face === 'bottom' ? [1, 1, 2] : [2, 2, 4];
    const spots = [];
    const place = () => {
      for (let t = 0; t < 40; t++) {
        const u = -0.7 + rnd() * 1.4, v = -0.7 + rnd() * 1.4;
        if (spots.every((s) => Math.hypot(s[0] - u, s[1] - v) > 0.36)) { spots.push([u, v]); return [X(u, S), Y(v, S)]; }
      }
      return [X(0, S), Y(0, S)];
    };
    for (let i = 0; i < n[0]; i++) { const p = place(); jujubeStrip(ctx, p[0], p[1], S * (0.17 + rnd() * 0.05), rnd() * TAU, rnd); }
    for (let i = 0; i < n[1]; i++) { const p = place(); chestnut(ctx, p[0], p[1], S * (0.075 + rnd() * 0.02), rnd); }
    for (let i = 0; i < n[2]; i++) { const p = place(); pineNut(ctx, p[0], p[1], S * 0.085, rnd() * TAU, rnd); }
  },
};

// 8. 쑥절편 — mugwort green, pressed with a wooden tteoksal stamp.
const JP = { a: hex('#5f7f4a'), d: hex('#527042'), l: hex('#6f9058'), fleck: hex('#3a5430') };
const jeolpyeon = {
  id: 'jeolpyeon', ko: '쑥절편', en: 'Ssuk-jeolpyeon', seed: 83, gloss: 0.55,
  shadowTint: [0.76, 0.78, 0.86], deepTint: [0.54, 0.58, 0.7],
  note: '쑥을 넣어 친 절편. 떡살로 눌러 찍은 꽃·수레바퀴·빗살 무늬와 참기름 윤기.',
  stroke: { w: 0.07, len: 0.26, jit: 0.035, alpha: 0.6, dir: flowDir, streak: 0.035, soft: true },
  base(P) { const m = mottle(P, 83, 1.3); return mix(mix(JP.d, JP.a, ss(0.25, 0.5, m)), JP.l, ss(0.55, 0.85, m)); },
  speck(c, P, f) {
    let k = speck2(f.u, f.v, 0.024, 900 + f.fi, 0.3, 0.08, 0.2, 1.8);
    if (k) set(c, JP.fleck, 0.6 * Math.min(1, k * 3));
    k = speck2(f.u + 0.3, f.v + 0.5, 0.04, 940 + f.fi, 0.12, 0.08, 0.16, 2.2);
    if (k) set(c, [140, 170, 110], 0.5 * Math.min(1, k * 3));
  },
  details(ctx, face, S, rnd) {
    const cx = S / 2, cy = S / 2;
    if (face === 'front') { // chrysanthemum
      groove(ctx, S, circle(ctx, cx, cy, S * 0.345), 0.013);
      groove(ctx, S, circle(ctx, cx, cy, S * 0.31), 0.008);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2;
        groove(ctx, S, () => {
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
          ctx.beginPath(); ctx.moveTo(S * 0.085, 0);
          ctx.bezierCurveTo(S * 0.15, -S * 0.07, S * 0.26, -S * 0.06, S * 0.285, 0);
          ctx.bezierCurveTo(S * 0.26, S * 0.06, S * 0.15, S * 0.07, S * 0.085, 0);
          ctx.restore();
        }, 0.0105);
      }
      groove(ctx, S, circle(ctx, cx, cy, S * 0.062), 0.011);
      groove(ctx, S, circle(ctx, cx, cy, S * 0.012), 0.014);
    }
    if (face === 'top') { // cartwheel
      groove(ctx, S, circle(ctx, cx, cy, S * 0.33), 0.013);
      groove(ctx, S, circle(ctx, cx, cy, S * 0.2), 0.009);
      groove(ctx, S, circle(ctx, cx, cy, S * 0.065), 0.011);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, r0 = i % 2 ? S * 0.2 : S * 0.065, r1 = S * 0.33;
        groove(ctx, S, () => { ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); }, 0.0095);
      }
    }
    if (face === 'back') { // lattice
      groove(ctx, S, circle(ctx, cx, cy, S * 0.335), 0.013);
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, S * 0.325, 0, TAU); ctx.clip();
      for (let i = -4; i <= 4; i++) {
        for (const sgn of [1, -1]) {
          groove(ctx, S, () => { ctx.beginPath(); ctx.moveTo(cx + i * S * 0.105 - S * 0.4, cy - sgn * S * 0.4); ctx.lineTo(cx + i * S * 0.105 + S * 0.4, cy + sgn * S * 0.4); }, 0.0095);
        }
      }
      ctx.restore();
    }
    if (face === 'left' || face === 'right') { // the stamp's ribbed border wraps the sides
      for (const v of [0.42, -0.42]) {
        groove(ctx, S, () => { ctx.beginPath(); ctx.moveTo(X(-0.72, S), Y(v, S)); ctx.quadraticCurveTo(X(0, S), Y(v + 0.03, S), X(0.72, S), Y(v, S)); }, 0.012);
      }
    }
  },
};

export const DEFS = [songpyeon, injeolmi, baekseolgi, mujigae, siru, kkul, yaksik, jeolpyeon];
void vnoise3; void hash3; void clamp;
