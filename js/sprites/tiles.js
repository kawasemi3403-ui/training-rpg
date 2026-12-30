// マップの地形。ground は16×16の床、object はその上に立つ物（下端をそろえて置く）。
import { INK, Pix, R, noise, rand, shade } from './pixel.js';
import { foe } from './foes.js';
import { walker } from './heroes.js';

const GRASS = ['#121d1b', '#1a2a22', '#24382a', '#314a32'];
const DEEP = ['#0c1517', '#121f1e', '#1a2c26', '#243b2e'];
const PATH = ['#231f22', '#352d2b', '#4a3e37', '#5f5145'];
const WATER = ['#0b1626', '#12243a', '#1b3650', '#2d5470'];
const FLOOR = ['#1c222b', '#29323c', '#38434d', '#4a5760'];
// 章ごとの地形の色
const SAND = ['#23242c', '#343440', '#494650', '#5f5a5e'];
const ASH = ['#17151b', '#232027', '#322d34', '#443d42'];
const SEA_FLOOR = ['#10202a', '#1a323e', '#284a54', '#3a666c'];
const ROCK = ['#191316', '#271e20', '#392c2b', '#4d3c37'];
const LAVA = ['#4a1510', '#8c2c16', '#cf5a1f', '#f5a63c'];
export const VARIANTS = 4;

const texture = (ramp, v, seed, scale = 0.35, contrast = 0.7) => {
  const p = new Pix(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, shade(ramp, v + (noise((x + seed * 37) * scale, (y + seed * 91) * scale) - 0.5) * contrast, x, y, 0.35));
  return p;
};
function meadow(dark, seed) {
  const p = texture(dark ? DEEP : GRASS, 0.42, seed);
  const c = dark ? DEEP : GRASS;
  for (let i = 0; i < 4; i++) {
    const [x, y] = [1 + Math.floor(rand(seed + 1, i) * 13), 3 + Math.floor(rand(i, seed + 5) * 12)];
    p.set(x, y, c[3]).set(x, y - 1, c[3]).set(x + 1, y, c[2]).set(x + 2, y - 1, c[3]);
  }
  return p;
}
function flagstone(seed) {
  const p = texture(FLOOR, 0.52, seed, 0.5, 0.5);
  p.rect(0, 0, 16, 1, FLOOR[0]).rect(seed % 2 ? 0 : 8, 0, 1, 16, FLOOR[0]).rect(0, 8, 16, 1, FLOOR[0]);
  if (seed === 3) p.line(3, 3, 6, 6, FLOOR[0]).line(6, 6, 5, 7, FLOOR[0]);
  return p;
}
// 小石や貝がらを散らした地面
function gravel(ramp, seed, bits) {
  const p = texture(ramp, 0.45, seed, 0.4, 0.7);
  for (let i = 0; i < 4; i++) p.rect(rand(seed + 2, i) * 14, 2 + rand(i, seed + 7) * 12, 1 + (i % 2), 1, i === 3 ? bits : ramp[3]).set(rand(i + 4, seed) * 15, rand(seed, i + 4) * 15, ramp[0]);
  return p;
}
const slabs = (ramp, seed) => {
  const p = texture(ramp, 0.5, seed, 0.5, 0.6);
  p.rect(0, 0, 16, 1, ramp[0]).rect(seed % 2 ? 0 : 8, 0, 1, 16, ramp[0]).rect(0, 8, 16, 1, ramp[0]);
  return seed === 1 ? p.rect(3, 11, 6, 1, ramp[3]).rect(5, 13, 5, 1, ramp[3]) : p;
};
export function ground(ch, floor, dark, seed, theme) {
  if (theme === 'mine') {
    if (ch === '~') return texture(LAVA, 0.55, seed, 0.3, 0.9);
    const p = gravel(ROCK, seed, R.brass[2]);
    if (ch === ',') for (const y of [3, 11]) p.rect(0, y, 16, 1, R.steel[3]).rect(0, y + 1, 16, 1, R.steel[1]);
    if (ch === ',') for (const x of [1, 9]) p.rect(x, 1, 3, 13, R.wood[1]).rect(x, 3, 3, 1, R.steel[3]).rect(x, 11, 3, 1, R.steel[3]);
    return p;
  }
  if (theme === 'chapel' && ch !== '~') return slabs(SEA_FLOOR, seed);
  if ((theme === 'sand' || theme === 'ash') && !'~=,'.includes(ch)) return theme === 'sand' ? gravel(SAND, seed, R.ivory[3]) : gravel(ASH, seed, R.fire[1]);
  if (ch === '~' || ch === '=') {
    const p = texture(WATER, 0.4, seed, 0.25, 0.6);
    p.rect(2 + seed * 2, 4, 5, 1, WATER[3]).rect(9 - seed, 11, 4, 1, WATER[3]);
    if (ch === '=') {
      p.rect(0, 1, 16, 14, R.wood[1]);
      for (let x = 0; x < 16; x += 4) p.rect(x, 2, 3, 12, R.wood[2]).rect(x, 2, 3, 1, R.wood[3]);
      p.rect(0, 1, 16, 1, R.wood[0]).rect(0, 14, 16, 2, R.wood[0]);
    }
    return p;
  }
  if (floor === '_') return flagstone(seed);
  if (ch === ',') {
    const p = texture(PATH, 0.5, seed, 0.4, 0.8);
    for (let i = 0; i < 3; i++) p.rect(2 + rand(seed, i) * 11, 2 + rand(i, seed) * 11, 2, 1, PATH[3]);
    return p;
  }
  return meadow(dark, seed);
}

