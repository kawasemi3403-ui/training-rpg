// 職業・特技・敵・装備・道具の数値。難易度調整はこのファイルだけで行える。

export const GAME_TITLE = '灯守りの旅路';
export const DEFAULT_NAME = 'トモリ';
export const NAME_MAX = 6;
export const LEVEL_MAX = 10;
// EXP_TABLE[n] = レベル n+1 になるために必要な累計経験値
export const EXP_TABLE = [0, 14, 42, 90, 165, 275, 420, 600, 820, 1100];

// base + growth × (レベル-1) を切り捨てた値が能力になる
export const JOBS = {
  sword: {
    name: '剣士', desc: '体力と守りにすぐれる。迷ったらこれ。',
    base: { hp: 32, mp: 6, atk: 9, def: 7 },
    growth: { hp: 7, mp: 2, atk: 2.4, def: 1.9 },
    skills: [[1, 'smash'], [3, 'crush'], [6, 'combo']],
    colors: { h: '#8a4b2a', a: '#c2453d', A: '#8c2c33' },
  },
  mage: {
    name: '術士', desc: '打たれ弱いが、強力な術で攻める。',
    base: { hp: 22, mp: 16, atk: 5, def: 4 },
    growth: { hp: 6.3, mp: 5.5, atk: 1.6, def: 1.9 },
    skills: [[1, 'spark'], [3, 'ice'], [6, 'thunder']],
    colors: { h: '#4a3a8c', a: '#6f5bc9', A: '#493a94' },
  },
  priest: {
    name: '祈り手', desc: '傷をいやし、ねばり強く戦う。',
    base: { hp: 26, mp: 12, atk: 7, def: 5 },
    growth: { hp: 6.3, mp: 4.5, atk: 2.2, def: 1.8 },
    skills: [[1, 'heal'], [3, 'light'], [6, 'prayer']],
    colors: { h: '#d9b04c', a: '#e8e6dc', A: '#5aa58f' },
  },
};

// type: phys=攻撃力×rate / magic=power+レベル×perLv+武器補正 / heal / guard / prayer
export const SKILLS = {
  brace: { name: 'みがまえる', mp: 0, type: 'guard', desc: 'このターンの被害を半分にする' },
  smash: { name: '強打', mp: 2, type: 'phys', rate: 1.6, hits: 1, desc: '力をこめた重い一撃' },
  crush: { name: 'よろい崩し', mp: 3, type: 'phys', rate: 1.1, hits: 1, crush: true, desc: '攻撃し、敵の守りを下げる' },
  combo: { name: '三日月連撃', mp: 5, type: 'phys', rate: 0.85, hits: 3, desc: 'すばやい3回攻撃' },
  spark: { name: '火花', mp: 2, type: 'magic', power: 9, perLv: 2, desc: '小さな火の術' },
  ice: { name: '氷のつぶて', mp: 4, type: 'magic', power: 14, perLv: 2.6, freeze: 0.3, desc: '敵の動きを止めることがある' },
  thunder: { name: '雷鳴', mp: 7, type: 'magic', power: 27, perLv: 3.8, desc: '強力ないかずちの術' },
  heal: { name: 'いやし', mp: 3, type: 'heal', power: 20, perLv: 4, field: true, desc: 'HPを回復する' },
  light: { name: '聖なる光', mp: 3, type: 'magic', power: 15, perLv: 3.4, desc: '光で敵を照らす' },
  prayer: { name: '守りの祈り', mp: 4, type: 'prayer', turns: 4, desc: '4ターンの間、被害を減らす' },
};
export const COMMON_SKILLS = ['brace'];

export const WEAPONS = {
  w0: { name: '小枝の棒', atk: 2, price: 0 },
  w1: { name: '青銅の長柄', atk: 6, price: 60 },
  w2: { name: '鋼の長柄', atk: 12, price: 190 },
  w3: { name: '灯火の長柄', atk: 19, price: 420 },
};
export const ARMORS = {
  a0: { name: '旅の布服', def: 1, price: 0 },
  a1: { name: '革の胴着', def: 5, price: 50 },
  a2: { name: 'うろこの上着', def: 10, price: 170 },
  a3: { name: '灯守りの外套', def: 16, price: 380 },
};

export const ITEMS = {
  herb: { name: 'ほたる草', price: 8, heal: 35, desc: 'HPを35回復' },
  drop: { name: '魔力の雫', price: 22, mp: 18, desc: 'MPを18回復' },
  antidote: { name: '毒ぬき草', price: 6, cure: true, desc: '毒を治す' },
};
export const ITEM_MAX = 99;
export const GOLD_MAX = 99999;

export const ENEMIES = {
  puru: { name: 'ぷるもち', hp: 15, atk: 9, def: 4, exp: 5, gold: 10, ai: 'normal' },
  toge: { name: 'トゲマル', hp: 17, atk: 11, def: 11, exp: 8, gold: 14, ai: 'normal' },
  moth: { name: 'ヨルバネ', hp: 27, atk: 16, def: 8, exp: 13, gold: 22, ai: 'double' },
  mush: { name: 'キノッコ', hp: 36, atk: 18, def: 11, exp: 16, gold: 26, ai: 'poison' },
  armor: { name: 'カゲヨロイ', hp: 54, atk: 28, def: 20, exp: 30, gold: 45, ai: 'charge' },
  golem: { name: '番人コケイワ', hp: 120, atk: 24, def: 16, exp: 60, gold: 90, ai: 'golem', boss: true },
  nox: { name: '霧喰いノクス', hp: 320, atk: 39, def: 22, exp: 0, gold: 0, ai: 'nox', boss: true, big: true },
};

export const CHESTS = {
  'forest:1,1': { gold: 80 },
  'forest:15,11': { item: 'drop', count: 2 },
  'tower:3,8': { item: 'herb', count: 3 },
};
