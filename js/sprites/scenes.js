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
  coast(p) {
    const sea = ['#0b1626', '#13263c', '#1d3a52', '#2e5870'];
    const sand = ['#1d1e26', '#2d2d38', '#413f49', '#565158'];
    fill(p, 0, 74, (x, y, t) => shade(SKY, 0.1 + t * 0.75 + (noise(x * 0.025, y * 0.1) - 0.5) * 0.45, x, y));
    haze(p, 14, 66, 4, SKY[4], 1);
    fill(p, 72, 122, (x, y, t) => (noise(x * 0.05 + y, y * 0.9) > 0.78 - t * 0.1 ? sea[3] : shade(sea, 0.62 - t * 0.2 + (noise(x * 0.06, y * 0.5) - 0.5) * 0.6, x, y)));
    // 沖の礼拝堂と、傾いた船
    p.poly([[36, 74], [38, 50], [44, 38], [50, 50], [52, 74]], ['#0f1a28', '#17283a', '#22384a']).rect(43, 54, 3, 7, '#7fd0c8').glow(44, 57, 18, '#5fc4c4', 0.4);
    p.poly([[132, 92], [176, 84], [170, 98], [140, 102]], R.wood, { light: -0.2 }).line(156, 90, 148, 48, R.wood[1], 2).line(150, 60, 170, 66, R.wood[1]).poly([[150, 58], [168, 65], [160, 80]], R.soot, { light: 0.1 });
    fill(p, 108, 220, (x, y, t) => { const edge = 8 + noise(x * 0.04, 3) * 10; if (y < 108 + edge) return y > 105 + edge ? R.mist[3] : null; return shade(sand, 0.62 - t * 0.35 + (noise(x * 0.05, y * 0.18) - 0.5) * 0.6, x, y); });
    for (let i = 0; i < 26; i++) { const [x, y] = [rand(i, 2) * 200, 130 + rand(2, i) * 86]; p.rect(x, y, 2 + (i % 3), 1, i % 4 ? sand[3] : R.ivory[2]); }
    for (const [x, y] of [[14, 150], [186, 142], [24, 206]]) p.ell(x, y, 13, 8, ['#141a24', '#222b38', '#34404e', '#4b5a66']);
    p.line(178, 134, 178, 100, R.wood[1], 2).rect(173, 92, 11, 10, R.brass[1]).rect(175, 94, 7, 7, R.fire[2]).rect(177, 96, 3, 4, R.fire[4]).glow(178, 97, 42, '#ff8a30', 0.5);
    haze(p, 66, 112, 17, '#3d5868', 0.95);
  },
  chapel(p) {
    const wall = ['#0a141c', '#11222e', '#1b3442', '#2a4a58'];
    fill(p, 0, 112, (x, y) => { const row = Math.floor(y / 12); const bx = x + (row % 2) * 12; return y % 12 === 0 || bx % 24 === 0 ? '#081018' : shade(wall, 0.5 + (rand(Math.floor(bx / 24), row) - 0.5) * 0.4 - y * 0.001, x, y, 0.4); });
    // 色ガラスの窓。水の光が差しこむ
    for (const x of [58, 100, 142]) {
      p.ell(x, 30, 12, 14, ['#081018']).rect(x - 12, 30, 25, 46, '#081018');
      const glass = ['#1f5a68', '#2f7580', '#40306b', '#64441d'];
      fill(p, 18, 74, (i, j) => (Math.abs(i - x) < 10 && (j > 30 || Math.hypot(i - x, j - 30) < 10) && (i - x) % 7 && j % 9 ? shade([glass[(Math.floor((i + 40) / 7) + Math.floor(j / 9)) % 4], '#62aeb0'], 0.3 + (noise(i * 0.2, j * 0.2) - 0.5) * 0.6, i, j) : null));
      p.glow(x, 46, 34, '#4fb0b0', 0.35);
    }
    for (const x of [24, 176]) p.rect(x - 9, 0, 18, 114, wall[2]).rect(x - 9, 0, 3, 114, wall[3]).rect(x + 6, 0, 3, 114, wall[0]).rect(x - 12, 106, 24, 8, wall[3]).poly([[x - 9, 40], [x - 4, 44], [x - 7, 104], [x - 10, 100]], R.moss);
    fill(p, 112, 220, (x, y, t) => { const w = noise(x * 0.05 * (1.5 - t), y * 0.22); return w > 0.66 ? '#4a8a90' : shade(['#0a1a24', '#122c38', '#1c4250', '#2a5c66'], 0.66 - t * 0.35 + (w - 0.5) * 0.7, x, y); });
    // 水に沈みかけた長椅子
    for (const [x, y, w] of [[8, 134, 46], [150, 132, 46], [0, 168, 40], [164, 170, 40]]) p.rect(x, y, w, 5, R.wood[2]).rect(x, y, w, 1, R.wood[3]).rect(x, y + 5, w, 5, R.wood[0]);
    for (const [x, y] of [[44, 106], [156, 106]]) p.rect(x - 2, y - 12, 4, 14, R.ivory[2]).ell(x, y - 16, 2, 4, ['#2f7ca0', '#6cc4d0', '#d8fff8']).glow(x, y - 15, 26, '#4fb0b0', 0.5);
    haze(p, 98, 140, 9, '#2f5a64', 0.9);
  },
  valley(p) {
    const dusk = ['#0d0a10', '#1a1218', '#2c1c20', '#43292a', '#5e3a32'];
    fill(p, 0, 120, (x, y, t) => shade(dusk, 0.1 + t * 0.72 + (noise(x * 0.03, y * 0.09) - 0.5) * 0.45, x, y));
    haze(p, 10, 70, 6, '#2a2026', 1.05);
    ridge(p, 88, 44, 5, 0.022, ['#150f15', '#1f171d', '#2b2127'], 0.6);
    // 遠くの煙突と火
    for (const [x, h] of [[142, 30], [154, 22], [163, 34]]) p.rect(x, 84 - h, 5, h + 6, R.soot[1]).rect(x, 84 - h, 1, h + 6, R.soot[2]).glow(x + 2, 84 - h, 12, '#ff6a2a', 0.45);
    ridge(p, 104, 22, 13, 0.04, ['#120e12', '#1c161a', '#282024'], 0.6);
    fill(p, 100, 220, (x, y, t) => shade(['#141116', '#201b20', '#302829', '#443836'], 0.6 - t * 0.35 + (noise(x * 0.055 * (1.4 - t), y * 0.17) - 0.5) * 0.65, x, y));
    for (const x of [92, 116]) p.line(x, 102, x + (x - 104) * 5, 219, [R.steel[1], R.steel[2]], 2);
    for (let i = 0; i < 9; i++) { const t = i / 9; const y = 104 + t * t * 116; const w = 16 + t * t * 110; p.rect(104 - w / 2, y, w, 1 + t * 4, R.wood[1]); }
    for (const [x, y, k] of [[14, 134, 1], [188, 126, -1]]) p.line(x, y, x, y - 46, R.soot[2], 3).line(x, y - 28, x + 16 * k, y - 44, R.soot[2], 2).line(x, y - 36, x - 9 * k, y - 50, R.soot[2]);
    for (const [x, y] of [[34, 176], [170, 184], [8, 204]]) p.ell(x, y, 12, 7, ['#141118', '#221d25', '#352d35', '#4d4248']);
    for (let i = 0; i < 22; i++) p.set(rand(i, 6) * 200, 20 + rand(6, i) * 150, i % 3 ? R.soot[3] : R.fire[2]);
    haze(p, 86, 120, 19, '#40302f', 0.95);
  },
  mine(p) {
    const rock = ['#100b0d', '#1d1416', '#2d2020', '#41302b'];
    fill(p, 0, 114, (x, y) => shade(rock, 0.5 - y * 0.0012 + (noise(x * 0.07, y * 0.09) - 0.5) * 0.9, x, y, 0.4));
    // 坑道の奥と、支えの木枠
    p.ell(100, 70, 34, 40, ['#0a0608']).rect(66, 70, 69, 44, '#0a0608').ell(100, 92, 20, 16, ['#2a0f0c', '#5f1a18', '#a8371d'], { light: -0.2 }).glow(100, 92, 44, '#ff5a20', 0.55);
    for (const [x, w, y] of [[42, 9, 14], [149, 9, 14]]) p.rect(x, y, w, 100, R.wood[1]).rect(x, y, 2, 100, R.wood[2]).rect(x + w - 2, y, 2, 100, R.wood[0]);
    p.rect(34, 14, 132, 10, R.wood[2]).rect(34, 14, 132, 2, R.wood[3]).rect(34, 22, 132, 2, R.wood[0]).line(51, 40, 64, 24, R.wood[1], 4).line(148, 40, 136, 24, R.wood[1], 4);
    fill(p, 112, 220, (x, y, t) => shade(rock, 0.62 - t * 0.3 + (noise(x * 0.06, y * 0.16) - 0.5) * 0.7, x, y));
    for (const x of [90, 110]) p.line(x, 112, x + (x - 100) * 6, 219, [R.steel[1], R.steel[2], R.steel[3]], 2);
    for (let i = 0; i < 9; i++) { const t = i / 9; const y = 115 + t * t * 105; const w = 28 + t * t * 130; p.rect(100 - w / 2, y, w, 2 + t * 4, R.wood[1]).rect(100 - w / 2, y, w, 1, R.wood[2]); }
    fill(p, 150, 220, (x, y) => (Math.abs(x - 6 - noise(y * 0.08, 2) * 12) < 5 || Math.abs(x - 192 + noise(y * 0.07, 5) * 12) < 5 ? shade(LAVA, 0.6 + (noise(x * 0.2, y * 0.2) - 0.5) * 0.8, x, y) : null));
    p.glow(8, 190, 36, '#ff5a20', 0.4).glow(192, 190, 36, '#ff5a20', 0.4); torch(p, 24, 62, 38); torch(p, 176, 62, 38);
    for (let i = 0; i < 16; i++) p.rect(rand(i, 3) * 200, rand(3, i) * 108, 1, 1, i % 2 ? R.brass[3] : R.fire[2]);
    haze(p, 98, 130, 23, '#3a2a28', 0.9);
  },
};
const LAVA = ['#4a1510', '#8c2c16', '#cf5a1f', '#f5a63c'];
export function backdrop(id) {
  const p = new Pix(200, 220);
  (SCENES[id] ?? SCENES.plain)(p);
  return p;
}

