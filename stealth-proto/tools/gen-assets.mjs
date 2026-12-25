// Generates the placeholder art for the test cook as PNG sheets.
// All art here is original and authored as character maps so it can be
// edited in a text editor; replace the PNGs in assets/ to swap art.
//
//   node tools/gen-assets.mjs
//
// Sheets (see src/game/sprites.js for the matching frame layout):
//   assets/mori.png    16x24 frames, rows: down, up, side; cols: stand, stepA, stepB
//   assets/warden.png  same layout
//   assets/tiles.png   16x16 tiles in one row

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

// ---------- PNG writer (RGBA, no dependencies) ----------
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}
function png(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- tiny pixel canvas ----------
class Sheet {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h * 4);
  }
  set(x, y, hex) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !hex) return;
    const i = (y * this.w + x) * 4;
    this.px[i] = parseInt(hex.slice(1, 3), 16);
    this.px[i + 1] = parseInt(hex.slice(3, 5), 16);
    this.px[i + 2] = parseInt(hex.slice(5, 7), 16);
    this.px[i + 3] = 255;
  }
  rect(x, y, w, h, hex) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, hex);
  }
  // rows: array of strings; pal: char -> hex ('.' = transparent)
  blit(ox, oy, rows, pal) {
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch !== '.') this.set(ox + x, oy + y, pal[ch]);
      });
    });
  }
  save(name) {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, name), png(this.w, this.h, this.px));
    console.log(`wrote assets/${name} (${this.w}x${this.h})`);
  }
}

// A facing is 13 body rows plus one of three leg variants (up to 11 rows).
function frames(body, legs, name) {
  if (body.length !== 13) throw new Error(`${name}: body has ${body.length} rows, want 13`);
  return ['stand', 'stepA', 'stepB'].map((k) => {
    if (legs[k].length > 11) throw new Error(`${name}.${k}: ${legs[k].length} leg rows, max 11`);
    const rows = [...body, ...legs[k]];
    rows.forEach((r, i) => {
      if (r.length > 16) throw new Error(`${name}.${k} row ${i}: ${r.length} wide, max 16`);
    });
    return rows;
  });
}
function characterSheet(facings, pal, file) {
  const s = new Sheet(48, 72);
  ['down', 'up', 'side'].forEach((f, row) => {
    frames(facings[f].body, facings[f].legs, `${file}.${f}`).forEach((rows, col) => {
      s.blit(col * 16, row * 24, rows, pal);
    });
  });
  s.save(file);
}

// Character drawing rules (measured style notes are in README "Sprite rules"):
//   - 16x24 cell, figure about 21 px tall, feet on row 21.
//   - About six heads tall, seen from above and in front: small head, the
//     shoulders are the widest row, legs taper to two-pixel ankles.
//   - No outline. A dark tone (D) is the body mass, a mid tone (M) marks the
//     planes facing the light (upper left), and one accent colour is used
//     for a few pixels only.
//   - The pose is never symmetric: something trails or is held to one side.
//   - Rows may be shorter than 16; they are padded on the right.

const LEGS_SIDE = {
  stand: ['......DDDD', '......MDD', '......MDD', '......DDD', '.......DD', '.......DD', '.......DD', '.......DD', '.......DDD'],
  stepA: ['......DDDD', '......MDDD', '.....MD.DDD', '.....DD..DD', '....DD...DD', '....DD....DD', '...DD.....DD', '...D......DD', '...DD.....DDD'],
  stepB: ['......DDDD', '......MDD', '......MDDD', '......DDDD', '.......DDD', '.......DD.D', '.......DD', '.......DD', '.......DDD'],
};

