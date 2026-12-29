// 文字1つを1ドットとして定義したドット絵。左半分だけを書き、左右対称に展開する。
// このファイルは読み込み時に画面へ触れない（アイコン生成とテストからも使うため）。
import { COMPANIONS, JOBS } from './data/jobs.js';

const HERO = `
........
.....kkk
....khhh
...khhhh
...khhhh
...khfff
...khfef
...kffff
....kfff
...kaaaa
..kaaaaa
..kfaAAA
...kaaaa
...kllll
...kllkk
...kkkk.`;

const HALVES = {
  hero: HERO,
  puru: `
........
.......g
.....ggg
......gG
...kkkkk
..kppppp
.kpppppp
.kpwpppp
kppppppp
kpppkppp
kpppkppp
kpRppppk
kppppppp
kPpppppp
.kPPPPPP
..kkkkkk`,
  toge: `
.......k
..k...kb
..kk..kb
...kkkbb
k..kbbbb
kkkbbbbb
.kbbbBBB
..kbBttt
kkbBtttt
.kbBtktt
..bBtktt
kkbBtttk
.kbbBttt
..kbbBBB
.kkkbbbb
....kkkk`,
  moth: `
........
......k.
k......k
kvk....k
kvvk..kd
kvyvk.kd
kvyyvkdy
.kvyvvkd
.kvvvvkd
..kkvvkd
.kvvvvkd
.kvVvkkd
..kvVk.k
...kk..k
........
........`,
  mush: `
........
.....kkk
...kkmmm
..kmmmww
.kmmmmww
.kmwmmmm
kmwwmmmm
kmmmmmmm
kkkkkkkk
...kcccc
...kckcc
...kckcc
...kccck
..kccccc
..kcccCC
...kkkkk`,
  armor: `
.......s
....kkks
...kssss
..kssSSS
..ksSkkk
..ksSkok
..ksSkkk
...ksssS
.kkkSSSS
ksskssss
kssksSss
.kkksSss
.kskkkkk
.kS.kssk
..k.ksk.
....kkk.`,
  crow: `
........
........
........
......kk
k....kcc
ck..kccc
kck.kcoc
kcckkccc
kccckccy
.kcccccy
.kCccccc
..kCcccc
...kCCcc
....kkCC
......kk
.....ky.`,
  jelly: `
........
.....kkk
...kkjjj
..kjjjjj
.kjjwjjj
.kjwjjjj
kjjjjkjj
kjjjjkjj
kjjjjjjj
kJJjjjjj
.kkJJJJJ
..kjkkJk
..kj.kjk
.kj..kj.
.k..kj..
....k...`,
  slate: `
....kkkk
...ksssS
..ksssss
..kswwww
..kswLLL
..kswLkL
..kswLLL
..kswLLL
..kswLLk
..kswLLL
..kswwww
..ksSsss
.kkssSss
.ksssssS
kSSSSSSS
kkkkkkkk`,
  wisp: `
........
.......o
......oo
...o..oy
...oo.oy
..oroooy
..orooyy
.orrooyy
.oroyyww
.oroykww
.orroyww
.oorooyy
..orrooy
...orroo
....ooor
.......o`,
  golem: `
....gggg
...gggGG
...ksSss
..kssyks
..ksssss
.gkkSSSS
gggsskkk
ksgsssss
kssksssg
kSsksssg
ksskSsss
kSkkSSss
.kkkssSk
...ksssk
...kSSsk
...kkkkk`,
  nox: `
............
...k........
...kk....kkk
...kdk.kkddd
....kdkddddd
.....kdddddd
....kddDDDDD
....kdDkkkkk
....kdDkrrkk
....kdDkkrkk
.k..kddDkkkk
.kk.kkddDDDD
kvkkddddkkdd
kvvdddkkyyyy
kvvddkyyoooo
.kvddkyooorr
.kkddkyyooor
..kdddkyyooo
..kddddkkkkk
.kvddddddddd
.kvvdddvvddd
kvv.kddv.kdd
kv...kv...kd
.v....v....v`,
  lantern: `
........
......kk
......ky
....kkkk
...koooo
..kkkkkk
..kyyyyy
..kyyyyo
..kyyyoo
..kyyoor
..kyyorr
..kyyoor
..kkkkkk
..kooooo
...kkkkk
........`,
};

