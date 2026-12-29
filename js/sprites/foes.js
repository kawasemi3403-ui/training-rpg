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
};
const SIZE = { golem: [56, 54], nox: [80, 80] };
export const FOE_NAMES = Object.keys(DRAW);
export function foe(id) {
  const p = new Pix(...(SIZE[id] ?? [40, 40]));
  DRAW[id](p);
  return p.outline(id === 'wisp' ? '#2c0d10' : INK);
}
