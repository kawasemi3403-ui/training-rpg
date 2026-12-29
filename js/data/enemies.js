// 敵の数値と相性。
// aff は 項目: 倍率。1.5=弱点 / 0.5=耐性 / 0.25=強い耐性 / 0=無効。書かない項目は 1。
// 種別（phys, magic）と属性（fire…）はダメージに、状態異常（poison…）はかかる確率に掛ける。
//
// 物理無効（phys: 0）は、魔法役の仲間が加わった後の敵だけに使う（tests/data.test.mjs で検査）。

export const ENEMIES = {
  puru: { name: 'ぷるもち', hp: 15, atk: 10, def: 4, mag: 4, spd: 5, exp: 4, gold: 7, jp: 2, ai: 'normal', aff: { bolt: 1.5 } },
  toge: { name: 'トゲマル', hp: 18, atk: 12, def: 11, mag: 3, spd: 4, exp: 6, gold: 9, jp: 2, ai: 'normal', aff: { fire: 1.5, ice: 0.5 } },
  crow: { name: '煤ガラス', hp: 14, atk: 12, def: 3, mag: 4, spd: 12, exp: 6, gold: 9, jp: 2, ai: 'normal', aff: { bolt: 1.5, dark: 0.5 } },

  moth: { name: 'ヨルバネ', hp: 28, atk: 17, def: 8, mag: 8, spd: 13, exp: 9, gold: 15, jp: 3, ai: 'double', aff: { fire: 1.5, light: 1.5, dark: 0.5 } },
  mush: { name: 'キノッコ', hp: 36, atk: 19, def: 11, mag: 8, spd: 5, exp: 10, gold: 17, jp: 3, ai: 'poison', aff: { fire: 1.5, poison: 0 } },
  jelly: { name: '霧くらげ', hp: 26, atk: 15, def: 6, mag: 14, spd: 7, exp: 11, gold: 18, jp: 3, ai: 'chill', aff: { phys: 0.25, magic: 1.5, ice: 0.5, crush: 0 } },

  armor: { name: 'カゲヨロイ', hp: 52, atk: 28, def: 20, mag: 5, spd: 6, exp: 20, gold: 30, jp: 4, ai: 'charge', aff: { light: 1.5, dark: 0.5, poison: 0 } },
  slate: { name: '石うつし', hp: 44, atk: 25, def: 10, mag: 8, spd: 4, exp: 18, gold: 28, jp: 4, ai: 'normal', aff: { magic: 0.25, poison: 0, freeze: 0.5 } },
  wisp: { name: '迷い火', hp: 34, atk: 18, def: 8, mag: 17, spd: 14, exp: 17, gold: 28, jp: 4, ai: 'flame', aff: { phys: 0.5, fire: 0.25, ice: 1.5, crush: 0 } },

  golem: { name: '番人コケイワ', hp: 300, atk: 32, def: 16, mag: 5, spd: 5, exp: 60, gold: 120, jp: 15, ai: 'golem', boss: true, aff: { ice: 1.5, bolt: 0.5, poison: 0, freeze: 0.3 } },
  nox: { name: '霧喰いノクス', hp: 640, atk: 40, def: 12, mag: 23, spd: 9, exp: 0, gold: 0, jp: 30, ai: 'nox', boss: true, big: true, aff: { light: 1.5, dark: 0.5, ice: 0.5, poison: 0.5, freeze: 0.3 } },
};