const PALETTES = {
  base: { k: '#191528', w: '#ffffff', y: '#ffe27a', o: '#f39a3d', r: '#e2513f', s: '#a9afc0', S: '#707890', g: '#79b852', G: '#4b8240', d: '#554a80', D: '#393261', v: '#9a8cd0', V: '#6d5fa8' },
  hero: { f: '#f6cda6', e: '#191528', l: '#3d4470', h: '#8a4b2a', a: '#c2453d', A: '#8c2c33' },
  puru: { p: '#f8e2d4', P: '#dcae9f', R: '#f0938a' },
  toge: { b: '#96683d', B: '#684428', t: '#f0d0a0' },
  moth: { v: '#7f9ad6', V: '#5268a6', d: '#5a4a63' },
  mush: { m: '#c25a86', c: '#f0dfc0', C: '#c9ae88' },
  crow: { c: '#5a5478', C: '#37324e' },
  jelly: { j: '#9fd0dc', J: '#6a9fb8' },
  slate: { L: '#4f7594' },
  armor: { s: '#66698f', S: '#454868', o: '#ff7b5a' },
};
const NPC_COLORS = {
  M: { h: '#e6e2d8', a: '#7d5a3c', A: '#5a3e28' },
  V: { h: '#6b3f2a', a: '#4c8f79', A: '#35685a' },
  U: { h: '#c98b3f', a: '#b5678f', A: '#874a6a' },
};

export const SPRITE_NAMES = Object.keys(HALVES);
export function grid(name) {
  return HALVES[name].trim().split('\n').map((r) => [...r, ...[...r].reverse()]);
}
export function colorOf(name, ch, extra) {
  return extra?.[ch] ?? PALETTES[name]?.[ch] ?? PALETTES.base[ch];
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
export function paint(ctx, name, x = 0, y = 0, size = 1, extra = null, cells = grid(name)) {
  cells.forEach((row, j) => row.forEach((ch, i) => {
    if (ch === '.') return;
    ctx.fillStyle = colorOf(name, ch, extra);
    ctx.fillRect(x + i * size, y + j * size, size, size);
  }));
}

const cache = new Map();
const cached = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};

export function sprite(name) {
  return cached(`s:${name}`, () => {
    const cells = grid(name);
    const c = canvas(cells[0].length, cells.length);
    paint(c.getContext('2d'), name);
    return c;
  });
}

// 職業と仲間の見分けがつくように、かぶり物と持ち物を描き足す。
// head: 頭 / hold: 右手側の持ち物（左向きのときは左右を入れ替える）。[色, x, y, 幅, 高さ]
const LOOKS = {
  sword: { head: [['#e0c04a', 4, 4, 8, 1]], hold: [['#dfe6f0', 14, 3, 1, 8], ['#8a6642', 13, 11, 3, 1], ['#8a6642', 14, 12, 1, 2]] },
  mage: { head: [['#2f2560', 3, 4, 10, 1], ['#493a94', 5, 2, 6, 2], ['#493a94', 7, 0, 2, 2], ['#e0a94a', 5, 3, 6, 1]], hold: [['#8a6642', 14, 5, 1, 10], ['#7fd6ff', 13, 2, 3, 3]] },
  priest: { head: [['#e8e6dc', 4, 1, 8, 3], ['#e8e6dc', 3, 3, 2, 6], ['#e8e6dc', 11, 3, 2, 6], ['#5aa58f', 7, 1, 2, 2]], hold: [['#8a6642', 14, 7, 1, 8], ['#c9a24a', 13, 4, 3, 4]] },
  bram: { head: [['#8793a3', 4, 1, 8, 4], ['#5a6675', 7, 0, 2, 5]], hold: [['#8a6642', 14, 3, 1, 12], ['#dfe6f0', 14, 0, 1, 3]], shield: [['#2b3644', 0, 8, 4, 6], ['#8793a3', 1, 9, 2, 4]] },
};
function decorate(ctx, look, dir) {
  if (!look) return;
  const { head, hold, shield = [] } = LOOKS[look];
  const flip = dir === 'left' || dir === 'up';
  for (const [color, x, y, w, h] of head) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
  for (const [color, x, y, w, h] of [...shield, ...hold]) { ctx.fillStyle = color; ctx.fillRect(flip ? 16 - x - w : x, y, w, h); }
}

