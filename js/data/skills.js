// 特技と、攻撃の種別・属性・状態異常の名前。

export const KINDS = { phys: '物理', magic: '魔法' };
export const ELEMENTS = { fire: '火', ice: '氷', bolt: '雷', light: '光', dark: '闇' };
export const STATUSES = { poison: '毒', freeze: '凍え', crush: '守り低下' };
// 敵の相性として記録・表示する項目のすべて
export const TRAITS = { ...KINDS, ...ELEMENTS, ...STATUSES };

// type: phys=攻撃力×rate / magic=power+魔力×rate / heal / cure / revive / guard / wall / scan / cover / taunt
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
};
// 全員が最初から使える特技
export const COMMON_SKILLS = ['brace', 'scan'];