// ---------- Mori: the intruder (peaked hood, short ragged cape, long scarf) ----------
const MORI_PAL = {
  D: '#2e1a3f',
  M: '#8a4a8f',
  f: '#f3cfae', // skin
  s: '#ff9a3c', // scarf
  S: '#c8641f',
};
const MORI_LEGS_FRONT = {
  stand: ['.....DDMMDD', '.....MD..DD', '.....MD..DD', '.....MD..MD', '.....DD..DD', '......D..D', '......D..D', '......D..D', '.....DD..DD'],
  stepA: ['.....DDMMDD', '.....MD..DD', '.....MD..DD', '.....MD..DD', '.....MD..DD', '.....DD..DD', '......D..DD', '......D', '......D', '.....DD'],
  stepB: ['.....DDMMDD', '.....MD..DD', '.....MD..DD', '.....MD..MD', '.....DD..DD', '.....DD..DD', '.....DD..D', '.........D', '.........D', '.........DD'],
};
const MORI = {
  down: {
    body: [
      '',
      '.......DD',
      '......DMMD',
      '.....DMMDDD',
      '.....DffffD',
      '......fffD',
      '....ssssssS',
      '...MMMssSDDDs',
      '..MMMMMDDDDDSs',
      '..MMMDMDDDDDD.s',
      '..DMMDDMDDDDD',
      '...DMMDDDDDD',
      '...D.DMMDDD.D',
    ],
    legs: MORI_LEGS_FRONT,
  },
  up: {
    body: [
      '',
      '.......DD',
      '......DMMD',
      '.....DMMMDD',
      '.....DMMDDD',
      '......DDDD',
      '....ssssssS',
      '...MMMDssDDD',
      '..MMMMDDsSDDD',
      '..MMMDDDDsDDD',
      '..DMMDDDDSDDD',
      '...DMMDDDsDD',
      '...D.DMMDDD.D',
    ],
    legs: MORI_LEGS_FRONT,
  },
  side: {
    body: [
      '',
      '......DD',
      '.....DMMD',
      '.....DMMMD',
      '.....DMDfff',
      '......DDff',
      '..s..ssssss',
      '.sSsssMMDD',
      '..ss.MMMDDD',
      '.....MMDDDD',
      '.....DMDDDD',
      '......DMDDD',
      '......D.DDD',
    ],
    legs: LEGS_SIDE,
  },
};

