// 戦闘の背景と、タイトル・エンディングの一枚絵。
import { Pix, R, dither, noise, rand, shade } from './pixel.js';

const fill = (p, y0, y1, fn) => { for (let y = y0; y < y1; y++) for (let x = 0; x < p.w; x++) { const c = fn(x, y, (y - y0) / (y1 - y0)); if (c) p.set(x, y, c); } };
const ridge = (p, base, height, seed, scale, ramp, v) => {
  for (let x = 0; x < p.w; x++) {
    const top = base - height * (0.35 + 0.65 * noise(x * scale, seed)) - noise(x * scale * 5, seed + 4) * height * 0.12;
    for (let y = Math.floor(top); y < p.h; y++) p.set(x, y, shade(ramp, v - (y - top) * 0.004, x, y, 0.4));
  }
};
// 横にたなびく霧
const haze = (p, y0, y1, seed, c, amount) => fill(p, y0, y1, (x, y, t) => (noise(x * 0.028 + seed, y * 0.13) * Math.sin(Math.PI * t) * amount > 0.45 + dither(x, y) * 0.28 ? c : null));
const torch = (p, x, y, r = 34) => {
  p.rect(x - 1, y, 3, 9, R.wood[2]).rect(x - 2, y - 1, 5, 2, R.brass[2]);
  p.ell(x, y - 5, 2.4, 4.4, R.fire).ell(x, y - 4, 1.3, 2.4, [R.fire[4]]);
  return p.glow(x, y - 3, r, '#ff8a30', 0.55);
};
const lighthouse = (p, x, base, h, k, flame) => {
  p.poly([[x - 4 * k, base - h], [x + 4 * k, base - h], [x + 7 * k, base], [x - 7 * k, base]], R.stone, { light: -0.15 });
  for (const t of [0.3, 0.62]) p.rect(x - (4 + 3 * t) * k, base - h * (1 - t), (8 + 6 * t) * k, 3 * k, R.crimson[1]);
  p.rect(x - 6 * k, base - h - k, 12 * k, 2 * k, R.soot[2]).rect(x - 4 * k, base - h - 7 * k, 8 * k, 6 * k, flame ? R.fire[4] : R.soot[0]);
  p.poly([[x, base - h - 13 * k], [x + 6 * k, base - h - 7 * k], [x - 6 * k, base - h - 7 * k]], R.navy, { light: -0.1 });
  if (!flame) p.rect(x - k, base - h - 4 * k, 2 * k, 2 * k, R.fire[2]);
};
const tufts = (p, y0, ramp, n, seed) => {
  for (let i = 0; i < n; i++) {
    const y = y0 + rand(i, seed) * (p.h - y0);
    const x = rand(seed, i) * p.w;
    const k = 1 + ((y - y0) / (p.h - y0)) * 3;
    p.line(x, y, x - k * 0.6, y - k * 1.6, ramp[3]).line(x + 1, y, x + 1 + k * 0.6, y - k * 1.3, ramp[2]);
  }
};
const SKY = ['#070a14', '#0c1322', '#142036', '#1f3148', '#2f4658'];
const LAND = ['#0c1413', '#131f1b', '#1d2f25', '#2a4131', '#3b553c'];