function tree(dark, seed) {
  const p = new Pix(18, 22);
  const leaf = dark ? ['#0b1416', '#11211f', '#1a322c', '#28483a'] : ['#0f1b1b', '#182c26', '#254334', '#3a5d42'];
  p.rect(7, 16, 4, 5, R.wood[1]).rect(8, 16, 1, 5, R.wood[2]);
  if (seed % 2) p.ell(9, 13, 7.4, 5.5, leaf).ell(6, 9, 5, 4.6, leaf).ell(12, 8, 4.8, 4.8, leaf, { light: -0.05 }).ell(9, 5, 4.4, 4, leaf, { light: 0.1 });
  else for (const [y, w] of [[17, 8], [12, 6.6], [7, 4.8]]) p.poly([[9, y - 8], [9 + w, y], [9 - w, y]], leaf, { light: 0.05 });
  return p.outline('#070c10');
}
const lit = (p, x, y, w, h) => p.rect(x - 1, y - 1, w + 2, h + 2, R.wood[0]).rect(x, y, w, h, R.fire[3]).rect(x, y, w, 1, R.fire[4]).rect(x + Math.floor(w / 2), y, 1, h, R.fire[1]);
const OBJECTS = {
  '#': (o, seed) => tree(o.dark, seed),
  // 切り立った岩。谷では枯れ木が混じる
  '^': (o, seed) => {
    if (o.theme === 'ash' && seed === 1) {
      const p = new Pix(18, 24);
      return p.line(9, 23, 9, 9, R.soot[2], 2).line(9, 13, 3, 5, R.soot[2]).line(10, 11, 16, 3, R.soot[3]).line(4, 7, 1, 6, R.soot[2]).line(14, 6, 14, 1, R.soot[2]).line(9, 9, 8, 2, R.soot[3]).outline('#0a090d');
    }
    const ramp = o.theme === 'ash' ? ['#141118', '#221d25', '#352d35', '#4d4248'] : ['#141a24', '#222b38', '#34404e', '#4b5a66'];
    const p = new Pix(18, 20);
    p.poly([[2, 19], [1, 10 - seed], [6, 3 + seed], [12, 2 + (seed % 2) * 2], [16, 9], [17, 19]], ramp, { light: 0.05 }).line(6, 5 + seed, 8, 13, ramp[0]).line(12, 6, 11, 11, ramp[3]);
    if (o.theme !== 'ash' && seed === 2) p.ell(9, 18, 7, 1.8, R.moss);
    return p.outline('#080a10');
  },
  f: (o, seed) => {
    if (o.theme) { // 浜では貝がらと草、谷では石のかけら
      const p = new Pix(16, 16);
      if (o.theme === 'ash') return p.ell(5, 11, 3, 2.4, R.stone).ell(11, 13, 2.4, 1.8, R.stone, { light: -0.1 }).line(9, 9, 8, 4, R.moss[1]).line(10, 9, 12, 5, R.moss[2]).outline();
      return p.ell(5, 12, 2.8, 2.2, R.ivory).line(5, 10, 5, 13, R.ivory[1]).line(11, 14, 9, 7, R.moss[2]).line(11, 14, 12, 6, R.moss[3]).line(12, 14, 15, 8, R.moss[2]).outline();
    }
    const p = new Pix(16, 16);
    for (const [x, y] of [[3, 5], [10, 8], [5, 13]]) p.set(x, y + 1, R.moss[2]).set(x, y + 2, R.moss[2]).rect(x - 1, y, 3, 1, seed % 2 ? R.mist[2] : R.violet[3]).set(x, y - 1, R.mist[3]).set(x, y, R.mist[4]);
    return p;
  },
  r: (o, seed) => {
    const p = new Pix(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, shade(R.navy, 0.62 - y * 0.012 + (rand(Math.floor((x + (y >> 2) % 2 * 4) / 8) + seed, y >> 2) - 0.5) * 0.35, x, y, 0.3));
    for (let y = 3; y < 16; y += 4) p.rect(0, y, 16, 1, R.navy[0]);
    for (let y = 0; y < 16; y += 4) for (let x = (y % 8 ? 4 : 0); x < 16; x += 8) p.rect(x, y, 1, 3, R.navy[0]);
    return p;
  },
  w: () => {
    const p = texture(R.wood, 0.42, 2, 0.5, 0.4);
    for (let x = 0; x < 16; x += 5) p.rect(x, 0, 1, 16, R.wood[0]);
    p.rect(0, 0, 16, 2, R.wood[0]).rect(0, 14, 16, 2, R.stone[1]);
    return lit(p, 5, 5, 6, 5);
  },
  shop: () => {
    const p = texture(R.wood, 0.42, 1, 0.5, 0.4);
    p.rect(0, 0, 16, 1, R.wood[0]).rect(0, 14, 16, 2, R.stone[1]);
    return p.rect(1, 1, 14, 14, R.wood[0]).rect(2, 2, 12, 12, R.soot[1]);
  },
  '%': (o, seed) => {
    if (o.theme === 'mine') {
      const p = texture(['#100b0d', '#1d1416', '#2d2020', '#41302b'], 0.42, seed, 0.3, 0.8);
      if (seed === 1) p.rect(2, 0, 3, 16, R.wood[1]).rect(3, 0, 1, 16, R.wood[2]).rect(0, 1, 16, 3, R.wood[1]).rect(0, 1, 16, 1, R.wood[2]);
      if (seed === 3) p.dots([[5, 6], [6, 7], [11, 10], [10, 4]], R.brass[3]).dots([[6, 6], [11, 9]], R.fire[3]);
      return p;
    }
    const wet = o.theme === 'chapel';
    const edge = wet ? '#2c4a5a' : '#30344f';
    const p = texture(wet ? ['#0a141c', '#11222e', '#1b3442', '#2c4a5a'] : ['#0d0e18', '#161827', '#21243a', '#30344f'], 0.4, seed, 0.5, 0.35);
    for (const y of [0, 5, 10]) p.rect(0, y, 16, 1, '#090a12').rect(0, y + 1, 16, 1, edge);
    for (const [x, y] of [[4, 0], [12, 0], [8, 5], [1, 5], [4, 10], [12, 10]]) p.rect(x, y, 1, 5, '#090a12');
    if (seed === 2) p.rect(9, 7, 4, 2, R.moss[1]).rect(10, 9, 2, 1, R.moss[2]);
    return p;
  },
  L: (o) => {
    const p = new Pix(16, 24);
    p.rect(5, 20, 6, 3, R.stone[2]).rect(7, 11, 2, 9, R.stone[3]).poly([[8, 1], [13, 5], [3, 5]], R.stone).rect(4, 6, 8, 6, R.brass[1]);
    p.rect(5, 6, 6, 5, o.bright ? R.fire[4] : R.fire[1]).rect(7, 8, 2, 3, o.bright ? '#ffffff' : R.fire[3]).rect(4, 12, 8, 1, R.stone[3]);
    return p.outline();
  },
  C: (o) => {
    const p = new Pix(16, 14);
    if (o.opened) return p.rect(2, 2, 12, 5, R.wood[1]).rect(3, 3, 10, 4, INK).rect(2, 7, 12, 6, R.wood[2]).rect(2, 7, 12, 1, R.brass[2]).outline();
    return p.ell(7.5, 5, 6, 4, R.wood).rect(2, 5, 12, 8, R.wood[2]).rect(2, 12, 12, 1, R.wood[1]).rect(2, 6, 12, 1, R.brass[2]).rect(4, 2, 1, 11, R.brass[2]).rect(11, 2, 1, 11, R.brass[1]).rect(7, 6, 2, 3, R.brass[3]).outline();
  },
  Q: () => {
    const p = new Pix(16, 16);
    return p.ell(7.5, 9, 7, 5.6, R.stone).ell(7.5, 8.5, 5.2, 3.8, ['#1b4a58', '#2f7580', '#62aeb0', '#c0e8e0']).rect(5, 7, 3, 1, '#e8fff8').outline();
  },
  T: () => {
    const p = new Pix(22, 20);
    p.rect(3, 10, 16, 9, R.wood[1]).poly([[11, 1], [21, 10], [1, 10]], R.navy);
    return lit(p, 9, 13, 4, 6).outline();
  },
  K: () => {
    const p = new Pix(22, 36);
    p.poly([[8, 9], [14, 9], [17, 35], [5, 35]], R.stone).rect(6, 5, 10, 4, R.soot[2]).rect(8, 5, 6, 3, R.violet[2]).poly([[11, 0], [17, 5], [5, 5]], R.navy);
    return p.rect(7, 16, 8, 2, R.crimson[1]).rect(6, 24, 10, 2, R.crimson[1]).rect(9, 29, 4, 6, INK).outline();
  },
  H: () => {
    const p = new Pix(24, 34);
    p.poly([[4, 13], [20, 13], [21, 33], [3, 33]], ['#1a2c38', '#284452', '#3c6070', '#5a8490']).poly([[12, 0], [22, 14], [2, 14]], R.navy, { light: 0.1 });
    p.ell(12, 24, 4.4, 5, [INK]).rect(8, 24, 9, 9, INK).ell(12, 16, 2.2, 2.2, ['#8fe0d0']).rect(12, 3, 1, 5, R.brass[3]);
    return p.poly([[3, 20], [6, 19], [5, 32], [2, 32]], R.moss).outline();
  },
  D: () => {
    const p = new Pix(24, 26);
    p.poly([[1, 25], [3, 7], [12, 1], [21, 6], [23, 25]], ['#1c161b', '#2e252a', '#453a3e', '#5e5152']).rect(6, 10, 12, 15, INK);
    p.rect(4, 9, 3, 16, R.wood[2]).rect(17, 9, 3, 16, R.wood[1]).rect(3, 7, 18, 3, R.wood[3]).rect(3, 9, 18, 1, R.wood[0]);
    return p.rect(11, 10, 2, 2, R.brass[2]).rect(10, 12, 4, 4, R.fire[3]).rect(11, 13, 2, 2, R.fire[4]).outline();
  },
  gate: () => {
    const p = new Pix(16, 22);
    p.rect(1, 5, 3, 16, R.stone[3]).rect(12, 5, 3, 16, R.stone[2]).rect(0, 3, 16, 3, R.wood[2]).rect(0, 3, 16, 1, R.wood[3]);
    return p.rect(2, 7, 2, 3, R.fire[3]).rect(12, 7, 2, 3, R.fire[3]).outline();
  },
};

