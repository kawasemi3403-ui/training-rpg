// 攻撃や術が当たったときの、短い光の絵（48×48、4コマ）。
import { Pix, R } from './pixel.js';

const SIZE = 48;
export const FRAMES = 4;
const ICE = ['#3f7d9a', '#8cc8d6', '#e8ffff'];
const DRAW = {
  hit(p, f) { const a = f * 9; p.line(38 - a, 4 + a, 44 - a, 0 + a, R.steel[4], 2).line(42 - a, 4 + a * 0.6, 10 + a * 0.2, 42 - a * 0.2, f < 3 ? '#ffffff' : R.steel[3], f < 2 ? 3 : 1); },
  crit(p, f) { p.line(42, 4, 42 - f * 13, 4 + f * 13, '#ffffff', 3).line(6, 6, 6 + f * 12, 6 + f * 12, R.fire[4], 3); if (f > 1) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; p.line(24 + Math.cos(a) * 6 * f, 24 + Math.sin(a) * 6 * f, 24 + Math.cos(a) * 7.5 * f, 24 + Math.sin(a) * 7.5 * f, R.fire[3], 2); } },
  immune(p, f) { for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; p.rect(24 + Math.cos(a) * (12 + f * 3), 24 + Math.sin(a) * (12 + f * 3), 2, 2, R.steel[4 - Math.min(f, 2)]); } },
  fire(p, f) { for (let i = 0; i < 5; i++) { const x = 9 + i * 7.5; const h = [8, 16, 20, 9][f] + (i % 2) * 6; p.poly([[x - 5, 44], [x + 5, 44], [x + 1 - (f % 2) * 3, 44 - h * 1.7]], R.fire, { light: f === 3 ? -0.3 : 0.15 }); } },
  ice(p, f) { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.3; const r = 6 + f * 5; const [x, y] = [24 + Math.cos(a) * r, 24 + Math.sin(a) * r]; p.poly([[x, y - 7], [x + 3.5, y], [x, y + 7], [x - 3.5, y]], ICE); } if (f < 2) p.ell(24, 24, 6, 6, ICE, { light: 0.3 }); },
  bolt(p, f) { const pts = [[28, 0], [18, 14], [30, 20], [16, 33], [25, 46]]; for (let i = 0; i < 4; i++) p.line(...pts[i], ...pts[i + 1], f === 1 ? R.mist[2] : '#fffbd8', f === 3 ? 1 : 3); if (f > 1) p.line(30, 20, 42, 30, R.brass[3]).line(16, 33, 5, 38, R.brass[3]); },
  light(p, f) { const r = [6, 14, 22, 23][f]; p.line(24, 24 - r, 24, 24 + r, R.fire[4], f === 3 ? 1 : 3).line(24 - r, 24, 24 + r, 24, R.fire[4], f === 3 ? 1 : 3); if (f && f < 3) p.ell(24, 24, 7, 7, ['#f5d890', '#fff6d0', '#ffffff'], { light: 0.2 }); },
  dark(p, f) { for (let i = 0; i < 40; i++) { const a = i * 0.42 + f * 1.1; const r = (i / 40) * (24 - f * 3); p.rect(24 + Math.cos(a) * r, 24 + Math.sin(a) * r, 3, 3, R.violet[1 + (i % 3)]); } },
  magic(p, f) { DRAW.light(p, f); },
  heal(p, f) { for (let i = 0; i < 9; i++) { const x = 6 + ((i * 17) % 38); const y = 42 - ((i * 11) % 26) - f * 5; p.rect(x, y - 2, 1, 5, '#bff0c0').rect(x - 2, y, 5, 1, '#bff0c0'); } },
  hurt(p, f) { const r = 5 + f * 4; for (let i = 0; i < 7; i++) { const a = i * 0.9; p.line(24 + Math.cos(a) * r, 24 + Math.sin(a) * r, 24 + Math.cos(a) * (r + 5), 24 + Math.sin(a) * (r + 5), f < 2 ? R.fire[4] : R.crimson[3], 2); } },
};
export const EFFECT_NAMES = Object.keys(DRAW);
export function effectFrame(name, f) {
  const p = new Pix(SIZE, SIZE);
  DRAW[name](p, f);
  return p;
}