// タイトル（0）と、章の終わり（1〜3）の一枚絵
export function vista(chapter) {
  const lit = chapter > 0;
  if (chapter === 3) return valleyDawn();
  const p = new Pix(180, 320);
  const sky = chapter === 2 ? ['#0a1626', '#143048', '#2a5668', '#5e8a8c', '#c8b890'] : lit ? ['#0c1426', '#1a2742', '#3a3f5a', '#7a5a58', '#c98a52'] : SKY;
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
  if (chapter === 2) for (const [x, y, k] of [[120, 246, 1], [150, 270, 1.4]]) { // 港へ帰ってくる船
    p.poly([[x - 14 * k, y], [x + 14 * k, y], [x + 9 * k, y + 6 * k], [x - 9 * k, y + 6 * k]], R.wood).line(x, y, x, y - 20 * k, R.wood[2]).poly([[x + 1, y - 19 * k], [x + 11 * k, y - 4 * k], [x + 1, y - 4 * k]], R.ivory);
    p.rect(x - 8 * k, y - 4, 3, 3, R.fire[4]).glow(x - 7 * k, y - 2, 16, '#ff9a3c', 0.6);
  }
  if (!lit) { haze(p, 186, 240, 5, '#2c4252', 1); haze(p, 236, 320, 9, '#1c2f40', 0.9); }
  return p;
}