function person(key, colors, dir, look = null) {
  return cached(`p:${key}:${dir}`, () => {
    const cells = grid('hero');
    if (dir !== 'down') {
      for (let y = 5; y <= 7; y++) for (let x = 4; x < 12; x++) {
        if (dir === 'up') cells[y][x] = 'h';
        else if (dir === 'left') cells[y][x] = x > 8 ? 'h' : 'f';
        else cells[y][x] = x < 7 ? 'h' : 'f';
      }
      if (dir === 'left') cells[6][5] = 'e';
      if (dir === 'right') cells[6][10] = 'e';
    }
    const c = canvas(16, 16);
    paint(c.getContext('2d'), 'hero', 0, 0, 1, colors, cells);
    decorate(c.getContext('2d'), look, dir);
    return c;
  });
}
export const heroSprite = (job, dir = 'down') => person(job, JOBS[job].colors, dir, JOBS[job].look);
// 味方1人の姿。戦闘では左向き（敵のほう）を使う
export const memberSprite = (m, dir = 'down') => {
  const p = m.id === 'hero' ? JOBS[m.job] : COMPANIONS[m.id];
  return person(m.id === 'hero' ? m.job : m.id, p.colors, dir, p.look);
};

// ---- マップのタイル（16×16） ----
const GRASS = '#6fae5a';
const DARK_GRASS = '#3f6f55';
const TILES = {
  ground(p, dark) {
    p(dark ? DARK_GRASS : GRASS, 0, 0, 16, 16);
    for (const [x, y] of [[3, 4], [11, 2], [7, 9], [13, 12], [2, 13]]) p(dark ? '#355f49' : '#5f9a4d', x, y, 2, 1);
  },
  ',': (p) => { p('#d3b57c', 0, 0, 16, 16); for (const [x, y] of [[3, 3], [10, 6], [5, 11], [13, 13]]) p('#bd9c63', x, y, 2, 1); },
  f: (p) => { for (const [x, y, c] of [[3, 3, '#ffd4e0'], [10, 6, '#fff3a8'], [5, 11, '#ffffff']]) { p(c, x - 1, y, 3, 1); p(c, x, y - 1, 1, 3); p('#e59a3a', x, y, 1, 1); } },
  '#': (p, dark) => {
    p('#5b3d28', 6, 11, 4, 5);
    p(dark ? '#1f4338' : '#2f6b3f', 2, 3, 12, 9); p(dark ? '#1f4338' : '#2f6b3f', 4, 1, 8, 12);
    p(dark ? '#2d5a49' : '#43894e', 4, 3, 5, 4); p(dark ? '#2d5a49' : '#43894e', 9, 7, 3, 2);
  },
  '~': (p) => { p('#3f7fb8', 0, 0, 16, 16); p('#7fb8dc', 2, 4, 5, 1); p('#7fb8dc', 9, 10, 5, 1); p('#5c9acb', 8, 3, 3, 1); p('#5c9acb', 2, 12, 3, 1); },
  '=': (p) => { p('#3f7fb8', 0, 0, 16, 16); p('#a87545', 0, 2, 16, 12); for (let x = 0; x < 16; x += 4) p('#7a5230', x, 2, 1, 12); p('#5e3e24', 0, 1, 16, 1); p('#5e3e24', 0, 14, 16, 1); },
  r: (p) => { p('#b05240', 0, 0, 16, 16); for (let y = 3; y < 16; y += 4) p('#863a30', 0, y, 16, 1); for (let y = 0; y < 16; y += 8) { p('#863a30', 4, y, 1, 3); p('#863a30', 12, y + 4, 1, 3); } },
  w: (p) => { p('#e6d6b2', 0, 0, 16, 16); p('#8a6642', 0, 0, 16, 2); p('#8a6642', 0, 14, 16, 2); p('#5b86a8', 5, 5, 6, 5); p('#8a6642', 7, 5, 1, 5); },
  '%': (p) => { p('#55506f', 0, 0, 16, 16); for (const y of [0, 5, 10]) p('#3c3853', 0, y, 16, 1); for (const [x, y] of [[4, 0], [12, 0], [8, 5], [1, 5], [4, 10], [12, 10]]) p('#3c3853', x, y, 1, 5); },
  _: (p) => { p('#8a84a0', 0, 0, 16, 16); p('#79738f', 0, 0, 16, 1); p('#79738f', 0, 0, 1, 16); p('#9690ab', 5, 6, 2, 1); },
  gate: (p) => { p('#4a3a2c', 1, 1, 14, 15); p('#e0a94a', 3, 3, 10, 13); p('#fff1b8', 6, 7, 4, 9); },
  house: (p) => { p('#e6d6b2', 3, 8, 10, 8); p('#b05240', 1, 4, 14, 4); p('#b05240', 4, 2, 8, 2); p('#5b3d28', 6, 11, 4, 5); },
  lighthouse: (p) => { p('#d8d3c4', 5, 5, 6, 11); p('#b05240', 5, 8, 6, 2); p('#2d2947', 4, 2, 8, 3); p('#6d5fa8', 6, 3, 4, 1); p('#4a3a2c', 7, 12, 2, 4); p('#863a30', 5, 1, 6, 1); },
  chest: (p) => { p('#4a2f1c', 2, 4, 12, 10); p('#a8703a', 3, 5, 10, 8); p('#4a2f1c', 3, 8, 10, 1); p('#ffe27a', 7, 7, 2, 3); },
  chestOpen: (p) => { p('#4a2f1c', 2, 3, 12, 11); p('#1a1220', 3, 4, 10, 4); p('#a8703a', 3, 9, 10, 4); },
  spring: (p) => { p('#4b4866', 1, 3, 14, 12); p('#7fd6dc', 3, 5, 10, 8); p('#e2ffff', 5, 6, 3, 1); p('#e2ffff', 8, 10, 3, 1); },
};
const SIGNS = { I: ['宿', '#3e6ca8'], W: ['装', '#a5473a'], S: ['道', '#3f7d55'] };

