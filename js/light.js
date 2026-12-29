// マップの灯り、暗闇、霧。粗いドットの板を先に作っておき、毎回は重ねるだけにして軽くする。
import { LIGHTS } from './sprites/tiles.js';
import { dither } from './sprites/pixel.js';

const U = 16;                 // 1マスあたりのドット数
const SIGHT = 3.9;            // 主人公のまわりの、見える半径（マス）
const NIGHT = 'rgba(4, 6, 14, 0.84)';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const cache = new Map();

// fn(x, y) が返す濃さ（0〜1）を、段階のある点描にした板
function plate(key, w, h, [r, g, b], fn, levels = 6) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = Math.max(0, Math.min(1, Math.round(fn(x, y) * levels + dither(x, y) * 0.8) / levels));
    img.data.set([r, g, b, Math.round(a * 255)], (y * w + x) * 4);
  }
  ctx.putImageData(img, 0, 0);
  cache.set(key, c);
  return c;
}
const disc = (key, radius, color, power, flat = 0) => {
  const size = Math.ceil(radius * U * 2);
  return plate(key, size, size, color, (x, y) => {
    const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
    return d >= 1 ? 0 : power * Math.min(1, (1 - d) / (1 - flat));
  });
};
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

// 端がつながる霧の模様
const FOG = 192;
function fogPlate() {
  const cell = (x, y, n) => { const h = Math.sin(((x + n) % n) * 127.1 + ((y + n) % n) * 311.7 + n) * 43758.5453; return h - Math.floor(h); };
  const smooth = (x, y, n) => {
    const [u, v] = [(x / FOG) * n, (y / FOG) * n];
    const [ix, iy] = [Math.floor(u), Math.floor(v)];
    const [fx, fy] = [u - ix, v - iy].map((t) => t * t * (3 - 2 * t));
    const row = (j) => cell(ix, iy + j, n) * (1 - fx) + cell(ix + 1, iy + j, n) * fx;
    return row(0) * (1 - fy) + row(1) * fy;
  };
  return plate('fog', FOG, FOG, [116, 140, 152], (x, y) => ((smooth(x, y, 4) * 0.65 + smooth(x, y * 2, 12) * 0.35) - 0.42) * 1.9, 5);
}
export function drawFog(ctx, cx, cy, now, scale, amount) {
  const art = fogPlate();
  const size = FOG * scale;
  const t = calm.matches ? 0 : now;
  ctx.globalAlpha = amount;
  const ox = -(((cx * U * scale + t * 0.012) % size) + size) % size;
  const oy = -(((cy * U * scale + Math.sin(t / 9000) * 20) % size) + size) % size;
  for (let y = oy; y < ctx.canvas.height; y += size) for (let x = ox; x < ctx.canvas.width; x += size) ctx.drawImage(art, Math.round(x), Math.round(y), size, size);
  ctx.globalAlpha = 1;
}

// 暗闇。主人公のまわりと、灯りのある所だけ穴をあける
let veil = null;
export function drawNight(ctx, hx, hy, lights, scale) {
  veil ??= document.createElement('canvas');
  const [w, h] = [Math.ceil(ctx.canvas.width / scale), Math.ceil(ctx.canvas.height / scale)];
  if (veil.width !== w || veil.height !== h) { veil.width = w; veil.height = h; }
  const v = veil.getContext('2d');
  v.globalCompositeOperation = 'source-over';
  v.clearRect(0, 0, w, h);
  v.fillStyle = NIGHT;
  v.fillRect(0, 0, w, h);
  v.globalCompositeOperation = 'destination-out';
  const cut = (art, x, y) => v.drawImage(art, Math.round((x + 0.5) * U - art.width / 2), Math.round((y + 0.5) * U - art.height / 2));
  cut(disc('sight', SIGHT, [0, 0, 0], 1, 0.42), hx, hy);
  for (const [ch, x, y] of lights) if (LIGHTS[ch]) cut(disc(`cut${ch}`, LIGHTS[ch][0], [0, 0, 0], 0.75), x, y + LIGHTS[ch][3]);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(veil, 0, 0, w * scale, h * scale);
}

export function drawGlows(ctx, lights, scale, now) {
  ctx.globalCompositeOperation = 'lighter';
  for (const [ch, x, y] of lights) {
    const light = LIGHTS[ch];
    if (!light) continue;
    const [radius, color, power, dy] = light;
    const art = disc(`glow${ch}`, radius, hex(color), power);
    const size = art.width * scale;
    if (!calm.matches) ctx.globalAlpha = 0.9 + 0.1 * Math.sin(now / 260 + x * 2 + y); // 火のゆらぎ
    ctx.drawImage(art, Math.round((x + 0.5) * U * scale - size / 2), Math.round((y + 0.5 + dy) * U * scale - size / 2), size, size);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