// 煤の晴れた谷。町の灯と、北の空の光
function valleyDawn() {
  const p = new Pix(180, 320);
  fill(p, 0, 220, (x, y, t) => shade(['#0a0e1c', '#141c34', '#26304a', '#43455a', '#6a5a62'], 0.04 + t * 0.85 + (noise(x * 0.025, y * 0.07) - 0.5) * 0.3, x, y));
  for (let i = 0; i < 60; i++) p.set(rand(i, 1) * 180, rand(1, i) * 130, i % 4 ? R.mist[3] : '#fff4d0');
  p.glow(42, 176, 60, '#c8e0f0', 0.5);
  ridge(p, 206, 62, 3, 0.022, ['#151a2a', '#1f2536', '#2c3144'], 0.6);
  ridge(p, 236, 40, 9, 0.03, ['#14111a', '#211c26', '#302830'], 0.6);
  fill(p, 232, 320, (x, y, t) => shade(['#120f16', '#1d181f', '#2c2429', '#403434'], 0.6 - t * 0.4 + (noise(x * 0.06, y * 0.2) - 0.5) * 0.6, x, y));
  for (const [x, h] of [[128, 44], [144, 32], [158, 50]]) p.rect(x, 238 - h, 7, h + 4, R.stone[1]).rect(x, 238 - h, 2, h + 4, R.stone[2]);
  for (let i = 0; i < 10; i++) {
    const x = 8 + i * 17 + rand(i, 4) * 5;
    const h = 11 + rand(4, i) * 9;
    p.rect(x, 252 - h + (i % 3) * 5, 13, h, R.soot[1]).poly([[x + 6, 244 - h + (i % 3) * 5], [x + 15, 253 - h + (i % 3) * 5], [x - 2, 253 - h + (i % 3) * 5]], R.navy, { light: -0.2 });
    p.rect(x + 5, 257 - h + (i % 3) * 5, 3, 3, R.fire[3]).glow(x + 6, 258 - h + (i % 3) * 5, 13, '#ff9a3c', 0.55);
  }
  // 北を見上げる四人
  for (const [i, c] of [R.crimson, R.steel, R.teal, R.plum].entries()) p.ell(66 + i * 14, 254, 3.2, 3.4, R.soot, { light: 0.2 }).poly([[63 + i * 14, 258], [69 + i * 14, 258], [70 + i * 14, 270], [62 + i * 14, 270]], c, { light: -0.15 });
  return p;
}
