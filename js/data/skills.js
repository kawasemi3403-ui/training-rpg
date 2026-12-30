// 特技と、攻撃の種別・属性・状態異常の名前。

export const KINDS = { phys: '物理', magic: '魔法' };
export const ELEMENTS = { fire: '火', ice: '氷', bolt: '雷', light: '光', dark: '闇' };
export const STATUSES = { poison: '毒', freeze: '凍え', crush: '守り低下', dull: '攻め低下' };
// 敵の相性として記録・表示する項目のすべて
export const TRAITS = { ...KINDS, ...ELEMENTS, ...STATUSES };

// type: phys=攻撃力×rate / magic=power+魔力×rate / hex=状態異常だけ / heal / cure / revive / guard / wall / scan / cover / taunt
// target: enemy / enemies / ally / allies / self / fallen（戦闘不能の味方）
// status: [状態異常, 確率]。field: 移動中にも使える
export const SKILLS = {
  brace: { name: 'みがまえる', mp: 0, type: 'guard', target: 'self', desc: '次の番まで 被害を半分にする' },
  scan: { name: '見きわめる', mp: 0, type: 'scan', target: 'enemy', desc: '敵の弱点と耐性を すべて見破る' },

  smash: { name: '強打', mp: 2, type: 'phys', target: 'enemy', rate: 1.6, desc: '力をこめた重い一撃' },
  sweep: { name: 'なぎ払い', mp: 4, type: 'phys', target: 'enemies', rate: 0.85, desc: '敵全体への 物理攻撃' },
  crush: { name: 'よろい崩し', mp: 3, type: 'phys', target: 'enemy', rate: 1.1, status: ['crush', 1], desc: '攻撃し、敵の守りを下げる' },
  ember: { name: '火走り', mp: 4, type: 'phys', el: 'fire', target: 'enemy', rate: 1.5, desc: '刃に火をまとわせて斬る' },
  combo: { name: '三日月連撃', mp: 5, type: 'phys', target: 'enemy', rate: 0.85, hits: 3, desc: 'すばやい3回攻撃' },
  dawn: { name: '夜明けの太刀', mp: 9, type: 'phys', el: 'light', target: 'enemy', rate: 2.6, desc: '光をやどした渾身の一太刀' },

  spark: { name: '火花', mp: 2, type: 'magic', el: 'fire', target: 'enemy', power: 5, rate: 1, desc: '小さな火の術' },
  mist: { name: '毒の霧', mp: 3, type: 'magic', el: 'dark', target: 'enemy', power: 3, rate: 0.8, status: ['poison', 0.8], desc: '闇の霧で 毒にする' },
  ice: { name: '氷のつぶて', mp: 4, type: 'magic', el: 'ice', target: 'enemy', power: 8, rate: 1.2, status: ['freeze', 0.3], desc: '敵の動きを止めることがある' },
  frost: { name: '霜の輪', mp: 6, type: 'magic', el: 'ice', target: 'enemies', power: 5, rate: 0.95, desc: '敵全体を 氷で包む' },
  thunder: { name: '雷鳴', mp: 7, type: 'magic', el: 'bolt', target: 'enemy', power: 16, rate: 1.75, desc: '強力ないかずちの術' },
  storm: { name: '荒天', mp: 11, type: 'magic', el: 'bolt', target: 'enemies', power: 14, rate: 1.4, desc: '敵全体に いかずちを落とす' },

  heal: { name: 'いやし', mp: 3, type: 'heal', target: 'ally', power: 14, rate: 1.7, field: true, desc: '味方1人の HPを回復する' },
  purify: { name: '清めの火', mp: 2, type: 'cure', target: 'ally', field: true, desc: '味方1人の 毒を治す' },
  light: { name: '聖なる光', mp: 3, type: 'magic', el: 'light', target: 'enemy', power: 8, rate: 1.35, desc: '光で敵を照らす' },
  circle: { name: '灯の輪', mp: 7, type: 'heal', target: 'allies', power: 10, rate: 1.2, field: true, desc: '味方全体の HPを回復する' },
  prayer: { name: '守りの祈り', mp: 5, type: 'wall', target: 'allies', turns: 3, desc: '3巡の間、味方全体の被害を減らす' },
  recall: { name: '灯呼び', mp: 9, type: 'revive', target: 'fallen', rate: 0.5, field: true, desc: '戦闘不能の味方を 起こす' },

  cover: { name: 'かばう', mp: 0, type: 'cover', target: 'ally', desc: '次の番まで 味方1人の身代わりになる' },
  bash: { name: '盾打ち', mp: 2, type: 'phys', target: 'enemy', rate: 1.3, status: ['freeze', 0.35], desc: '盾でなぐり、足を止めることがある' },
  taunt: { name: '名のり', mp: 3, type: 'taunt', target: 'self', turns: 2, desc: '身がまえて 敵の狙いを引きつける' },
  quake: { name: '地ならし', mp: 6, type: 'phys', target: 'enemies', rate: 1, desc: '敵全体への 物理攻撃' },

  twinshot: { name: '二本射ち', mp: 2, type: 'phys', target: 'enemy', rate: 0.85, hits: 2, desc: 'すばやい2回攻撃' },
  venom: { name: '毒矢', mp: 3, type: 'phys', target: 'enemy', rate: 1.1, status: ['poison', 0.9], desc: '攻撃し、毒にする' },
  pin: { name: '足止め射ち', mp: 3, type: 'phys', target: 'enemy', rate: 1.1, status: ['freeze', 0.5], desc: '敵の動きを止めることがある' },
  rain: { name: '矢しぐれ', mp: 5, type: 'phys', target: 'enemies', rate: 0.95, desc: '敵全体への 物理攻撃' },
  boltshot: { name: '鳴り矢', mp: 6, type: 'phys', el: 'bolt', target: 'enemy', rate: 1.9, desc: 'いかずちをまとった矢' },
  fangs: { name: '群れ狩り', mp: 9, type: 'phys', target: 'enemy', rate: 0.85, hits: 4, desc: '目にもとまらぬ4回攻撃' },

  mend: { name: '手当て', mp: 3, type: 'heal', target: 'ally', power: 20, rate: 1.8, field: true, desc: '味方1人の HPを回復する' },
  glint: { name: '灯り玉', mp: 3, type: 'magic', el: 'light', target: 'enemy', power: 10, rate: 1.4, desc: '光の玉を ぶつける' },
  rinse: { name: '洗い清め', mp: 3, type: 'cure', target: 'allies', field: true, desc: '味方全体の 毒を治す' },
  rouse: { name: '呼び起こし', mp: 8, type: 'revive', target: 'fallen', rate: 0.6, field: true, desc: '戦闘不能の味方を 起こす' },
  tide: { name: '満ち潮', mp: 9, type: 'heal', target: 'allies', power: 18, rate: 1.3, field: true, desc: '味方全体の HPを回復する' },
  ward: { name: '波よけ', mp: 6, type: 'wall', target: 'allies', turns: 3, desc: '3巡の間、味方全体の被害を減らす' },
  whiterain: { name: '白い雨', mp: 10, type: 'magic', el: 'light', target: 'enemies', power: 14, rate: 1.2, desc: '敵全体に 光を降らせる' },
  deepmend: { name: '深い手当て', mp: 9, type: 'heal', target: 'ally', power: 60, rate: 3, field: true, desc: '味方1人の HPを大きく回復する' },

  cinder: { name: '火の粉まき', mp: 5, type: 'magic', el: 'fire', target: 'enemies', power: 8, rate: 1, desc: '敵全体を 火の粉でつつむ' },
  daze: { name: '力ぬきの霧', mp: 5, type: 'hex', target: 'enemies', status: ['dull', 0.85], desc: '敵全体の 攻撃と魔力を下げる' },
  unravel: { name: '守りほどき', mp: 5, type: 'hex', target: 'enemies', status: ['crush', 0.85], desc: '敵全体の 守りを下げる' },
  rime: { name: '霜走り', mp: 8, type: 'magic', el: 'ice', target: 'enemies', power: 14, rate: 1.15, desc: '敵全体を 霜でおおう' },
  murk: { name: 'よどみ', mp: 9, type: 'magic', el: 'dark', target: 'enemies', power: 12, rate: 1.05, status: ['poison', 0.6], desc: '闇の霧で 敵全体を毒にする' },
  needle: { name: '影ぬい針', mp: 7, type: 'magic', el: 'dark', target: 'enemy', power: 26, rate: 2.2, desc: '闇をとがらせて つらぬく' },
  nightfall: { name: '夜のとばり', mp: 15, type: 'magic', el: 'dark', target: 'enemies', power: 26, rate: 1.6, desc: '敵全体を 深い闇に沈める' },
};
// 全員が最初から使える特技
export const COMMON_SKILLS = ['brace', 'scan'];
