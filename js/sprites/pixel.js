// ドット絵の描画器。図形を少ない色数の陰影で塗り、輪郭を付ける。
// 画面に触れないので、アイコン生成とテストからも使える。

// 暗い色から明るい色へ並べた色の組。暖かい色は灯りと火のためにとっておく
export const R = {
  skin: ['#4f3034', '#82524a', '#b57f64', '#dcae88'],
  steel: ['#1d2433', '#353f54', '#5a677e', '#8896a8', '#c2ccd2'],
  navy: ['#0c1220', '#182138', '#273655', '#3c5074'],
  soot: ['#121119', '#211f2b', '#353240', '#514d5e'],
  crimson: ['#260e17', '#4b1822', '#74282d', '#9c443c'],
  violet: ['#140f26', '#281d47', '#40306b', '#604d92'],
  ivory: ['#37353f', '#625f68', '#96928f', '#c9c3b4'],
  teal: ['#0c2126', '#183b40', '#2a5a59', '#478175'],
  moss: ['#101a16', '#1c2b1f', '#2f422b', '#4a6039', '#6d7f4b'],
  wood: ['#23160f', '#40281b', '#624229', '#87603a'],
  bone: ['#38302c', '#685a4d', '#9e8c73', '#cfc09d'],
  mist: ['#232c40', '#3b4961', '#5f7288', '#90a3ae', '#c8d5d6'],
  brass: ['#34220f', '#64441d', '#9b7030', '#d2a852'],
  fire: ['#5f1a18', '#a8371d', '#dc6c28', '#f5ae45', '#ffeeb0'],
  stone: ['#171923', '#282b38', '#3e4352', '#5a6070', '#7f8691'],
  plum: ['#1f0f1f', '#3f1a35', '#66294c', '#8f4664'],
  hairBrown: ['#1d1213', '#38211c', '#583627', '#7a5038'],
  hairPale: ['#4a4030', '#786849', '#a8946a', '#d2c094'],
  hairGrey: ['#34363f', '#5c5f68', '#8d9095', '#bfc0bd'],
};
export const INK = '#07080f';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.47);
export const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const shade = (ramp, v, x, y, amount = 0.55) =>
  ramp[clamp(Math.floor(clamp(v) * (ramp.length - 0.01) + dither(x, y) * amount), 0, ramp.length - 1)];

// 同じ場所ならいつも同じ値になる、なめらかな模様
const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
export const rand = hash;
export function noise(x, y) {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - ix, y - iy].map((t) => t * t * (3 - 2 * t));
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), fx), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy);
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export class Pix {
  // ox は描くときに横へずらす量
  constructor(w, h) { this.w = w; this.h = h; this.data = new Array(w * h).fill(null); this.ox = 0; }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.data[y * this.w + x]; }
  set(x, y, c) { x = Math.round(x + this.ox); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = c; return this; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  // 左上から光の当たる丸み
  ell(cx, cy, rx, ry, ramp, { light = 0, only = null } = {}) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const [nx, ny] = [(x - cx) / rx, (y - cy) / ry];
      const r = nx * nx + ny * ny;
      if (r > 1 || (only && !only(x, y))) continue;
      this.set(x, y, shade(ramp, 0.4 + light + 0.6 * (-0.5 * nx - 0.62 * ny + 0.45 * Math.sqrt(1 - r) - 0.1), x, y));
    }
    return this;
  }
  // 多角形。横方向は筒、縦方向は下ほど暗い陰影
  poly(pts, ramp, { light = 0 } = {}) {
    const ys = pts.map((p) => p[1]);
    const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
    for (let y = Math.round(top); y <= Math.round(bottom); y++) {
      const xs = [];
      const yy = clamp(y, top + 0.01, bottom - 0.01);
      pts.forEach(([x0, y0], i) => {
        const [x1, y1] = pts[(i + 1) % pts.length];
        if ((y0 <= yy && y1 > yy) || (y1 <= yy && y0 > yy)) xs.push(x0 + ((yy - y0) / (y1 - y0)) * (x1 - x0));
      });
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const [a, b] = [Math.round(xs[k]), Math.round(xs[k + 1])];
        for (let x = a; x <= b; x++) {
          const nx = b > a ? ((x - a) / (b - a)) * 2 - 1 : 0;
          this.set(x, y, shade(ramp, 0.72 + light - 0.32 * Math.max(-0.35, nx + 0.25) - 0.3 * ((y - top) / (bottom - top + 1)), x, y));
        }
      }
    }
    return this;
  }
  line(x0, y0, x1, y1, c, w = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const [x, y] = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n];
      const col = Array.isArray(c) ? c[Math.min(c.length - 1, Math.floor((i / n) * c.length))] : c;
      this.rect(Math.round(x), Math.round(y), w, w, col);
    }
    return this;
  }
  dots(list, c) { for (const [x, y] of list) this.set(x, y, c); return this; }
  // 塗った所の外側に1ドットの輪郭を付ける
  outline(c = INK) {
    this.ox = 0;
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!this.get(x, y) && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) add.push([x, y]);
    }
    return this.dots(add, c);
  }
  blit(p, dx = 0, dy = 0) { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.get(x, y)) this.set(x + dx, y + dy, p.get(x, y)); return this; }
  // 横倒し（頭が左）
  lay() { const p = new Pix(this.h, this.w); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) p.set(y, x, this.get(x, y)); return p; }
  flip() { const p = new Pix(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) p.set(this.w - 1 - x, y, this.get(x, y)); return p; }
  // 灯りを足す。段階をつけて、にじみもドットにする
  glow(cx, cy, r, color, power = 0.6) {
    const c = rgb(color);
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(this.h - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(this.w - 1, cx + r); x++) {
      const base = this.get(x, y);
      const d = Math.hypot(x - cx, y - cy) / r;
      if (!base || d >= 1) continue;
      const k = (Math.floor(((1 - d) ** 1.6) * 7 + dither(x, y) + 0.5) / 7) * power;
      const mix = rgb(base).map((v, i) => Math.round(Math.min(255, v + c[i] * k)));
      this.set(x, y, `#${mix.map((v) => v.toString(16).padStart(2, '0')).join('')}`);
    }
    return this;
  }
}