const SCENES = {
  plain(p) {
    fill(p, 0, 120, (x, y, t) => shade(SKY, 0.12 + t * 0.7 + (noise(x * 0.03, y * 0.09) - 0.5) * 0.4, x, y));
    p.ell(158, 24, 9, 9, R.mist, { light: 0.1 }).glow(158, 24, 40, '#8fb0b8', 0.3);
    haze(p, 18, 60, 3, SKY[4], 0.9);
    ridge(p, 84, 30, 2, 0.02, ['#0d1724', '#142233', '#1c2e40'], 0.6);
    lighthouse(p, 48, 80, 30, 0.8, false); p.glow(48, 48, 16, '#ff8a30', 0.35);
    ridge(p, 96, 16, 7, 0.035, ['#0a1416', '#10201f', '#182d29'], 0.6);
    fill(p, 92, 220, (x, y, t) => shade(LAND, 0.62 - t * 0.38 + (noise(x * 0.05 * (1.4 - t), y * 0.16) - 0.5) * 0.55, x, y));
    fill(p, 94, 220, (x, y, t) => (Math.abs(x - 108 - Math.sin(t * 3) * 14) < 8 + t * 34 + noise(x * 0.1, y * 0.2) * 8 ? shade(['#1a1a1c', '#272425', '#383230', '#4a413a'], 0.55 - t * 0.25 + (noise(x * 0.12, y * 0.3) - 0.5) * 0.5, x, y) : null));
    tufts(p, 96, LAND, 90, 5);
    haze(p, 78, 112, 11, '#3a5260', 0.95);
  },
  forest(p) {
    fill(p, 0, 130, (x, y, t) => shade(['#080e14', '#0d181c', '#142626', '#1d3631'], 0.25 + t * 0.6 + (noise(x * 0.05, y * 0.03) - 0.5) * 0.4, x, y));
    for (const [n, base, w, ramp, seed] of [[13, 104, 4, ['#0f1f22', '#152a2a'], 1], [9, 112, 7, ['#0a1619', '#112123', '#182d2b'], 2]]) for (let i = 0; i < n; i++) {
      const x = ((i + rand(i, seed) * 0.8) * p.w) / n;
      p.poly([[x, 0], [x + w, 0], [x + w * 1.3, base], [x - w * 0.4, base]], ramp, { light: -0.1 });
      p.line(x + w / 2, 30 + rand(seed, i) * 30, x + w / 2 + (i % 2 ? 14 : -14), 14 + rand(i, 3) * 20, ramp[1], 2);
    }
    haze(p, 44, 116, 6, '#24403f', 1.05);
    for (let i = 0; i < 26; i++) p.ell(rand(i, 8) * p.w, rand(8, i) * 20 - 4, 14, 9, ['#070d10', '#0c1718', '#13241f', '#1c3529'], { light: -0.15 });
    fill(p, 106, 220, (x, y, t) => shade(['#0a1110', '#111c17', '#1a2c20', '#27402b'], 0.6 - t * 0.35 + (noise(x * 0.07, y * 0.15) - 0.5) * 0.7, x, y));
    for (const [x0, y0, x1, y1] of [[0, 128, 40, 118], [20, 160, 74, 150], [200, 138, 150, 126], [196, 190, 140, 178]]) p.line(x0, y0, x1, y1, [R.wood[0], R.wood[1], R.wood[1]], 3);
    tufts(p, 110, ['#0a1110', '#111c17', '#1f3526', '#2f4c33'], 80, 9);
    for (const [x, y] of [[18, 120], [182, 116], [36, 194]]) p.line(x, y, x, y + 4, R.bone[1]).ell(x, y, 3, 1.8, R.plum).glow(x, y, 12, '#5f9a9a', 0.25);
    p.line(100, 0, 100, 34, R.wood[1]).rect(96, 34, 9, 9, R.brass[1]).rect(98, 36, 5, 6, R.fire[3]).rect(99, 37, 3, 4, R.fire[4]).glow(100, 39, 50, '#ff8a30', 0.45);
    haze(p, 96, 130, 14, '#2c4a48', 0.95);
  },
  tower(p) {
    fill(p, 0, 112, (x, y) => {
      const row = Math.floor(y / 11);
      const bx = x + (row % 2) * 11;
      if (y % 11 === 0 || bx % 22 === 0) return '#0c0d16';
      return shade(['#11121c', '#1b1d2a', '#282b3a', '#373b4b'], 0.5 + (rand(Math.floor(bx / 22), row) - 0.5) * 0.5 + (y % 11 === 1 ? 0.15 : 0) - y * 0.0016, x, y, 0.4);
    });
    for (const x of [100]) {
      p.ell(x, 44, 16, 16, ['#0a0b12']).rect(x - 16, 44, 33, 44, '#0a0b12').ell(x, 45, 13, 13, SKY, { light: -0.1 }).rect(x - 13, 45, 27, 41, SKY[2]);
      fill(p, 46, 86, (i, j) => (Math.abs(i - x) < 13 && noise(i * 0.08, j * 0.12) > 0.52 ? SKY[3] : null));
      p.rect(x, 32, 1, 54, '#0a0b12').rect(x - 13, 58, 27, 1, '#0a0b12');
    }
    for (const x of [28, 172]) p.rect(x - 9, 0, 18, 112, R.stone[1]).rect(x - 9, 0, 3, 112, R.stone[2]).rect(x + 6, 0, 3, 112, R.stone[0]).rect(x - 12, 104, 24, 8, R.stone[2]);
    fill(p, 112, 220, (x, y, t) => {
      const d = 1 / (0.24 + t);
      const u = (x - 100) * d * 0.05;
      const v = d * 5;
      const edge = Math.abs(u - Math.round(u)) < 0.035 * d ** 0.5 || Math.abs(v - Math.round(v)) < 0.05;
      return edge ? '#0f1019' : shade(['#14151f', '#1f212d', '#2c2f3d', '#3b3f4e'], 0.62 - t * 0.3 + (rand(Math.round(u + 0.5), Math.round(v + 0.5)) - 0.5) * 0.35, x, y, 0.4);
    });
    torch(p, 58, 52); torch(p, 142, 52);
    haze(p, 98, 136, 21, '#333a52', 0.9);
  },
};
export function backdrop(id) {
  const p = new Pix(200, 220);
  (SCENES[id] ?? SCENES.plain)(p);
  return p;
}

