import { FACES, paintFace, makeIcon, newCanvas, hash3, vnoise3, mulberry32, brush } from './engine.js';
import { DEFS } from './tteok.js';
import { renderCube, makeMaterials, exportGLB, HERO_YAW } from './cube.js';

const store = new Map(); // name -> canvas
const FACE_KO = { front: '앞', back: '뒤', right: '옆 (오른쪽)', left: '옆 (왼쪽)', top: '위', bottom: '아래' };
const FONT = (px, w = 700) => `${w} ${px}px Gaegu, sans-serif`;
const INK = '#4a3b33';

function paper(w, h, seed = 3) {
  const cv = newCanvas(w, h), ctx = cv.getContext('2d');
  const img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const g = 1 + (hash3(x, y, 1, seed) - 0.5) * 0.035 + (vnoise3(x / 3, y / 3, 0.3, seed) - 0.5) * 0.04 + (vnoise3(x / 260, y / 260, 2.3, seed) - 0.5) * 0.05;
      d[i] = 244 * g; d[i + 1] = 236 * g; d[i + 2] = 221 * g; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

// Painted contact shadow for presentation sheets (not baked into the cube assets).
function shadow(ctx, cx, cy, rx, ry, seed) {
  const rnd = mulberry32(seed);
  const t = newCanvas(Math.ceil(rx * 2.6), Math.ceil(ry * 4)), x = t.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.8;
    brush(x, t.width / 2 + Math.cos(a) * rx * r, t.height / 2 + Math.sin(a) * ry * r, (rnd() - 0.5) * 0.2, rx * 0.9, ry * 0.5, [112, 96, 128], 0.16, rnd);
  }
  ctx.save();
  ctx.filter = `blur(${rx * 0.035}px)`;
  ctx.drawImage(t, cx - t.width / 2, cy - t.height / 2);
  ctx.restore();
}

function buildOne(def, S, cubeSize) {
  const tex = FACES.map((f) => paintFace(def, f, S));
  FACES.forEach((f, i) => {
    store.set(`${def.id}/tex_${f}`, tex[i]);
    store.set(`${def.id}/icon_${f}`, makeIcon(tex[i], def, S));
  });
  const mats = makeMaterials(tex);
  store.set(`${def.id}/cube`, renderCube(mats, def, cubeSize));
  // Turntable: 8 views, 45 degrees apart, starting from the hero angle.
  const fs = cubeSize / 2, strip = newCanvas(fs * 8, fs), sx = strip.getContext('2d');
  for (let k = 0; k < 8; k++) sx.drawImage(renderCube(mats, def, fs, { yaw: HERO_YAW - (k * Math.PI) / 4 }), k * fs, 0);
  store.set(`${def.id}/turntable`, strip);
  mats.forEach((m) => { m.map.dispose(); m.dispose(); });
  store.set(`${def.id}/sheet`, sheet(def));
  return tex;
}

