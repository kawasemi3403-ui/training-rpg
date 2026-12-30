// 敵の数値と相性。
// aff は 項目: 倍率。1.5=弱点 / 0.5=耐性 / 0.25=強い耐性 / 0=無効。書かない項目は 1。
// 種別（phys, magic）と属性（fire…）はダメージに、状態異常（poison…）はかかる確率に掛ける。
//
// 物理無効（phys: 0）は、魔法役の仲間が加わった後の敵だけに使う（tests/data.test.mjs で検査）。
//
// ai が 'moves' の敵は、moves の上から順に行動を選ぶ。どれも選ばれなければ通常攻撃をする。
//   いつ:   p=確率 / every, at=「every 回に1回、at 番目」に必ず / rage=後半だけ
//   何を:   kind: phys（攻撃力×rate）/ magic（魔力×rate）/ heal（仲間の敵を rate の割合だけ回復）/ charge（溜めて次の番に release）
//   どう:   all=味方全体 / hits=回数 / el=属性 / poison=毒にする確率 / text=表示 / se=効果音
// rage: {at, text, up} は、体力が at の割合を切ったときに一度だけ起こる変化。up は攻撃と魔力の倍率。受けた弱体も消える。
// song はその敵だけの曲。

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
  nox: { name: '霧喰いノクス', hp: 640, atk: 40, def: 12, mag: 23, spd: 9, exp: 0, gold: 0, jp: 30, ai: 'nox', boss: true, big: true, song: 'lastboss', aff: { light: 1.5, dark: 0.5, ice: 0.5, poison: 0.5, freeze: 0.3 } },

  // ---- 第2章 ----
  gull: { name: '灰羽カモメ', hp: 56, atk: 48, def: 14, mag: 14, spd: 21, exp: 20, gold: 30, jp: 3, ai: 'moves', aff: { bolt: 1.5, ice: 0.5 },
    moves: [{ p: 0.3, kind: 'phys', hits: 2, rate: 0.72, text: 'は 風に乗って 2回ついばんだ！' }] },
  shell: { name: '灯かぶり', hp: 68, atk: 46, def: 34, mag: 16, spd: 6, exp: 24, gold: 36, jp: 4, ai: 'moves', aff: { phys: 0.5, magic: 1.5, crush: 1.5, fire: 0.5 },
    moves: [{ p: 0.3, kind: 'phys', rate: 1.3, text: 'は はさみを たたきつけた！' }] },
  kelp: { name: '藻がらみ', hp: 76, atk: 45, def: 18, mag: 20, spd: 7, exp: 24, gold: 34, jp: 4, ai: 'moves', aff: { fire: 1.5, ice: 0.5, poison: 0 },
    moves: [{ p: 0.35, kind: 'phys', rate: 0.7, poison: 1, text: 'は 毒のしずくごと からみついた！' }] },
  drown: { name: '沈み水夫', hp: 84, atk: 50, def: 20, mag: 14, spd: 9, exp: 28, gold: 42, jp: 4, ai: 'moves', aff: { light: 1.5, dark: 0.5, poison: 0 },
    moves: [{ p: 0.25, kind: 'charge', text: 'は 重い櫂を ふりかぶった。', release: { kind: 'phys', rate: 1.6, text: 'は 櫂を ふりおろした！' } }] },
  urchin: { name: 'とげ睡蓮', hp: 82, atk: 50, def: 16, mag: 18, spd: 6, exp: 30, gold: 44, jp: 4, ai: 'moves', aff: { magic: 0.25, crush: 1.5, freeze: 0.5 },
    moves: [{ p: 0.3, kind: 'phys', all: true, rate: 0.62, text: 'は 針を まきちらした！' }] },
  bell: { name: '溺れ鐘', hp: 90, atk: 48, def: 30, mag: 24, spd: 5, exp: 32, gold: 46, jp: 5, ai: 'moves', aff: { phys: 0.5, bolt: 1.5, poison: 0, dark: 0.5 },
    moves: [{ p: 0.4, kind: 'magic', all: true, rate: 0.72, el: 'dark', text: 'は 水の底から 鳴りひびいた！', se: 'toll' }] },
  veil: { name: '白波の影', hp: 60, atk: 40, def: 10, mag: 26, spd: 15, exp: 32, gold: 44, jp: 5, ai: 'moves', aff: { phys: 0, light: 1.5, fire: 1.5, ice: 0.5, poison: 0, crush: 0 },
    moves: [{ p: 0.6, kind: 'magic', rate: 1.05, el: 'ice', text: 'は 冷たい手で なでた！' }] },
  candle: { name: '濡れろうそく', hp: 62, atk: 42, def: 14, mag: 25, spd: 12, exp: 28, gold: 42, jp: 4, ai: 'moves', aff: { bolt: 1.5, fire: 0.25, ice: 0.5 },
    moves: [{ p: 0.3, kind: 'heal', rate: 0.25, text: 'は 青い火で 仲間を てらした。' }, { p: 0.35, kind: 'magic', rate: 0.95, el: 'fire', text: 'は 熱いろうを とばした！' }] },

  crab: { name: '錨引きザンガ', hp: 1050, atk: 59, def: 34, mag: 20, spd: 8, exp: 190, gold: 360, jp: 18, ai: 'moves', boss: true, aff: { bolt: 1.5, fire: 0.5, poison: 0.5, freeze: 0.3, dull: 0.5 },
    rage: { at: 0.45, up: 1.12, text: 'の 目が 赤くにごった！ 錨を ふりまわしている！' },
    moves: [
      { every: 4, at: 3, kind: 'charge', text: 'は 錨の鎖を たぐりよせた。', release: { kind: 'phys', all: true, rate: 1.05, text: 'の 錨なげ！' } },
      { p: 0.25, kind: 'magic', all: true, rate: 0.95, text: 'は 海水を あびせかけた！', se: 'water' },
      { p: 0.3, rage: true, kind: 'phys', hits: 2, rate: 0.8, text: 'は はさみを ふりまわした！' },
    ] },
  uta: { name: '水底のウタカタ', hp: 1700, atk: 64, def: 24, mag: 39, spd: 13, exp: 420, gold: 700, jp: 30, ai: 'moves', boss: true, big: true, song: 'keeper', aff: { fire: 1.5, light: 0.5, ice: 0.5, poison: 0.5, freeze: 0.3, dull: 0.5 },
    rage: { at: 0.5, up: 1.12, text: 'の 歌が 悲鳴に 変わった！ 水が 逆巻きはじめる！' },
    moves: [
      { every: 4, at: 2, kind: 'charge', text: 'は 深く 息を 吸いこんだ。', release: { kind: 'magic', all: true, rate: 1.45, el: 'ice', text: 'の 大うねり！', se: 'water' } },
      { p: 0.3, kind: 'magic', all: true, rate: 0.85, el: 'dark', text: 'は 眠りの歌を うたった！', se: 'toll' },
      { p: 0.2, rage: true, kind: 'heal', rate: 0.05, text: 'は 抱いた灯に ほおを よせた。' },
      { p: 0.3, kind: 'phys', hits: 2, rate: 0.75, text: 'は 長い髪で 打ちすえた！' },
    ] },

  // ---- 第3章 ----
  sooty: { name: '煤わらし', hp: 112, atk: 66, def: 22, mag: 26, spd: 15, exp: 48, gold: 48, jp: 4, ai: 'moves', aff: { light: 1.5, ice: 1.5, fire: 0.5, dark: 0.5 },
    moves: [{ p: 0.25, kind: 'magic', rate: 0.95, el: 'dark', text: 'は 煤を なげつけた！', se: 'soot' }] },
  bat: { name: '炭コウモリ', hp: 116, atk: 68, def: 20, mag: 24, spd: 25, exp: 50, gold: 50, jp: 4, ai: 'moves', aff: { bolt: 1.5, light: 1.5, dark: 0.5 },
    moves: [{ p: 0.35, kind: 'phys', hits: 2, rate: 0.7, text: 'は くらやみから 2回おそってきた！' }] },
  mole: { name: '掘り爪モグラ', hp: 172, atk: 72, def: 30, mag: 18, spd: 9, exp: 62, gold: 66, jp: 5, ai: 'moves', aff: { ice: 1.5, light: 1.5, bolt: 0.25, freeze: 0.5 },
    moves: [{ p: 0.28, kind: 'charge', text: 'は 地面に もぐった。', release: { kind: 'phys', rate: 1.6, text: 'は 足もとから とびだした！' } }] },
  grub: { name: '火食い虫', hp: 134, atk: 64, def: 24, mag: 28, spd: 8, exp: 52, gold: 52, jp: 4, ai: 'moves', aff: { ice: 1.5, fire: 0, poison: 1.5, freeze: 1.5 },
    moves: [{ p: 0.35, kind: 'magic', rate: 1, el: 'fire', text: 'は 火花を はきだした！' }] },
  pick: { name: 'さびツルハシ', hp: 146, atk: 78, def: 26, mag: 16, spd: 13, exp: 70, gold: 72, jp: 5, ai: 'moves', aff: { magic: 0.25, crush: 1.5, poison: 0 },
    moves: [{ p: 0.3, kind: 'phys', rate: 1.3, text: 'は 高く とびあがって 打ちおろした！' }] },
  lamp: { name: '割れカンテラ', hp: 122, atk: 58, def: 22, mag: 33, spd: 16, exp: 66, gold: 68, jp: 5, ai: 'moves', aff: { phys: 0.5, ice: 1.5, fire: 0, crush: 0 },
    moves: [{ p: 0.3, kind: 'magic', all: true, rate: 0.72, el: 'fire', text: 'は 燃える油を ふりまいた！' }, { p: 0.35, kind: 'magic', rate: 1.05, el: 'fire', text: 'は 火を ふいた！' }] },
  haze: { name: '煤けむり', hp: 116, atk: 56, def: 14, mag: 34, spd: 11, exp: 72, gold: 70, jp: 5, ai: 'moves', aff: { phys: 0, light: 1.5, ice: 1.5, dark: 0.5, poison: 0, crush: 0, freeze: 0.5 },
    moves: [{ p: 0.35, kind: 'magic', rate: 0.8, el: 'dark', poison: 0.7, text: 'は のどに からみついた！', se: 'soot' }, { p: 0.3, kind: 'magic', rate: 1, el: 'dark', text: 'は 黒く ふくれあがった！', se: 'soot' }] },
  slag: { name: '溶けガメ', hp: 150, atk: 70, def: 56, mag: 30, spd: 4, exp: 80, gold: 80, jp: 6, ai: 'moves', aff: { phys: 0.25, ice: 1.5, fire: 0, bolt: 1.5, poison: 0.5 },
    moves: [{ p: 0.3, kind: 'magic', rate: 1.1, el: 'fire', text: 'は 溶けた石を はいた！' }] },

  cart: { name: '轟輪ガラドマ', hp: 2100, atk: 82, def: 44, mag: 32, spd: 15, exp: 620, gold: 900, jp: 26, ai: 'moves', boss: true, aff: { bolt: 1.5, ice: 1.5, fire: 0.5, dark: 0.5, poison: 0, freeze: 0.3, dull: 0.5 },
    rage: { at: 0.45, up: 1.1, text: 'の 車輪が 火花を あげた！ 止まる気配がない！' },
    moves: [
      { every: 3, at: 2, kind: 'charge', text: 'は 坂の上まで さがっていく。', release: { kind: 'phys', all: true, rate: 1.1, text: 'の 大暴走！' } },
      { p: 0.25, kind: 'phys', all: true, rate: 0.68, text: 'は 積んだ石を ぶちまけた！' },
      { p: 0.3, kind: 'phys', hits: 2, rate: 0.8, text: 'は 行ったり来たり はねとばした！' },
    ] },
  furnace: { name: '炉の主オキビ', hp: 3400, atk: 88, def: 38, mag: 50, spd: 14, exp: 0, gold: 1400, jp: 40, ai: 'moves', boss: true, big: true, song: 'keeper', aff: { ice: 1.5, light: 1.5, fire: 0.25, dark: 0.5, poison: 0.5, freeze: 0.3, dull: 0.5 },
    rage: { at: 0.5, up: 1.12, text: 'の 炉口が ひらいた！ 坑道が 赤く 染まる！' },
    moves: [
      { every: 4, at: 3, kind: 'charge', text: 'は 煤石を のみこんだ。', release: { kind: 'magic', all: true, rate: 1.45, el: 'fire', text: 'の 大噴火！' } },
      { p: 0.25, kind: 'magic', all: true, rate: 0.8, el: 'dark', poison: 0.3, text: 'は 黒い煤を ふきあげた！', se: 'soot' },
      { p: 0.2, rage: true, kind: 'magic', rate: 1.6, el: 'fire', text: 'は まっ白な火を はいた！' },
      { p: 0.3, kind: 'phys', rate: 1.25, text: 'は 鉄の腕を ふりおろした！' },
    ] },
};