// lit: 火が戻った後（エンディング）
export function vista(lit) {
  const p = new Pix(180, 320);
  const sky = lit ? ['#0c1426', '#1a2742', '#3a3f5a', '#7a5a58', '#c98a52'] : SKY;
  fill(p, 0, 214, (x, y, t) => shade(sky, 0.05 + t * (lit ? 0.92 : 0.7) + (noise(x * 0.025, y * 0.07) - 0.5) * 0.35, x, y));
  for (let i = 0; i < (lit ? 26 : 12); i++) p.set(rand(i, 1) * 180, rand(1, i) * 90, R.mist[3]);
  if (!lit) { haze(p, 40, 110, 2, SKY[3], 0.95); haze(p, 100, 190, 8, SKY[4], 0.9); }
  ridge(p, 200, 34, 12, 0.02, lit ? ['#1a2136', '#262c42', '#39394c'] : ['#0a1220', '#101b2c', '#172637'], 0.6);
  p.poly([[96, 214], [112, 176], [150, 168], [180, 178], [180, 226], [90, 226]], ['#0a0f16', '#111920', '#1a262b'], { light: -0.05 });
  if (lit) { // 灯台から伸びる光
    for (let x = 0; x < 180; x++) for (let y = 40; y < 150; y++) {
      const d = 136 - x;
      if (d > 4 && Math.abs(y - 96 + d * 0.12) < d * 0.13 && dither(x, y) + 0.5 < 0.62 - d * 0.003) p.set(x, y, d < 60 ? '#ffe0a0' : '#c99a68');
    }
  }
  lighthouse(p, 136, 176, 70, 1.5, lit);
  p.glow(136, 96, lit ? 70 : 26, '#ff9a3c', lit ? 0.7 : 0.4);
  fill(p, 214, 320, (x, y, t) => shade(lit ? ['#0e1a2c', '#1b2c42', '#3a4456', '#8a6a58'] : ['#080f1a', '#0e1a2a', '#16283a', '#22394a'], 0.62 - t * 0.5 + (noise(x * 0.05, y * 0.35) - 0.5) * 0.6, x, y));
  // 岸辺の町。明かりのついた窓が、火の戻り具合を表す
  for (let i = 0; i < 9; i++) {
    const x = 2 + i * 11 + rand(i, 4) * 4;
    const h = 9 + rand(4, i) * 10;
    p.rect(x, 222 - h, 11, h, R.soot[0]).poly([[x + 5, 222 - h - 7], [x + 13, 222 - h], [x - 2, 222 - h]], R.navy, { light: -0.3 });
    if (lit || i === 2 || i === 6) { p.rect(x + 4, 222 - h + 4, 3, 3, R.fire[3]); p.glow(x + 5, 222 - h + 5, 12, '#ff9a3c', 0.5); p.rect(x + 4, 230 + (i % 3) * 3, 3, 1, R.fire[1]); }
  }
  p.rect(0, 221, 104, 4, '#0a0d14');
  if (!lit) { haze(p, 186, 240, 5, '#2c4252', 1); haze(p, 236, 320, 9, '#1c2f40', 0.9); }
  return p;
}