function label(ctx, text, x, y, px, align = 'center', color = INK, w = 700) {
  ctx.font = FONT(px, w);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Turnaround + unfolded net + assembled cube for one tteok.
function sheet(def) {
  const W = 2600, H = 1500;
  const cv = paper(W, H, def.seed), ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const g = (n) => store.get(`${def.id}/${n}`);
  label(ctx, def.ko, 90, 150, 120, 'left');
  const tw = ctx.measureText(def.ko).width;
  label(ctx, def.en, 90 + tw + 34, 150, 54, 'left', '#8a7566', 400);
  label(ctx, def.note, 92, 218, 40, 'left', '#7a6657', 400);

  // 1) turnaround row: front / side / back
  const ts = 400, ty = 300, tx = 90, gap = 46;
  [['front', '앞'], ['right', '옆'], ['back', '뒤']].forEach(([f, ko], i) => {
    const x = tx + i * (ts + gap);
    shadow(ctx, x + ts / 2 + 10, ty + ts + 6, ts * 0.42, 16, def.seed + i);
    ctx.drawImage(g(`icon_${f}`), x, ty, ts, ts);
    label(ctx, ko, x + ts / 2, ty + ts + 64, 48);
  });
  label(ctx, '① 턴어라운드', tx, ty - 22, 40, 'left', '#a08a78');

  // 2) net: the six faces unfolded
  const ns = 196, nx = 90, ny = 870;
  label(ctx, '② 전개도 (6면)', nx, ny - 22, 40, 'left', '#a08a78');
  const cells = { top: [1, 0], left: [0, 1], front: [1, 1], right: [2, 1], back: [3, 1], bottom: [1, 2] };
  for (const [f, [cx, cy]] of Object.entries(cells)) {
    const x = nx + 330 + cx * (ns + 6), y = ny + cy * (ns + 6);
    ctx.drawImage(g(`tex_${f}`), x, y, ns, ns);
    ctx.strokeStyle = 'rgba(74,59,51,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([8, 7]); ctx.strokeRect(x, y, ns, ns); ctx.setLineDash([]);
  }
  const lab = (f, x, y, a) => label(ctx, FACE_KO[f], x, y, 34, a, '#8a7566', 400);
  lab('top', nx + 330 + ns * 2 + 26, ny + ns / 2 + 10, 'left');
  lab('left', nx + 330 - 14, ny + ns * 1.5 + 16, 'right');
  lab('bottom', nx + 330 + ns * 2 + 26, ny + ns * 2.5 + 22, 'left');

  // 3) assembled cube
  const cs = 1060, cx = 1470, cy = 300;
  label(ctx, '③ 조립 — 떡 큐브', cx + 60, cy - 22, 40, 'left', '#a08a78');
  shadow(ctx, cx + cs / 2 + 30, cy + cs * 0.9, cs * 0.4, cs * 0.075, def.seed + 9);
  ctx.drawImage(g('cube'), cx, cy, cs, cs);
  return cv;
}

function overview() {
  const cols = 4, cell = 620, padX = 90, top = 250, rowH = 760;
  const W = padX * 2 + cols * cell, H = top + rowH * 2 + 40;
  const cv = paper(W, H, 99), ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  label(ctx, '떡 큐브', padX, 150, 130, 'left');
  label(ctx, 'Tteok cubes — gouache soft-cube asset set', padX + 420, 150, 50, 'left', '#8a7566', 400);
  DEFS.forEach((def, i) => {
    const x = padX + (i % cols) * cell, y = top + Math.floor(i / cols) * rowH;
    const c = store.get(`${def.id}/cube`);
    if (!c) return;
    shadow(ctx, x + cell / 2 + 16, y + cell * 0.9, cell * 0.38, cell * 0.07, def.seed + 4);
    ctx.drawImage(c, x, y, cell, cell);
    label(ctx, def.ko, x + cell / 2, y + cell + 72, 68);
    label(ctx, def.en, x + cell / 2, y + cell + 116, 34, 'center', '#8a7566', 400);
  });
  return cv;
}

function iconGrid() {
  const cols = 4, cell = 520, pad = 70, gap = 40, top = 230;
  const W = pad * 2 + cols * cell + (cols - 1) * gap, H = top + 2 * (cell + 130) + 20;
  const cv = paper(W, H, 77), ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  label(ctx, '떡 아이콘 — 앞면', pad, 140, 110, 'left');
  DEFS.forEach((def, i) => {
    const x = pad + (i % cols) * (cell + gap), y = top + Math.floor(i / cols) * (cell + 130);
    const c = store.get(`${def.id}/icon_front`);
    if (!c) return;
    shadow(ctx, x + cell / 2 + 10, y + cell + 6, cell * 0.42, 18, def.seed);
    ctx.drawImage(c, x, y, cell, cell);
    label(ctx, def.ko, x + cell / 2, y + cell + 78, 60);
  });
  return cv;
}

const texCache = new Map();
window.api = {
  list: () => DEFS.map((d) => ({ id: d.id, ko: d.ko, en: d.en, note: d.note })),
  build(id, S = 1024, cubeSize = 1024) {
    const def = DEFS.find((d) => d.id === id);
    texCache.set(id, buildOne(def, S, cubeSize));
    return [...store.keys()].filter((k) => k.startsWith(id + '/'));
  },
  overview() { store.set('overview', overview()); store.set('icons', iconGrid()); return true; },
  glb: (id, texSize) => exportGLB(texCache.get(id), DEFS.find((d) => d.id === id), texSize),
  get(name, type = 'image/png', q = 0.92, scale = 1) {
    let c = store.get(name);
    if (scale !== 1) {
      const s = newCanvas(Math.round(c.width * scale), Math.round(c.height * scale)), x = s.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(c, 0, 0, s.width, s.height);
      c = s;
    }
    return c.toDataURL(type, q);
  },
};
const ALL_TEXT = DEFS.map((d) => d.ko + d.en + d.note).join('') + Object.values(FACE_KO).join('') + '①②③ 턴어라운드 전개도 (6면) 조립 — 떡 큐브 아이콘 앞면 옆 뒤 Tteok cubes gouache soft-cube asset set';
window.ready = Promise.all([document.fonts.load(FONT(40), ALL_TEXT), document.fonts.load(FONT(40, 400), ALL_TEXT)]).then(() => true);