// ---------- Warden: the lamplighter guard (wide hat, long coat, lantern) ----------
const WARDEN_PAL = {
  D: '#3b2418',
  M: '#9a6a3c',
  f: '#e8b996',
  l: '#6b4a1c', // lantern frame
  L: '#ffd15c', // lantern light
};
const WARDEN = {
  down: {
    body: [
      '',
      '......MMMM',
      '.....DMMMDD',
      '..DMMMMMDDDDDD',
      '...DDDDDDDDDD',
      '......ffff',
      '......DffD',
      '...MMMMDDDDDD',
      '..MMMMDDDDDDDD',
      '..MMDMMDDDDDDD',
      '..MD.MMDDDDD.D',
      '..MD.MMDDDDD.f',
      '..f..MDDDDDD.ll',
    ],
    legs: {
      stand: ['.....MMDDDDD.LL', '....MMDDDDDD.LL', '....MDDDDDDDD', '....MDDDDDDDD', '....DDDD.DDDD', '.....DD...DD', '.....DD...DD', '.....DD...DD', '....DDD...DDD'],
      stepA: ['.....MMDDDDD.LL', '....MMDDDDDD.LL', '....MDDDDDDDD', '....MDDDDDDDD', '....DDDDDDDDD', '.....DD...DD', '.....DD...DD', '.....DD', '.....DD', '....DDD'],
      stepB: ['.....MMDDDDD.LL', '....MMDDDDDD.LL', '....MDDDDDDDD', '....MDDDDDDDD', '....DDDDDDDDD', '.....DD...DD', '.....DD...DD', '..........DD', '..........DD', '..........DDD'],
    },
  },
  up: {
    body: [
      '',
      '......MMMM',
      '.....DMMMDD',
      '..DMMMMMDDDDDD',
      '...DDDDDDDDDD',
      '......MDDD',
      '......DDDD',
      '...MMMMDDDDDD',
      '..MMMMDDDDDDDD',
      '..MMDMMDDDDDDD',
      '..D..MMDDDDD.DD',
      '..f..MMDDDDD.DD',
      '.ll..MDDDDDD.f',
    ],
    legs: {
      stand: ['.LL..MMDDDDD', '.LL.MMDDDDDD', '....MDDDDDDDD', '....MDDDDDDDD', '....DDDD.DDDD', '.....DD...DD', '.....DD...DD', '.....DD...DD', '....DDD...DDD'],
      stepA: ['.LL..MMDDDDD', '.LL.MMDDDDDD', '....MDDDDDDDD', '....MDDDDDDDD', '....DDDDDDDDD', '.....DD...DD', '.....DD...DD', '.....DD', '.....DD', '....DDD'],
      stepB: ['.LL..MMDDDDD', '.LL.MMDDDDDD', '....MDDDDDDDD', '....MDDDDDDDD', '....DDDDDDDDD', '.....DD...DD', '.....DD...DD', '..........DD', '..........DD', '..........DDD'],
    },
  },
  side: {
    body: [
      '',
      '......MMMM',
      '.....DMMMD',
      '...DMMMMMDDDDD',
      '....DDDDDDDDD',
      '......DDfff',
      '......DDff',
      '.....MMDDD',
      '.....MMDDDD',
      '.....MMDDDDDD',
      '.....MDDDD..fl',
      '.....MDDDD..LL',
      '.....MDDDD..LL',
    ],
    legs: {
      stand: ['.....MDDDD', '....MMDDDDD', '....MDDDDDD', '....MDDDDDD', '....DDDDDDD', '......DDD', '......DDD', '......DDD', '......DDDD'],
      stepA: ['.....MDDDD', '....MMDDDDD', '....MDDDDDD', '....MDDDDDDD', '...DDDDDDDDD', '....DD...DD', '...DD....DD', '...DD....DD', '...DD....DDD'],
      stepB: ['.....MDDDD', '....MMDDDDD', '....MDDDDDD', '....MDDDDDD', '....DDDDDDD', '......DDDD', '......DD.D', '......DD', '......DDD'],
    },
  },
};

