// 道具と宝箱（中身は gold / item と count / gear のどれか）。heal / mp / cure / revive は味方へ、damage は敵へ使う。

export const ITEMS = {
  herb: { name: 'ほたる草', price: 8, target: 'ally', heal: 35, desc: 'HPを35回復' },
  drop: { name: '魔力の雫', price: 22, target: 'ally', mp: 18, desc: 'MPを18回復' },
  antidote: { name: '毒ぬき草', price: 6, target: 'ally', cure: true, desc: '毒を治す' },
  ember: { name: '命の灯', price: 40, target: 'fallen', revive: 0.5, desc: '戦闘不能の味方を 半分のHPで起こす' },
  broth: { name: '灯火の煮こみ', price: 26, target: 'allies', heal: 30, desc: '味方全体の HPを30回復' },
  // MPがなくても魔法と同じ扱いの攻撃ができる
  firepot: { name: '火打ち玉', price: 12, target: 'enemy', damage: 22, kind: 'magic', el: 'fire', desc: '敵1体に 火の魔法攻撃' },
  icepot: { name: '霜の小瓶', price: 18, target: 'enemies', damage: 14, kind: 'magic', el: 'ice', desc: '敵全体に 氷の魔法攻撃' },
  salve: { name: '月見草の軟膏', price: 26, target: 'ally', heal: 90, desc: 'HPを90回復' },
  dew: { name: '魔力の結晶', price: 58, target: 'ally', mp: 50, desc: 'MPを50回復' },
  boltpot: { name: '鳴り石', price: 30, target: 'enemy', damage: 70, kind: 'magic', el: 'bolt', desc: '敵1体に 雷の魔法攻撃' },
  lightpot: { name: '灯り粉', price: 40, target: 'enemies', damage: 60, kind: 'magic', el: 'light', desc: '敵全体に 光の魔法攻撃' },
};
export const ITEM_MAX = 99;
export const GOLD_MAX = 99999;

export const CHESTS = {
  'forest:1,1': { gold: 80 },
  'forest:15,11': { item: 'drop', count: 2 },
  'tower:3,8': { item: 'herb', count: 3 },
  'coast:11,6': { item: 'salve', count: 2 },
  'coast:4,14': { gold: 260 },
  'coast:18,14': { item: 'boltpot', count: 3 },
  'miotsu:13,10': { gear: 'c5' },
  'chapel:1,4': { item: 'dew', count: 1 },
  'chapel:15,4': { gold: 380 },
  'chapel:8,10': { gear: 'c3' },
  'valley:1,1': { item: 'lightpot', count: 3 },
  'valley:4,14': { gold: 520 },
  'valley:19,9': { item: 'salve', count: 3 },
  'valley:19,14': { item: 'ember', count: 2 },
  'mine:1,4': { gear: 'c5' },
  'mine:17,4': { item: 'dew', count: 2 },
  'mine:3,10': { gold: 700 },
  'mine:14,10': { item: 'lightpot', count: 2 },
};
