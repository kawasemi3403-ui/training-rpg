// 道具と宝箱。heal / mp / cure / revive は味方へ、damage は敵へ使う。

export const ITEMS = {
  herb: { name: 'ほたる草', price: 8, target: 'ally', heal: 35, desc: 'HPを35回復' },
  drop: { name: '魔力の雫', price: 22, target: 'ally', mp: 18, desc: 'MPを18回復' },
  antidote: { name: '毒ぬき草', price: 6, target: 'ally', cure: true, desc: '毒を治す' },
  ember: { name: '命の灯', price: 40, target: 'fallen', revive: 0.5, desc: '戦闘不能の味方を 半分のHPで起こす' },
  broth: { name: '灯火の煮こみ', price: 26, target: 'allies', heal: 30, desc: '味方全体の HPを30回復' },
  // MPがなくても魔法と同じ扱いの攻撃ができる
  firepot: { name: '火打ち玉', price: 12, target: 'enemy', damage: 22, kind: 'magic', el: 'fire', desc: '敵1体に 火の魔法攻撃' },
  icepot: { name: '霜の小瓶', price: 18, target: 'enemies', damage: 14, kind: 'magic', el: 'ice', desc: '敵全体に 氷の魔法攻撃' },
};
export const ITEM_MAX = 99;
export const GOLD_MAX = 99999;

export const CHESTS = {
  'forest:1,1': { gold: 80 },
  'forest:15,11': { item: 'drop', count: 2 },
  'tower:3,8': { item: 'herb', count: 3 },
};