// 立っている物の絵。何もなければ null。opts.boss は敵のID、opts.look は人の姿。
export function object(ch, opts, seed) {
  if (opts.look) return walker(opts.look, 'down');
  if (opts.boss) return foe(opts.boss);
  if ('IWS'.includes(ch)) return OBJECTS.shop();
  if ('EFXGJ'.includes(ch)) return OBJECTS.gate();
  return OBJECTS[ch]?.(opts, seed) ?? null;
}
// 周りを照らす物: [半径（マス）, 色, 強さ, 高さのずれ]
export const LIGHTS = {
  L: [2.6, '#ff9a3c', 0.55, -0.4], I: [1.9, '#ffb050', 0.4, 0], W: [1.9, '#ff9a3c', 0.4, 0], S: [1.9, '#ffb050', 0.4, 0], w: [1.5, '#ffa040', 0.3, 0],
  T: [2, '#ffa848', 0.4, 0], E: [1.6, '#ff9a3c', 0.35, -0.3], F: [1.6, '#ff9a3c', 0.35, -0.3], X: [2, '#ffb050', 0.45, -0.3],
  G: [1.6, '#ff9a3c', 0.35, -0.3], J: [1.6, '#ff9a3c', 0.35, -0.3], H: [2, '#5fc4c4', 0.4, -0.5], D: [2, '#ff9a3c', 0.45, -0.3], lava: [1.5, '#ff5a20', 0.35, 0],
  Q: [1.9, '#5fc4c4', 0.4, 0], N: [3, '#ff6a2a', 0.5, -0.2], B: [1.6, '#ff8a3a', 0.35, -0.3],
};
