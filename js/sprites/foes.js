// 敵の絵。右（味方のほう）を向く。
import { INK, Pix, R, noise } from './pixel.js';

const eyes = (p, list, c = R.fire[3]) => { for (const [x, y] of list) p.rect(x, y, 2, 2, c).set(x + 1, y, R.fire[4]); };

const DRAW = {
  // 白い餅のようなもの。割れ目の奥で煤がにじむ
  puru(p) {
    p.ell(20, 26, 15, 11.5, R.mist).ell(9, 34, 5, 3, R.mist, { light: -0.2 }).ell(31, 34, 5, 3, R.mist, { light: -0.25 });
    p.poly([[19, 15], [21, 15], [23, 8], [20, 5]], R.moss).ell(15, 9, 5, 2.6, R.moss, { light: 0.1 }).ell(26, 7, 5, 2.6, R.moss, { light: 0.05 });
    p.ell(20, 25, 2.2, 3.4, [INK]).ell(30, 25, 2, 3.2, [INK]).set(20, 23, R.mist[4]).set(30, 23, R.mist[4]);
    p.line(23, 31, 28, 31, INK).line(24, 32, 25, 33, INK).line(8, 21, 11, 25, R.mist[1]).line(11, 25, 10, 28, R.mist[1]);
  },
  toge(p) {
    for (let i = 0; i < 17; i++) {
      const a = 2.35 + (i / 16) * 4.4;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const r = i % 2 ? 17.5 : 15;
      p.poly([[19 + c * r, 22 + s * r], [19 + Math.cos(a - 0.2) * 10, 22 + Math.sin(a - 0.2) * 10], [19 + Math.cos(a + 0.2) * 10, 22 + Math.sin(a + 0.2) * 10]], R.wood, { light: s < 0 ? 0.25 : -0.05 });
    }
    p.ell(19, 23, 11.5, 11, R.wood).ell(25, 26, 7.5, 7, R.bone);
    p.line(21, 21, 25, 23, INK).line(28, 23, 31, 21, INK).rect(23, 24, 2, 3, INK).rect(28, 24, 2, 3, INK).set(24, 24, R.fire[3]).set(29, 24, R.fire[3]);
    p.ell(32, 28, 1.8, 1.6, [INK]).line(26, 31, 30, 31, INK).rect(12, 34, 5, 3, R.wood[1]).rect(23, 34, 5, 3, R.wood[1]);
  },
  crow(p) {
    p.poly([[18, 17], [3, 5], [6, 13], [1, 14], [7, 19], [4, 23], [14, 26]], R.soot, { light: 0.05 });
    p.poly([[20, 16], [25, 2], [28, 9], [33, 6], [30, 15], [26, 21]], R.soot, { light: 0.1 });
    p.ell(20, 23, 9, 7.5, R.soot).poly([[12, 25], [4, 31], [6, 34], [15, 30]], R.soot, { light: -0.15 });
    p.ell(28, 17, 5.5, 5, R.soot, { light: 0.1 }).poly([[32, 15], [39, 18], [32, 20]], R.brass);
    eyes(p, [[29, 15]]);
    p.line(18, 30, 17, 35, R.brass[1]).line(23, 30, 24, 35, R.brass[1]).line(15, 35, 19, 35, R.brass[1]).line(22, 35, 26, 35, R.brass[1]);
    p.dots([[8, 8], [11, 14], [27, 7], [10, 28], [16, 20]], R.soot[3]);
  },
  moth(p) {
    p.poly([[18, 19], [4, 3], [1, 15], [6, 22]], R.navy, { light: 0.2 }).poly([[22, 19], [35, 3], [39, 15], [34, 22]], R.navy, { light: 0.2 });
    p.poly([[18, 21], [5, 24], [8, 35], [16, 30]], R.violet, { light: 0.1 }).poly([[22, 21], [35, 24], [32, 35], [24, 30]], R.violet, { light: 0.1 });
    for (const x of [8, 32]) p.ell(x, 13, 3.6, 4, R.mist).ell(x, 13, 1.8, 2.2, [INK]).set(x, 12, R.fire[3]);
    for (const x of [11, 29]) p.ell(x, 28, 2, 2.2, R.mist, { light: -0.2 });
    p.ell(20, 24, 4, 9, R.bone, { light: -0.15 }).ell(20, 14, 4.5, 4, R.bone);
    for (const y of [22, 25, 28]) p.line(17, y, 23, y, R.bone[0]);
    p.line(18, 11, 13, 4, R.bone[2]).line(22, 11, 27, 4, R.bone[2]).rect(18, 14, 2, 2, INK).rect(22, 14, 2, 2, INK);
  },
  mush(p) {
    p.poly([[13, 21], [27, 21], [30, 36], [10, 36]], R.bone, { light: -0.05 });
    p.ell(20, 17, 17, 13, R.plum, { only: (x, y) => y < 21 }).rect(4, 20, 33, 2, R.plum[0]);
    p.ell(11, 13, 3.4, 2.6, R.bone).ell(23, 8, 4, 2.4, R.bone).ell(31, 15, 2.6, 2.2, R.bone, { light: -0.1 });
    p.line(17, 25, 20, 26, INK).line(25, 26, 28, 25, INK).rect(18, 27, 2, 3, INK).rect(25, 27, 2, 3, INK).set(19, 27, R.fire[3]).set(26, 27, R.fire[3]);
    p.line(20, 33, 25, 32, INK).ell(9, 34, 3, 2.5, R.bone, { light: -0.2 }).ell(32, 34, 3, 2.5, R.bone, { light: -0.2 });
    p.dots([[4, 27], [7, 30], [35, 26], [33, 30], [2, 32]], R.plum[3]);
  },
  jelly(p) {
    for (let i = 0; i < 7; i++) for (let y = 21; y < 38 - (i % 3) * 2; y++) p.rect(9 + i * 3.6 + Math.sin(y * 0.55 + i) * 1.7, y, i % 2 ? 1 : 2, 1, R.mist[y > 31 ? 1 : 2]);
    p.ell(20, 16, 15, 12.5, R.mist, { only: (x, y) => y < 23 });
    p.ell(21, 17, 7, 5.5, R.teal, { light: 0.3 }).ell(22, 17, 2.6, 2.6, R.mist, { light: 0.4 });
    for (let x = 6; x < 35; x += 4) p.rect(x, 22, 3, 2, R.mist[1]);
    p.line(9, 11, 13, 7, R.mist[4]).line(8, 14, 8, 15, R.mist[4]).rect(18, 19, 2, 2, INK).rect(27, 19, 2, 2, INK);
  },
  armor(p) {
    p.poly([[10, 16], [28, 16], [32, 36], [5, 36]], R.navy, { light: -0.15 });
    p.poly([[13, 16], [27, 16], [25, 27], [15, 27]], R.steel, { light: -0.1 }).line(20, 17, 20, 26, R.steel[0]);
    p.poly([[14, 27], [19, 27], [18, 37], [12, 37]], R.steel, { light: -0.2 }).poly([[21, 27], [26, 27], [28, 37], [22, 37]], R.steel, { light: -0.25 });
    p.ell(10, 18, 5, 4.4, R.steel).ell(30, 18, 5, 4.4, R.steel, { light: -0.1 });
    p.ell(21, 9, 6.5, 7, R.steel).rect(17, 9, 11, 3, INK).rect(22, 12, 1, 4, INK).poly([[19, 4], [22, 4], [16, 0], [11, 1]], R.crimson);
    eyes(p, [[20, 10], [25, 10]]);
    p.line(34, 24, 38, 5, [R.steel[2], R.steel[3], R.steel[4]], 2).line(31, 23, 37, 25, R.brass[2]).rect(32, 24, 3, 4, R.steel[2]);
    p.dots([[9, 33], [14, 31], [27, 33]], R.navy[3]);
  },
  slate(p) {
    p.poly([[9, 6], [15, 1], [27, 2], [32, 7], [33, 35], [7, 35]], R.stone);
    p.poly([[13, 9], [27, 9], [28, 27], [12, 27]], R.navy, { light: 0.05 }).line(13, 9, 27, 9, R.stone[4]).line(12, 27, 28, 27, R.stone[1]);
    p.ell(21, 18, 5.5, 7, R.mist, { light: -0.15 }).rect(18, 16, 2, 3, INK).rect(24, 16, 2, 3, INK).line(20, 23, 24, 23, INK);
    p.line(14, 24, 24, 11, R.mist[3]).line(27, 3, 24, 7, INK).line(24, 7, 27, 10, INK).line(8, 30, 13, 31, INK);
    p.ell(9, 34, 6, 3, R.moss).ell(31, 34, 6, 3.4, R.moss, { light: -0.1 }).ell(12, 5, 4, 2, R.moss);
  },
  wisp(p) {
    const flame = (cx, base, w, h, ramp, light) => {
      for (let y = 0; y < h; y++) {
        const k = y / h;
        const half = w * (k < 0.28 ? Math.sqrt(1 - ((0.28 - k) / 0.31) ** 2) : (1 - (k - 0.28) / 0.72) ** 1.15);
        const c = cx + Math.sin(k * 5 + 0.7) * w * 0.45 * k;
        for (let x = Math.round(c - half); x <= c + half; x++) p.set(x, base - y, ramp[Math.min(ramp.length - 1, Math.max(0, Math.round((1 - Math.abs(x - c) / (half + 1)) * light)))]);
      }
    };
    flame(20, 37, 15, 36, R.fire, 1.4); flame(20, 36, 11, 26, R.fire, 2.6); flame(20, 35, 7.5, 16, R.fire, 4);
    p.ell(17, 25, 2, 3, [INK]).ell(25, 25, 2, 3, [INK]).line(19, 31, 23, 31, R.fire[0]);
    p.dots([[6, 14], [34, 10], [31, 5], [9, 8], [36, 20]], R.fire[2]);
  },
  golem(p) {
    p.ell(16, 44, 7, 8, R.stone, { light: -0.15 }).ell(38, 44, 7.5, 8, R.stone, { light: -0.2 });
    p.ell(27, 27, 17, 14.5, R.stone).ell(27, 37, 12, 7, R.stone, { light: -0.15 });
    p.ell(7, 23, 7, 7, R.stone, { light: 0.05 }).ell(6, 36, 6, 8.5, R.stone, { light: -0.05 });
    p.ell(48, 24, 7, 7, R.stone, { light: -0.05 }).ell(49, 37, 6.5, 9, R.stone, { light: -0.1 });
    p.ell(31, 13, 9, 8, R.stone, { light: 0.08 }).rect(26, 12, 14, 4, INK);
    eyes(p, [[29, 13], [36, 13]]);
    p.ell(24, 6, 10, 4, R.moss).ell(9, 17, 7, 3.4, R.moss, { light: 0.05 }).ell(47, 18, 6, 3, R.moss).ell(20, 17, 5, 2, R.moss, { light: -0.1 });
    p.ell(29, 29, 4.6, 4.6, [INK]).ell(29, 29, 3, 3, R.fire, { light: 0.2 });
    p.line(13, 26, 19, 32, INK).line(19, 32, 17, 37, INK).line(38, 22, 42, 28, INK).line(36, 35, 40, 39, INK).line(5, 20, 9, 26, INK);
    p.line(33, 5, 36, 0, R.moss[3]).dots([[37, 0], [35, 1], [38, 1]], R.moss[4]);
  },
  nox(p) {
    // 霧をまとった外套
    for (let y = 14; y < 78; y++) {
      const half = 13 + (y - 14) * 0.36 + noise(y * 0.24, 3) * 6;
      const half2 = 11 + (y - 14) * 0.34 + noise(y * 0.24, 9) * 6;
      for (let x = Math.round(39 - half); x <= 39 + half2; x++) {
        const v = 0.5 - (x - 39) * 0.011 - (y - 14) * 0.004 + (noise(x * 0.16, y * 0.09) - 0.5) * 0.75;
        if (y > 66 && noise(x * 0.42, 1) * 13 < y - 65) continue;
        p.set(x, y, R.violet[Math.max(0, Math.min(3, Math.floor(v * 4)))]);
      }
    }
    p.poly([[26, 20], [12, 1], [19, 24]], R.bone).poly([[51, 19], [63, 0], [58, 24]], R.bone, { light: -0.1 }).line(17, 9, 21, 9, R.bone[0]).line(19, 14, 23, 14, R.bone[0]).line(57, 9, 60, 9, R.bone[0]);
    p.ell(39, 23, 15, 14, R.violet, { light: 0.05 }).ell(42, 25, 11, 9.5, [INK]);
    p.poly([[34, 21], [41, 25], [34, 26]], R.fire, { light: 0.2 }).poly([[52, 20], [45, 25], [52, 26]], R.fire, { light: 0.2 }).set(37, 23, R.fire[4]).set(49, 23, R.fire[4]);
    // 腹の口。奪った火が燃えている
    p.ell(41, 52, 15, 11, [INK]).ell(41, 54, 11, 7.5, R.fire, { light: -0.05 }).ell(42, 55, 6, 4.5, R.fire, { light: 0.3 });
    for (let i = 0; i < 6; i++) { const x = 28 + i * 5; const lift = Math.abs(i - 2.5) * 1.3; p.poly([[x, 42 + lift], [x + 4, 42 + lift], [x + 2, 48 + lift]], R.bone).poly([[x, 63 - lift], [x + 4, 63 - lift], [x + 2, 57 - lift]], R.bone, { light: -0.1 }); }
    // 爪のある腕
    p.poly([[21, 36], [27, 42], [13, 56], [6, 52]], R.violet, { light: 0.1 }).poly([[56, 35], [61, 33], [75, 49], [69, 55]], R.violet, { light: 0.05 });
    for (const [x, y, d] of [[7, 53, -1], [10, 55, -0.4], [13, 56, 0.2], [68, 54, -0.2], [71, 53, 0.4], [74, 50, 1]]) p.line(x, y, x + d * 4, y + 9, [R.bone[3], R.bone[2], R.bone[1]], 2);
    for (const [x, y, r] of [[12, 73, 8], [27, 76, 7], [52, 76, 8], [68, 73, 7]]) p.ell(x, y, r, 3, R.mist, { light: -0.25 });
  },

  // ---- 第2章 ----
  gull(p) {
    p.poly([[17, 20], [2, 7], [4, 15], [1, 17], [6, 22], [13, 26]], R.mist, { light: -0.1 }).poly([[20, 18], [27, 3], [31, 8], [35, 6], [33, 15], [27, 23]], R.mist, { light: 0.05 });
    p.ell(20, 24, 9, 7, R.ivory).poly([[12, 26], [4, 30], [5, 34], [14, 31]], R.mist, { light: -0.15 });
    p.ell(28, 18, 5.4, 5, R.ivory, { light: 0.1 }).poly([[32, 17], [39, 21], [35, 22], [32, 21]], R.brass).rect(30, 17, 2, 2, INK).set(30, 17, R.crimson[3]);
    p.line(2, 8, 8, 14, R.soot[1]).line(28, 5, 32, 10, R.soot[1]).line(18, 30, 17, 36, R.brass[2]).line(23, 30, 24, 36, R.brass[2]).line(15, 36, 19, 36, R.brass[2]).line(22, 36, 26, 36, R.brass[2]);
    p.line(26, 14, 29, 13, R.soot[2]);
  },
  // 割れた灯籠をかぶったヤドカリ
  shell(p) {
    for (const [x, d] of [[12, -6], [17, -3], [25, 3]]) p.line(x, 30, x + d, 37, R.crimson[2], 2);
    p.poly([[5, 30], [7, 12], [13, 8], [22, 8], [26, 13], [27, 30]], R.stone).poly([[4, 13], [15, 2], [28, 13]], R.navy, { light: 0.05 }).rect(13, 1, 4, 3, R.brass[2]);
    p.rect(9, 15, 13, 11, INK).ell(15, 21, 4, 5, R.fire, { light: -0.15 }).line(15, 14, 15, 26, R.brass[1]).line(9, 20, 21, 20, R.brass[1]).line(7, 28, 12, 23, INK);
    p.ell(28, 28, 6, 5, R.crimson).ell(35, 25, 4.6, 5, R.crimson, { light: 0.1 }).poly([[33, 20], [38, 17], [38, 24]], R.crimson, { light: 0.1 }).line(35, 23, 38, 22, INK);
    p.line(28, 23, 27, 18, R.crimson[3]).line(31, 23, 32, 18, R.crimson[3]).rect(26, 16, 2, 2, R.fire[3]).rect(31, 16, 2, 2, R.fire[3]).ell(9, 11, 3, 1.6, R.moss);
  },
  kelp(p) {
    for (const [x, h, s, l] of [[9, 24, 0, -0.15], [30, 26, 2, -0.1], [15, 32, 4, 0], [25, 33, 1, 0.05], [20, 35, 3, 0.1]]) {
      for (let y = 0; y < h; y++) { const c = x + Math.sin(y * 0.28 + s) * 3; const w = 3.6 * (1 - y / h) + 1.2; for (let i = -w; i <= w; i++) p.set(c + i, 37 - y, R.moss[Math.max(0, Math.min(4, Math.round(2 + l * 5 - i * 0.45 + (y % 7 === 0 ? -1 : 0))))]); }
    }
    p.ell(20, 23, 6.5, 6, [INK]); eyes(p, [[17, 21], [23, 21]]); p.line(18, 27, 24, 27, R.moss[1]);
    p.ell(9, 17, 2.4, 2.4, R.brass).ell(31, 14, 2.4, 2.4, R.brass).ell(14, 8, 2, 2, R.brass).ell(20, 36, 14, 2.6, R.soot, { light: -0.1 });
  },
  drown(p) {
    p.line(34, 36, 37, 4, [R.wood[1], R.wood[2], R.wood[3]], 2).poly([[34, 1], [39, 2], [38, 12], [34, 11]], R.wood);
    p.poly([[11, 17], [28, 17], [31, 33], [26, 37], [22, 33], [17, 37], [13, 33], [8, 36]], R.navy, { light: 0.05 }).poly([[14, 17], [25, 17], [23, 27], [16, 27]], R.mist, { light: -0.2 });
    p.line(15, 20, 24, 20, R.navy[1]).line(15, 23, 24, 23, R.navy[1]);
    p.ell(20, 11, 7, 7, R.teal, { light: 0.05 }).rect(13, 6, 15, 2, R.soot[2]).ell(20, 5, 6.4, 3.4, R.soot, { light: 0.1 }).rect(17, 10, 3, 3, INK).rect(23, 10, 3, 3, INK).set(18, 11, R.mist[4]).set(24, 11, R.mist[4]).line(18, 16, 24, 15, INK);
    p.poly([[25, 18], [29, 18], [36, 25], [33, 28]], R.navy, { light: 0.15 }).rect(33, 24, 4, 3, R.teal[2]).line(9, 18, 6, 27, R.navy[3], 3);
    p.line(12, 9, 9, 19, R.moss[3]).line(14, 12, 12, 21, R.moss[2]).dots([[10, 29], [28, 31], [20, 34]], R.mist[3]);
  },
  // 花の形をした、とげだらけの生き物
  urchin(p) {
    for (let i = 0; i < 13; i++) {
      const a = Math.PI + (i / 12) * Math.PI;
      const r = i % 2 ? 17 : 20;
      p.poly([[20 + Math.cos(a) * r, 27 + Math.sin(a) * r * 1.15], [20 + Math.cos(a - 0.17) * 8, 28 + Math.sin(a - 0.17) * 8], [20 + Math.cos(a + 0.17) * 8, 28 + Math.sin(a + 0.17) * 8]], i % 2 ? R.violet : R.plum, { light: 0.15 });
    }
    p.ell(20, 28, 11, 8, R.violet).ell(21, 28, 6, 4.4, [INK]).ell(22, 28, 2.6, 3, R.fire, { light: 0.15 }).rect(22, 26, 1, 5, INK);
    p.ell(20, 35, 17, 2.8, R.moss).ell(8, 34, 6, 2, R.moss, { light: 0.1 });
  },
  bell(p) {
    p.poly([[13, 5], [26, 5], [28, 18], [33, 28], [6, 28], [11, 18]], R.brass, { light: -0.12 }).rect(4, 28, 32, 3, R.brass[1]).rect(4, 28, 32, 1, R.brass[3]);
    p.ell(19.5, 4, 4, 3, R.brass).ell(19.5, 4, 1.6, 1.4, [INK]).ell(20, 33, 3.4, 3.4, R.steel, { light: -0.1 });
    p.rect(14, 15, 4, 4, INK).rect(24, 15, 4, 4, INK).set(16, 16, '#7fd0c8').set(26, 16, '#7fd0c8').line(15, 23, 27, 23, INK).line(17, 22, 17, 24, INK).line(21, 22, 21, 24, INK).line(25, 22, 25, 24, INK);
    p.poly([[9, 18], [13, 17], [10, 31], [6, 34]], R.moss).poly([[29, 20], [32, 23], [34, 35], [31, 33]], R.moss, { light: -0.1 }).ell(12, 8, 2, 3, R.teal).line(24, 7, 26, 13, R.teal[2]);
  },
  veil(p) {
    for (let y = 4; y < 38; y++) {
      const half = 4 + (y - 4) * 0.36 + noise(y * 0.3, 5) * 3;
      for (let x = Math.round(20 - half); x <= 20 + half; x++) {
        if (y > 28 && noise(x * 0.5, 2) * 13 < y - 27) continue;
        const v = 0.85 - (y - 4) * 0.016 + (noise(x * 0.22, y * 0.12) - 0.5) * 0.7;
        p.set(x, y, R.mist[Math.max(0, Math.min(4, Math.floor(v * 5)))]);
      }
    }
    p.ell(21, 12, 5, 6, [INK]).rect(18, 11, 2, 3, '#a8e8e0').rect(23, 11, 2, 3, '#a8e8e0');
    p.poly([[26, 19], [30, 19], [39, 26], [36, 28]], R.mist, { light: 0.1 }).line(36, 27, 39, 31, R.mist[4]).line(38, 26, 39, 28, R.mist[3]).poly([[14, 20], [11, 20], [4, 29], [7, 30]], R.mist, { light: -0.1 });
    p.dots([[3, 14], [35, 8], [6, 7], [33, 34], [8, 36]], R.mist[3]);
  },
  candle(p) {
    p.poly([[13, 14], [27, 14], [29, 35], [11, 35]], R.ivory, { light: -0.05 }).ell(20, 14, 7, 2.4, R.ivory, { light: 0.2 }).rect(11, 18, 3, 9, R.ivory[2]).rect(26, 17, 3, 12, R.ivory[1]).ell(12, 28, 2.4, 3, R.ivory).ell(20, 36, 12, 2.6, R.brass);
    p.line(20, 13, 20, 9, INK).ell(20, 6, 3.4, 5.4, ['#173a5e', '#2f7ca0', '#6cc4d0', '#d8fff8'], { light: 0.15 });
    p.rect(16, 21, 3, 3, INK).rect(23, 21, 3, 3, INK).set(17, 22, '#6cc4d0').set(24, 22, '#6cc4d0').line(18, 29, 24, 29, INK).line(19, 28, 19, 28, INK);
    p.line(17, 24, 17, 26, '#6cc4d0').line(27, 25, 32, 29, R.ivory[2], 2).line(12, 25, 7, 29, R.ivory[1], 2);
  },
  // さびた錨を背負った大ガニ
  crab(p) {
    p.line(18, 6, 18, 24, R.steel[2], 3).line(12, 10, 25, 10, R.steel[3], 2).ell(19, 4, 3.4, 3.4, R.steel).ell(19, 4, 1.4, 1.4, [INK]);
    for (const [x, d] of [[13, -9], [19, -7], [40, 7], [46, 9]]) p.line(x, 38, x + d, 43, R.crimson[2], 3).line(x + d, 43, x + d * 1.3, 51, R.crimson[1], 2);
    p.ell(30, 32, 21, 13, R.crimson).ell(30, 37, 16, 7, R.wood, { light: 0.1 }).ell(24, 25, 9, 4, R.crimson, { light: 0.2 });
    p.ell(28, 28, 4.6, 4, [INK]).ell(28, 28.5, 2.6, 2.6, R.fire, { light: 0.25 });
    p.poly([[45, 30], [52, 24], [55, 28], [48, 35]], R.crimson).ell(55, 19, 8, 8.5, R.crimson, { light: 0.1 }).poly([[51, 15], [59, 5], [60, 17], [55, 19]], [INK]).poly([[57, 6], [62, 15], [59, 20], [57, 15]], R.crimson, { light: 0.2 });
    p.ell(8, 27, 7, 7, R.crimson, { light: -0.05 }).poly([[2, 20], [7, 14], [9, 24]], [INK]).line(10, 32, 15, 34, R.crimson[1], 3);
    p.line(36, 22, 38, 14, R.crimson[3], 2).line(43, 24, 47, 16, R.crimson[3], 2).ell(39, 12, 2.6, 2.6, R.fire, { light: 0.1 }).ell(48, 14, 2.6, 2.6, R.fire, { light: 0.1 }).set(40, 12, INK).set(49, 14, INK);
    for (let i = 0; i < 6; i++) p.ell(12 + i * 2.5, 21 + i * 2.6, 1.6, 1.2, R.steel);
    p.line(33, 41, 45, 40, INK).ell(16, 24, 4, 1.8, R.moss).dots([[22, 34], [35, 27], [42, 31], [38, 35]], R.crimson[3]);
  },
  // 灯を抱いた、水の歌い手
  uta(p) {
    for (let y = 12; y < 78; y++) {
      const half = 9 + (y - 12) * 0.33 + Math.sin(y * 0.24) * 3;
      for (let x = Math.round(38 - half); x <= 38 + half; x++) {
        if (y > 64 && noise(x * 0.35, 7) * 15 < y - 63) continue;
        const wave = Math.sin(x * 0.55 + Math.sin(y * 0.13) * 3);
        p.set(x, y, ['#0c1a2a', '#142c42', '#21485c', '#356e7a', '#5ea09c'][Math.max(0, Math.min(4, Math.floor(2 + wave * 1.2 - (x - 34) * 0.03 - (y - 12) * 0.012)))]);
      }
    }
    // 長い髪、顔、腕
    p.poly([[30, 34], [50, 34], [55, 66], [27, 66]], R.ivory, { light: -0.18 }).ell(40, 21, 12, 13, ['#142c42', '#21485c', '#356e7a']).ell(43, 23, 7.6, 8.6, R.mist, { light: 0.1 });
    p.line(39, 23, 42, 24, INK).line(46, 24, 49, 23, INK).line(40, 26, 40, 31, '#8fe0d0').line(48, 26, 48, 29, '#8fe0d0').ell(44.5, 29, 1.6, 2, [INK]);
    p.poly([[33, 15], [42, 11], [38, 24], [33, 36], [29, 40]], ['#21485c', '#356e7a', '#5ea09c']).dots([[36, 10], [42, 8], [48, 10]], R.ivory[3]).line(33, 12, 50, 12, R.brass[2]);
    p.rect(41, 43, 14, 16, R.brass[1]).rect(43, 45, 10, 12, R.fire[1]).ell(48, 52, 4, 5, R.fire, { light: 0.2 }).poly([[48, 37], [56, 43], [40, 43]], R.brass).line(43, 45, 43, 57, R.brass[2]).line(52, 45, 52, 57, R.brass[2]);
    p.poly([[31, 38], [36, 37], [47, 56], [43, 61]], R.mist, { light: -0.05 }).poly([[50, 36], [54, 38], [60, 50], [50, 61], [47, 58], [54, 50]], R.mist, { light: 0.05 });
    for (const [x, y, r] of [[13, 70, 9], [30, 75, 9], [52, 76, 10], [66, 71, 7]]) p.ell(x, y, r, 3.4, ['#142c42', '#21485c', '#356e7a', '#8fc8c4'], { light: 0.05 });
    p.dots([[10, 30], [14, 44], [66, 28], [70, 46], [62, 14], [16, 18], [8, 56]], '#8fc8c4').dots([[11, 29], [67, 27], [71, 45], [17, 17]], '#d8fff8');
  },

  // ---- 第3章 ----
  sooty(p) {
    p.ell(20, 25, 11, 11, R.soot).ell(20, 14, 8, 7.4, R.soot, { light: 0.08 }).poly([[13, 9], [10, 2], [17, 7]], R.soot).poly([[23, 7], [28, 1], [27, 10]], R.soot, { light: 0.1 });
    p.line(10, 21, 4, 27, R.soot[2], 3).line(29, 21, 35, 16, R.soot[3], 3).rect(13, 34, 5, 4, R.soot[1]).rect(23, 34, 5, 4, R.soot[1]);
    p.ell(18, 14, 1.8, 2.4, [R.fire[3]]).ell(25, 14, 1.8, 2.4, [R.fire[3]]).set(18, 13, R.fire[4]).set(25, 13, R.fire[4]).line(19, 19, 24, 19, R.fire[1]);
    p.dots([[6, 12], [34, 28], [4, 20], [36, 10], [31, 34], [8, 33]], R.soot[3]);
  },
  bat(p) {
    p.poly([[17, 18], [8, 6], [0, 9], [3, 15], [1, 21], [7, 20], [9, 26], [16, 24]], R.soot, { light: 0.1 }).poly([[23, 18], [31, 5], [39, 7], [36, 14], [39, 20], [33, 19], [31, 25], [24, 24]], R.soot, { light: 0.15 });
    p.line(17, 18, 7, 8, R.soot[3]).line(17, 20, 6, 18, R.soot[3]).line(23, 18, 32, 7, R.soot[3]).line(24, 20, 35, 17, R.soot[3]);
    p.ell(20, 21, 5.4, 7.4, R.wood, { light: -0.1 }).ell(21, 13, 5, 4.6, R.soot, { light: 0.1 }).poly([[17, 11], [16, 3], [21, 9]], R.soot, { light: 0.2 }).poly([[22, 9], [27, 3], [26, 11]], R.soot, { light: 0.2 });
    eyes(p, [[19, 12], [24, 12]]); p.set(21, 17, R.bone[3]).set(24, 17, R.bone[3]).line(18, 28, 17, 31, R.wood[2]).line(23, 28, 24, 31, R.wood[2]).ell(20, 22, 2.6, 3.4, R.fire, { light: -0.3 });
  },
  mole(p) {
    p.ell(18, 24, 15, 13, R.wood, { light: -0.05 }).ell(22, 29, 9, 7.5, R.bone, { light: -0.15 }).ell(28, 17, 8, 7, R.wood, { light: 0.05 }).poly([[33, 15], [39, 19], [33, 21]], R.plum);
    p.rect(21, 11, 13, 4, R.brass[1]).ell(24, 13, 2.8, 2.8, R.mist).ell(31, 13, 2.8, 2.8, R.mist).set(25, 12, R.fire[4]).set(32, 12, R.fire[4]);
    for (const [x, y] of [[7, 28], [31, 28]]) { p.ell(x, y, 5, 5, R.wood, { light: 0.1 }); for (const d of [-3, 0, 3]) p.line(x + d + 2, y + 2, x + d + 6, y + 9, [R.bone[3], R.bone[2]], 2); }
    p.line(31, 21, 32, 23, R.bone[3]).line(34, 21, 34, 23, R.bone[3]).ell(19, 37, 17, 2, R.soot);
  },
  grub(p) {
    for (let i = 0; i < 6; i++) p.ell(6 + i * 4.8, 30 - Math.sin((i / 5) * Math.PI) * 9, 6.4, 6.4, i % 2 ? R.crimson : R.plum, { light: 0.05 });
    for (let i = 0; i < 5; i++) p.ell(7 + i * 5, 31 - Math.sin(((i + 0.2) / 5) * Math.PI) * 9, 1.8, 1.8, R.fire, { light: 0.1 });
    p.ell(32, 26, 7, 7, R.crimson, { light: 0.1 }).rect(30, 23, 3, 3, INK).rect(35, 23, 3, 3, INK).set(31, 24, R.fire[4]).set(36, 24, R.fire[4]).ell(34, 30, 3, 2, [INK]).set(34, 30, R.fire[3]);
    p.line(29, 20, 25, 14, R.crimson[3]).line(34, 19, 35, 12, R.crimson[3]).set(25, 13, R.fire[3]).set(35, 11, R.fire[3]);
    for (const x of [6, 13, 20, 27]) p.rect(x, 35, 3, 3, R.plum[1]);
  },
  // ひとりでに跳ねる古い道具
  pick(p) {
    p.line(20, 10, 18, 38, [R.wood[3], R.wood[2], R.wood[1]], 4).poly([[3, 15], [8, 8], [20, 4], [33, 7], [39, 15], [31, 12], [20, 10], [10, 12]], R.steel, { light: -0.05 });
    p.ell(20, 8, 5, 5, R.steel).ell(21, 8, 2.6, 2.6, [INK]).set(22, 8, R.fire[3]).set(21, 7, R.fire[4]);
    p.dots([[8, 11], [12, 8], [28, 7], [34, 11], [30, 9], [15, 8], [6, 13]], R.fire[1]).dots([[10, 10], [26, 6], [35, 12]], R.wood[2]);
    p.line(18, 22, 9, 26, R.ivory[1], 2).line(21, 22, 30, 27, R.ivory[2], 2).rect(16, 20, 9, 3, R.ivory[2]).rect(17, 30, 7, 2, R.crimson[1]).ell(20, 38, 9, 1.4, R.soot);
  },
  lamp(p) {
    p.line(13, 6, 20, 1, R.brass[2]).line(20, 1, 27, 6, R.brass[2]).poly([[11, 10], [15, 5], [25, 5], [29, 10]], R.brass).rect(10, 10, 20, 2, R.brass[3]).rect(12, 12, 16, 17, R.soot[0]);
    p.ell(20, 21, 7.6, 8.4, R.fire, { light: 0.05 }).ell(20, 23, 4, 5, R.fire, { light: 0.35 }).rect(15, 19, 3, 3, INK).rect(22, 19, 3, 3, INK).line(17, 26, 24, 26, INK);
    p.rect(12, 12, 1, 17, R.brass[2]).rect(27, 12, 1, 17, R.brass[2]).line(12, 14, 18, 20, R.mist[3]).line(18, 20, 14, 24, R.mist[3]).rect(9, 29, 22, 4, R.brass[1]).rect(9, 29, 22, 1, R.brass[3]).rect(12, 33, 4, 4, R.brass[0]).rect(24, 33, 4, 4, R.brass[0]);
    p.dots([[31, 16], [34, 12], [7, 15], [33, 22], [5, 21]], R.fire[2]);
  },
  haze(p) {
    for (const [x, y, r, l] of [[11, 28, 9, -0.2], [29, 29, 9, -0.15], [20, 31, 11, -0.1], [10, 17, 7, -0.05], [30, 16, 7.5, 0], [20, 18, 12, 0.1], [22, 8, 6, 0.15], [14, 7, 4, 0.1]]) p.ell(x, y, r, r * 0.85, R.soot, { light: l });
    p.poly([[13, 16], [18, 19], [13, 21]], R.crimson, { light: 0.3 }).poly([[28, 15], [22, 19], [28, 21]], R.crimson, { light: 0.3 }).set(16, 18, R.fire[4]).set(25, 18, R.fire[4]);
    p.ell(20, 27, 6, 3.4, [INK]).line(16, 26, 18, 28, R.soot[3]).line(23, 26, 22, 28, R.soot[3]).dots([[3, 9], [37, 7], [2, 22], [38, 23], [33, 3], [7, 3]], R.soot[3]);
  },
  slag(p) {
    p.rect(8, 30, 6, 7, R.stone[2]).rect(24, 30, 6, 7, R.stone[1]).ell(18, 24, 16, 12, R.stone, { light: -0.1 }).ell(18, 32, 15, 3, R.stone, { light: -0.25 });
    p.line(8, 18, 14, 24, R.fire[2]).line(14, 24, 11, 30, R.fire[2]).line(20, 13, 21, 22, R.fire[3]).line(21, 22, 28, 27, R.fire[2]).line(14, 24, 21, 22, R.fire[2]).set(14, 24, R.fire[4]).set(21, 22, R.fire[4]).line(27, 16, 24, 20, R.fire[1]);
    p.poly([[12, 14], [15, 7], [18, 13]], R.stone).poly([[22, 13], [26, 7], [27, 15]], R.stone, { light: -0.05 }).ell(34, 26, 5, 4.6, R.stone, { light: 0.1 }).rect(34, 24, 3, 2, INK).set(35, 24, R.fire[4]).line(34, 29, 38, 28, R.fire[2]);
  },
  // 煤石を積んだまま走る大鉱車
  cart(p) {
    for (const [x, y, r] of [[14, 10, 7], [24, 7, 8], [36, 8, 8], [47, 11, 7]]) p.ell(x, y, r, r * 0.9, R.soot, { light: 0.05 });
    p.dots([[20, 5], [32, 4], [41, 9], [14, 8], [27, 9]], R.fire[2]);
    p.poly([[3, 14], [59, 14], [53, 40], [10, 40]], R.steel, { light: -0.12 }).rect(2, 13, 58, 3, R.steel[4]).rect(9, 38, 45, 3, R.steel[1]);
    for (const x of [12, 25, 38, 50]) p.line(x, 17, x + (30 - x) * 0.12, 37, R.steel[1]).set(x, 18, R.brass[3]);
    p.poly([[30, 20], [55, 19], [52, 34], [33, 35]], [INK]).poly([[33, 21], [42, 26], [34, 27]], R.fire, { light: 0.25 }).poly([[54, 20], [46, 26], [53, 26]], R.fire, { light: 0.25 });
    for (let i = 0; i < 5; i++) p.poly([[34 + i * 4, 35], [38 + i * 4, 35], [36 + i * 4, 30]], R.steel, { light: 0.2 });
    for (const x of [15, 46]) { p.ell(x, 45, 8, 8, R.steel, { light: -0.05 }).ell(x, 45, 5.4, 5.4, R.fire, { light: -0.35 }).ell(x, 45, 2.4, 2.4, R.steel, { light: 0.1 }); for (let a = 0; a < 6; a++) p.line(x, 45, x + Math.cos(a * 1.05) * 6, 45 + Math.sin(a * 1.05) * 6, R.steel[2]); }
    p.line(0, 53, 63, 53, R.steel[3]).dots([[6, 50], [3, 47], [57, 49], [61, 46], [24, 51], [35, 50]], R.fire[3]).rect(17, 24, 8, 2, R.wood[2]).line(18, 30, 24, 34, R.steel[0]);
  },
  // 坑道の奥の大炉
  furnace(p) {
    p.rect(17, 2, 9, 20, R.stone[1]).rect(17, 2, 9, 3, R.stone[3]).rect(48, 0, 10, 22, R.stone[1]).rect(48, 0, 10, 3, R.stone[3]);
    for (const [x, y, r] of [[21, 0, 4], [53, -1, 5]]) p.ell(x, y, r, 3, R.soot, { light: 0.15 });
    p.poly([[14, 20], [62, 20], [70, 72], [7, 72]], R.stone, { light: -0.08 }).ell(38, 21, 24, 8, R.stone, { light: 0.05 });
    for (const [y, a, b] of [[30, 13, 64], [40, 11, 66], [50, 10, 67], [60, 9, 69]]) for (let x = a; x < b; x++) if (p.get(x, y)) p.set(x, y, R.stone[0]);
    for (let i = 0; i < 18; i++) { const y = 25 + (i % 5) * 10; const x = 14 + ((i * 13) % 50); if (p.get(x, y)) p.line(x, y, x, y + 4, R.stone[0]); }
    p.poly([[25, 24], [37, 29], [26, 32]], R.fire, { light: 0.25 }).poly([[56, 23], [44, 29], [55, 32]], R.fire, { light: 0.25 }).set(31, 28, R.fire[4]).set(50, 28, R.fire[4]);
    // 炉口
    p.ell(41, 52, 20, 14, R.steel, { light: -0.15 }).ell(41, 53, 16.5, 11.5, [INK]).ell(41, 56, 14, 8.5, R.fire).ell(42, 58, 8, 5.4, R.fire, { light: 0.35 });
    for (let i = 0; i < 6; i++) p.rect(28 + i * 5, 43, 2, 20, R.steel[i % 2 ? 1 : 2]);
    // 鉄の腕
    p.poly([[14, 32], [20, 40], [8, 54], [2, 50]], R.steel).ell(5, 57, 5.6, 6, R.steel, { light: -0.05 }).poly([[60, 30], [66, 28], [78, 46], [72, 52]], R.steel, { light: 0.05 }).ell(74, 54, 5.4, 6, R.steel);
    for (const [x, y] of [[2, 62], [6, 63], [9, 61], [71, 60], [75, 61], [78, 58]]) p.line(x, y, x, y + 6, R.steel[3], 2);
    p.ell(38, 74, 36, 4, R.soot).dots([[20, 72], [33, 74], [47, 73], [60, 74], [28, 75]], R.fire[2]).dots([[30, 12], [38, 8], [43, 13], [34, 5]], R.fire[3]);
  },
};
const SIZE = { golem: [56, 54], nox: [80, 80], crab: [64, 54], uta: [80, 80], cart: [64, 55], furnace: [80, 80] };
export const FOE_NAMES = Object.keys(DRAW);
export function foe(id) {
  const p = new Pix(...(SIZE[id] ?? [40, 40]));
  DRAW[id](p);
  return p.outline(id === 'wisp' ? '#2c0d10' : INK);
}