// ---------- tiles ----------
const T = 16;
function tiles() {
  const names = ['floorA', 'floorB', 'wallTop', 'wallFace', 'shelfTop', 'shelfFace', 'desk', 'exitOff', 'exitOn', 'ledger'];
  const s = new Sheet(T * names.length, T);
  const at = (name) => names.indexOf(name) * T;

  // Parquet floor: staggered boards in two dark plum tones.
  const floor = (ox, flip) => {
    s.rect(ox, 0, T, T, '#b2bccc');
    for (let y = 0; y < T; y += 4) {
      s.rect(ox, y + 3, T, 1, '#9faabe');
      const off = ((y / 4 + (flip ? 1 : 0)) % 2) * 8;
      s.rect(ox + ((off + 3) % T), y, 1, 3, '#9faabe');
      s.set(ox + ((off + 9) % T), y + 1, '#c4cddb');
    }
  };
  floor(at('floorA'), false);
  floor(at('floorB'), true);

  // Stone wall seen from above, and the same wall with its south face showing.
  const wallTop = (ox, h) => {
    s.rect(ox, 0, T, h, '#434c6b');
    for (let y = 0; y < h; y += 4) {
      s.rect(ox, y + 3, T, 1, '#343c57');
      s.rect(ox + (y % 8 === 0 ? 5 : 12), y, 1, 3, '#343c57');
    }
    s.rect(ox, 0, T, 1, '#5b668b');
  };
  wallTop(at('wallTop'), T);
  wallTop(at('wallFace'), 8);
  s.rect(at('wallFace'), 8, T, 8, '#262c42');
  s.rect(at('wallFace'), 8, T, 1, '#1b2033');
  s.rect(at('wallFace'), 14, T, 2, '#8793a8');
  for (let x = 2; x < T; x += 5) s.rect(at('wallFace') + x, 10, 1, 3, '#323a55');

  // Bookshelf: top view (dark wood) and front view (book spines).
  s.rect(at('shelfTop'), 0, T, T, '#5b3a2e');
  s.rect(at('shelfTop'), 0, T, 1, '#74503f');
  s.rect(at('shelfTop'), 7, T, 1, '#462b22');
  s.rect(at('shelfTop'), 15, T, 1, '#462b22');
  const sx = at('shelfFace');
  s.rect(sx, 0, T, 4, '#5b3a2e');
  s.rect(sx, 0, T, 1, '#74503f');
  s.rect(sx, 4, T, 12, '#2a1c1f');
  const spines = ['#c0483f', '#e3b04b', '#3fb7b0', '#d9cfb4', '#7a5ea8', '#c0483f', '#3fb7b0', '#e3b04b'];
  for (const [row, y] of [[0, 5], [1, 11]]) {
    spines.forEach((c, i) => {
      const hgt = 4 - ((i + row) % 3 === 0 ? 1 : 0);
      s.rect(sx + i * 2, y + (4 - hgt), 1, hgt, spines[(i + row * 3) % spines.length]);
      s.rect(sx + i * 2 + 1, y + (4 - hgt), 1, hgt, '#2a1c1f');
    });
    s.rect(sx, y + 4, T, 1, '#74503f');
  }
  s.rect(sx, 15, T, 1, '#8793a8');

  // Low desk: blocks movement, not sight.
  const dx = at('desk');
  floor(dx, false);
  s.rect(dx + 1, 2, 14, 9, '#a9764f');
  s.rect(dx + 1, 2, 14, 1, '#c48f63');
  s.rect(dx + 1, 11, 14, 3, '#6e4630');
  s.rect(dx + 1, 14, 14, 1, '#8793a8');
  s.rect(dx + 3, 4, 5, 4, '#eadfc4');
  s.rect(dx + 4, 5, 3, 1, '#b7a783');
  s.rect(dx + 10, 5, 3, 3, '#3fb7b0');

  // Exit mat: dim until the ledger is taken.
  const mat = (ox, on) => {
    floor(ox, false);
    s.rect(ox + 1, 1, 14, 14, on ? '#1f8f86' : '#98a3b7');
    for (let i = 0; i < 3; i++) {
      const c = on ? '#b4fff2' : '#b9c3d3';
      const x = ox + 3 + i * 4;
      s.set(x, 5, c); s.set(x + 1, 6, c); s.set(x + 2, 7, c); s.set(x + 2, 8, c); s.set(x + 1, 9, c); s.set(x, 10, c);
    }
  };
  mat(at('exitOff'), false);
  mat(at('exitOn'), true);

  // The ledger (transparent background; drawn over the floor).
  const lx = at('ledger');
  s.rect(lx + 3, 4, 10, 9, '#2e1a3f');
  s.rect(lx + 4, 5, 8, 7, '#c0483f');
  s.rect(lx + 4, 5, 2, 7, '#8f2f2c');
  s.rect(lx + 7, 7, 4, 1, '#ffd15c');
  s.rect(lx + 7, 9, 3, 1, '#ffd15c');
  s.rect(lx + 4, 12, 8, 1, '#eadfc4');
  s.set(lx + 13, 3, '#fff3c4'); s.set(lx + 12, 2, '#fff3c4'); s.set(lx + 14, 2, '#fff3c4'); s.set(lx + 13, 1, '#fff3c4');

  s.save('tiles.png');
}

characterSheet(MORI, MORI_PAL, 'mori.png');
characterSheet(WARDEN, WARDEN_PAL, 'warden.png');
tiles();
