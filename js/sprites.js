// 描いた絵を画面用の canvas にする。絵そのものは js/sprites/ にある。
// 読み込み時には画面へ触れない。
import { COMPANIONS, JOBS } from './data/jobs.js';
import { battler, walker } from './sprites/heroes.js';
import { foe } from './sprites/foes.js';
import { VARIANTS, ground, object } from './sprites/tiles.js';
import { backdrop, vista } from './sprites/scenes.js';
import { effectFrame } from './sprites/effects.js';

export function toCanvas(p) {
  const c = document.createElement('canvas');
  c.width = p.w; c.height = p.h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(p.w, p.h);
  p.data.forEach((hex, i) => {
    if (!hex) return;
    const n = parseInt(hex.slice(1), 16);
    img.data.set([n >> 16, (n >> 8) & 255, n & 255, 255], i * 4);
  });
  ctx.putImageData(img, 0, 0);
  return c;
}
const cache = new Map();
const cached = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};
const lookOf = (m) => (m.id === 'hero' ? JOBS[m.job] : COMPANIONS[m.id]).look;

export const jobSprite = (job) => cached(`j:${job}`, () => toCanvas(walker(JOBS[job].look, 'down')));
export const walkSprite = (m, dir, frame) => { const l = lookOf(m); return cached(`w:${l}:${dir}:${frame}`, () => toCanvas(walker(l, dir, frame))); };
export const battleSprite = (m, pose) => { const l = lookOf(m); return cached(`b:${l}:${pose}`, () => toCanvas(battler(l, pose))); };
export const foeSprite = (id) => cached(`f:${id}`, () => toCanvas(foe(id)));
export const backdropSprite = (map) => cached(`d:${map}`, () => toCanvas(backdrop(map)));
export const vistaSprite = (chapter) => cached(`v:${chapter}`, () => toCanvas(vista(chapter)));
export const effectSprite = (name, f) => cached(`e:${name}:${f}`, () => toCanvas(effectFrame(name, f)));

const SIGNS = { I: ['宿', '#2f5a86'], W: ['装', '#84392f'], S: ['道', '#2f6650'] };
const seedOf = (x, y) => ((x * 7 + y * 13 + ((x * y) % 5)) % VARIANTS + VARIANTS) % VARIANTS;
const enlarge = (src, scale) => {
  const c = document.createElement('canvas');
  c.width = src.width * scale; c.height = src.height * scale;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
};
// 床。x, y は模様に変化を付けるためのマスの位置
export function groundTile(ch, map, x, y, scale) {
  const kind = '~=,'.includes(ch) ? ch : '.';
  const seed = seedOf(x, y);
  return cached(`g:${kind}:${map.floor}:${!!map.dark}:${map.theme}:${seed}:${scale}`, () => enlarge(toCanvas(ground(kind, map.floor, !!map.dark, seed, map.theme)), scale));
}
// 床の上に立つ物。なければ null
export function objectTile(ch, map, x, y, { opened = false, bright = false }, scale) {
  if ('.,_~=v'.includes(ch)) return null;
  const boss = map.bosses?.[ch];
  const look = map.people?.[ch]?.look;
  const seed = seedOf(x, y);
  return cached(`o:${ch}:${boss}:${look}:${map.theme}:${!!map.dark}:${seed}:${opened}:${bright}:${scale}`, () => {
    const c = enlarge(toCanvas(object(ch, { dark: !!map.dark, theme: map.theme, opened, bright, boss, look }, seed)), boss ? 2 : scale) // ボスはマップの倍近い細かさで描く;
    if (SIGNS[ch]) {
      const ctx = c.getContext('2d');
      const [text, color] = SIGNS[ch];
      ctx.fillStyle = color; ctx.fillRect(2 * scale, 2 * scale, 12 * scale, 12 * scale);
      ctx.fillStyle = '#ffe6b0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `bold ${10 * scale}px sans-serif`;
      ctx.fillText(text, 8 * scale, 8.5 * scale);
    }
    return c;
  });
}
