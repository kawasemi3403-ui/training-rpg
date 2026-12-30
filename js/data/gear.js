// 装備。who は装備できる職業または仲間のID。'hero' は主人公のすべての職業を表す。
// 新しい職業にも装備させるときは、who にその職業のIDを足す。どの店で売るかは js/maps/ の shop で決める。

export const SLOTS = { weapon: '武器', armor: '防具', acc: '装飾品' };
export const STAT_NAMES = { atk: '攻撃', def: '防御', mag: '魔力', spd: '素早さ' };

const gear = (slot, name, price, who, stats, el) => ({ slot, name, price, who, stats, ...(el && { el }) });

export const GEAR = {
  // 旧版からある8つ。主人公ならどの職業でも使える
  w0: gear('weapon', '小枝の棒', 0, ['hero'], { atk: 2, mag: 1 }),
  w1: gear('weapon', '青銅の長柄', 60, ['hero'], { atk: 6, mag: 3 }),
  w2: gear('weapon', '鋼の長柄', 190, ['hero'], { atk: 12, mag: 6 }),
  w3: gear('weapon', '灯火の長柄', 420, ['hero'], { atk: 19, mag: 10 }),
  a0: gear('armor', '旅の布服', 0, ['hero'], { def: 1 }),
  a1: gear('armor', '革の胴着', 50, ['hero'], { def: 5 }),
  a2: gear('armor', 'うろこの上着', 170, ['hero'], { def: 10 }),
  a3: gear('armor', '灯守りの外套', 380, ['hero'], { def: 16 }),

  s1: gear('weapon', '見習いの剣', 90, ['sword'], { atk: 9 }),
  s2: gear('weapon', '夜警の大剣', 270, ['sword'], { atk: 16, spd: -1 }),
  m1: gear('weapon', '樫の杖', 90, ['mage'], { atk: 2, mag: 6 }),
  m2: gear('weapon', '霧払いの杖', 270, ['mage'], { atk: 4, mag: 11 }),
  p1: gear('weapon', '鈴の槌', 90, ['priest'], { atk: 7, mag: 5 }),
  p2: gear('weapon', '朝鐘の槌', 270, ['priest'], { atk: 12, mag: 9 }, 'light'),
  b0: gear('weapon', '古い衛兵槍', 0, ['bram'], { atk: 4 }),
  b1: gear('weapon', '樫柄の槍', 80, ['bram'], { atk: 8 }),
  b2: gear('weapon', '門番の大槍', 230, ['bram'], { atk: 14 }),

  ba0: gear('armor', '衛兵の胸当て', 0, ['bram'], { def: 4 }),
  h1: gear('armor', '鎖かたびら', 150, ['sword', 'bram'], { def: 11, spd: -1 }),
  r1: gear('armor', '夜織りの衣', 150, ['mage', 'priest'], { def: 8, mag: 4 }),

  c1: gear('acc', '煤よけの首巻き', 70, ['hero', 'bram', 'yuzuri', 'shino'], { def: 3 }),
  c2: gear('acc', '霧見の耳飾り', 130, ['mage', 'priest', 'yuzuri', 'shino'], { mag: 4, spd: 1 }),

  // 第2章
  s3: gear('weapon', '潮鉄の剣', 520, ['sword'], { atk: 26 }),
  m3: gear('weapon', '真珠の杖', 520, ['mage'], { atk: 6, mag: 19 }),
  p3: gear('weapon', '波音の槌', 520, ['priest'], { atk: 19, mag: 15 }, 'light'),
  l1: gear('weapon', '流木の弓', 480, ['ranger'], { atk: 23, spd: 2 }),
  b3: gear('weapon', '錨鉄の槍', 460, ['bram'], { atk: 22 }),
  y0: gear('weapon', '薬師の杖', 0, ['yuzuri'], { atk: 5, mag: 8 }),
  y1: gear('weapon', '白貝の杖', 460, ['yuzuri'], { atk: 9, mag: 16 }, 'light'),
  a4: gear('armor', '渚の外套', 520, ['hero'], { def: 22 }),
  h2: gear('armor', '潮鉄の胸当て', 480, ['sword', 'bram'], { def: 23, spd: -1 }),
  r2: gear('armor', '水面の衣', 460, ['mage', 'priest', 'yuzuri'], { def: 17, mag: 6 }),
  ya0: gear('armor', '白い前かけ', 0, ['yuzuri'], { def: 9, mag: 2 }),
  c3: gear('acc', '貝がらの守り', 260, ['hero', 'bram', 'yuzuri', 'shino'], { def: 7 }),
  c4: gear('acc', '早瀬の足輪', 340, ['sword', 'ranger', 'bram', 'yuzuri', 'shino'], { def: 2, spd: 6 }),

  // 第3章
  s4: gear('weapon', '煤切りの大剣', 980, ['sword'], { atk: 39, spd: -1 }),
  m4: gear('weapon', '火守りの杖', 980, ['mage'], { atk: 9, mag: 29 }),
  p4: gear('weapon', '炉鎮めの槌', 980, ['priest'], { atk: 30, mag: 23 }, 'light'),
  l2: gear('weapon', '鉄張りの弓', 940, ['ranger'], { atk: 35, spd: 3 }),
  b4: gear('weapon', '坑道守りの槍', 900, ['bram'], { atk: 33 }),
  y2: gear('weapon', '澄み水の杖', 900, ['yuzuri'], { atk: 14, mag: 25 }, 'light'),
  k0: gear('weapon', '霧読みの札', 0, ['shino'], { atk: 3, mag: 14 }),
  k1: gear('weapon', '夜光の札', 900, ['shino'], { atk: 5, mag: 26, spd: 1 }),
  h3: gear('armor', '灰鋼のよろい', 920, ['sword', 'bram'], { def: 34, spd: -1 }),
  r3: gear('armor', '煤払いの衣', 880, ['mage', 'priest', 'yuzuri', 'shino'], { def: 27, mag: 9 }),
  v1: gear('armor', '夜駆けの革着', 860, ['ranger', 'shino'], { def: 29, spd: 2 }),
  ka0: gear('armor', '灰色の旅装', 0, ['shino'], { def: 16, mag: 2 }),
  c5: gear('acc', '火種の指輪', 720, ['hero', 'bram', 'yuzuri', 'shino'], { atk: 7, mag: 7 }),
};
export const GEAR_MAX = 9; // 同じ装備を持てる数（装備中を除く）