// ch のタイルを scale 倍の canvas で返す
export function tile(ch, floor, dark, opened, scale) {
  return cached(`t:${ch}:${floor}:${dark}:${opened}:${scale}`, () => {
    const c = canvas(16 * scale, 16 * scale);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const p = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x * scale, y * scale, w * scale, h * scale); };
    const put = (s) => ctx.drawImage(s, 0, 0, 16 * scale, 16 * scale);
    if (floor === '_') TILES._(p); else TILES.ground(p, dark);
    if (SIGNS[ch]) {
      TILES.w(p);
      const [text, color] = SIGNS[ch];
      p('#5b3d28', 1, 1, 14, 14); p(color, 2, 2, 12, 12);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `bold ${10 * scale}px sans-serif`;
      ctx.fillText(text, 8 * scale, 8.5 * scale);
    } else if (NPC_COLORS[ch]) put(person(ch, NPC_COLORS[ch], 'down'));
    else if (ch === 'L') put(sprite('lantern'));
    else if (ch === 'B') put(sprite('golem'));
    else if (ch === 'N') put(sprite('nox'));
    else if (ch === 'C') TILES[opened ? 'chestOpen' : 'chest'](p);
    else if (ch === 'Q') TILES.spring(p);
    else if (ch === 'T') TILES.house(p);
    else if (ch === 'K') TILES.lighthouse(p);
    else if ('EFX'.includes(ch)) TILES.gate(p);
    else if (ch !== '.' && ch !== '_') TILES[ch](p, dark);
    return c;
  });
}
