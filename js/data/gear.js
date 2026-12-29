// 装備。who は装備できる職業または仲間のID。'hero' は主人公のすべての職業を表す。
// 新しい職業にも装備させるときは、who にその職業のIDを足す。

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

  c1: gear('acc', '煤よけの首巻き', 70, ['hero', 'bram'], { def: 3 }),
  c2: gear('acc', '霧見の耳飾り', 130, ['mage', 'priest'], { mag: 4, spd: 1 }),
};
export const GEAR_MAX = 9; // 同じ装備を持てる数（装備中を除く）
