// 味方と町の人。戦闘用（44×32、左向き）と、マップ用（16×22、4方向）。
import { Pix, R } from './pixel.js';

// hat: かぶり物 / robe: 裾の長い服 / weapon: 持ち物
export const LOOKS = {
  sword: { hair: R.hairBrown, cloth: R.crimson, trim: R.brass, legs: R.navy, hat: 'band', weapon: 'sword', scarf: true },
  mage: { hair: R.hairGrey, cloth: R.violet, trim: R.brass, legs: R.soot, hat: 'brim', robe: true, weapon: 'staff' },
  priest: { hair: R.hairPale, cloth: R.ivory, trim: R.teal, legs: R.teal, hat: 'hood', robe: true, weapon: 'bell' },
  bram: { hair: R.soot, cloth: R.steel, trim: R.navy, legs: R.soot, hat: 'helm', weapon: 'spear', wide: true },
  ranger: { hair: R.hairBrown, cloth: R.moss, trim: R.wood, legs: R.soot, hat: 'cap', weapon: 'bow', scarf: true },
  yuzuri: { hair: R.hairBrown, cloth: R.teal, trim: R.ivory, legs: R.soot, hat: 'veil', robe: true, weapon: 'shell' },
  shino: { hair: R.hairPale, cloth: R.plum, trim: R.mist, legs: R.soot, hat: 'cowl', weapon: 'cards', scarf: true },
  elder: { hair: R.hairGrey, cloth: R.wood, trim: R.brass, legs: R.soot, robe: true, beard: true, weapon: 'cane' },
  youth: { hair: R.hairBrown, cloth: R.teal, trim: R.wood, legs: R.navy },
  woman: { hair: R.crimson, cloth: R.plum, trim: R.ivory, legs: R.soot, robe: true },
  captain: { hair: R.hairGrey, cloth: R.navy, trim: R.brass, legs: R.soot, hat: 'band', beard: true },
  fisher: { hair: R.soot, cloth: R.mist, trim: R.wood, legs: R.wood, hat: 'brim' },
  child: { hair: R.hairBrown, cloth: R.brass, trim: R.wood, legs: R.navy, small: true },
  granny: { hair: R.hairGrey, cloth: R.violet, trim: R.bone, legs: R.soot, robe: true, weapon: 'cane' },
  sailor: { hair: R.hairPale, cloth: R.ivory, trim: R.navy, legs: R.navy, hat: 'band' },
  scholar: { hair: R.soot, cloth: R.bone, trim: R.crimson, legs: R.wood, robe: true, hat: 'hood' },
  foreman: { hair: R.hairBrown, cloth: R.brass, trim: R.soot, legs: R.soot, hat: 'band', beard: true },
  miner: { hair: R.soot, cloth: R.soot, trim: R.brass, legs: R.wood, hat: 'hood' },
};
export const POSES = ['idle', 'attack', 'hurt', 'down'];

function weapon(p, kind, [hx, hy], angle) {
  const a = (angle * Math.PI) / 180;
  const at = (d) => [hx + Math.cos(a) * d, hy - Math.sin(a) * d];
  const pole = (from, to, ramp) => p.line(...at(from), ...at(to), [ramp[1], ramp[2], ramp[3], ramp[2]]);
  if (kind === 'sword') {
    p.line(...at(2), ...at(14), [R.steel[3], R.steel[4], R.steel[4]], 2);
    const [x, y] = at(2);
    p.line(x - Math.sin(a) * 2, y - Math.cos(a) * 2, x + Math.sin(a) * 2, y + Math.cos(a) * 2, R.brass[3]);
    p.line(...at(-2), ...at(1), R.wood[2]);
  } else if (kind === 'staff') {
    pole(-9, 11, R.wood);
    const [x, y] = at(13);
    p.ell(x, y, 2.6, 2.6, R.fire, { light: 0.25 });
    p.dots([[x - 3, y + 1], [x + 3, y + 1], [x - 2, y + 3], [x + 2, y + 3]], R.brass[2]);
  } else if (kind === 'bell') {
    pole(-9, 10, R.wood);
    const [x, y] = at(12);
    p.poly([[x - 2, y - 2], [x + 2, y - 2], [x + 3.5, y + 3], [x - 3.5, y + 3]], R.brass);
    p.set(x, y + 4, R.fire[4]);
  } else if (kind === 'spear') {
    pole(-11, 13, R.wood);
    p.line(...at(13), ...at(16), R.steel[4], 2); p.line(...at(16), ...at(18), R.steel[4]);
  } else if (kind === 'bow') {
    // 弓なりの木と弦。手を中心に縦へ広がる
    for (let i = -10; i <= 10; i++) {
      const bend = 4 * (1 - (i / 10) ** 2);
      const [x, y] = [hx + Math.cos(a) * bend - Math.sin(a) * i, hy - Math.sin(a) * bend - Math.cos(a) * i];
      p.rect(x, y, 2, 1, R.wood[Math.abs(i) > 8 ? 3 : 2]);
      if (i % 2) p.set(hx - Math.sin(a) * i, hy - Math.cos(a) * i, R.ivory[2]);
    }
    p.line(...at(-3), ...at(9), R.bone[3]).line(...at(8), ...at(11), R.steel[4]);
  } else if (kind === 'shell') {
    pole(-9, 9, R.bone);
    const [x, y] = at(11);
    p.ell(x, y, 3.4, 3, R.ivory, { light: 0.2 }).ell(x, y + 0.5, 1.4, 1.4, ['#8fe0d0']).dots([[x - 2, y - 3], [x, y - 4], [x + 2, y - 3]], R.ivory[3]);
  } else if (kind === 'cards') {
    [-0.5, 0, 0.5].forEach((k, i) => {
      const [x, y] = [hx + Math.cos(a + k) * (7 + i), hy - Math.sin(a + k) * (7 + i)];
      p.rect(x - 1, y - 2, 3, 5, R.ivory[3]).rect(x, y - 1, 1, 3, i === 1 ? R.crimson[2] : R.violet[2]);
    });
  }
}

function headwear(p, look, x, y) {
  const { hat, trim } = look;
  if (hat === 'band') p.rect(x - 5, y - 2, 10, 1, trim[3]).rect(x + 4, y - 1, 2, 1, trim[2]).rect(x + 5, y, 2, 2, trim[2]);
  if (hat === 'brim') {
    p.poly([[x - 3, y - 3], [x + 5, y - 3], [x + 6, y - 9], [x + 2, y - 8]], look.cloth, { light: 0.05 });
    p.rect(x - 8, y - 3, 16, 1, look.cloth[2]).rect(x - 7, y - 2, 14, 1, look.cloth[1]).rect(x - 3, y - 4, 8, 1, trim[3]);
  }
  if (hat === 'hood') {
    p.ell(x + 1.5, y - 1, 5.8, 6.2, look.cloth, { only: (i, j) => i > x - 2 || j < y - 3 });
    p.line(x - 2, y - 4, x - 2, y + 3, trim[3]).rect(x + 3, y + 4, 4, 3, look.cloth[1]);
  }
  if (hat === 'helm') {
    p.ell(x + 0.5, y - 1.5, 5.6, 5.4, R.steel, { only: (i, j) => j < y || i > x });
    p.rect(x - 5, y - 1, 6, 1, R.steel[4]).rect(x - 1, y - 9, 2, 3, R.crimson[2]).rect(x + 1, y - 8, 4, 2, R.crimson[1]);
  }
  if (hat === 'cap') {
    p.ell(x + 0.5, y - 2.5, 5.8, 4.2, look.cloth, { light: 0.1, only: (i, j) => j < y - 1 }).rect(x - 8, y - 2, 12, 1, look.cloth[1]);
    p.line(x + 3, y - 5, x + 8, y - 11, [R.crimson[2], R.crimson[3], R.bone[3]]);
  }
  if (hat === 'veil') {
    p.ell(x + 1, y - 1, 5.6, 5.8, look.trim, { only: (i, j) => i > x || j < y - 3 }).rect(x - 4, y - 3, 9, 1, look.cloth[3]);
    p.poly([[x + 3, y + 1], [x + 6, y + 1], [x + 8, y + 10], [x + 4, y + 9]], look.trim, { light: -0.1 });
  }
  if (hat === 'cowl') {
    p.ell(x + 1.5, y - 0.5, 6, 6, look.cloth, { light: -0.05, only: (i, j) => i > x + 1 || j < y - 4 });
    p.line(x - 5, y - 2, x - 1, y - 4, look.hair[3]).line(x - 5, y - 1, x - 3, y - 2, look.hair[2]).rect(x + 5, y + 4, 3, 3, look.trim[2]);
  }
}

// 左側の12ドットは、武器を突き出すための余白
export const REACH = 12;
function figure(look, pose, armed = true) {
  const p = new Pix(32 + REACH, 32);
  p.ox = REACH;
  const g = {
    idle: { head: [15, 9], hip: 16, feet: [12, 19], hand: [9, 18], angle: 100 },
    attack: { head: [12, 10], hip: 16, feet: [8, 23], hand: [7, 16], angle: 172 },
    hurt: { head: [20, 10], hip: 17, feet: [13, 20], hand: [13, 21], angle: 50 },
  }[pose];
  const [hx, hy] = g.head;
  const wide = look.wide ? 1.5 : 0;
  const top = hy + 5;
  if (armed && look.weapon && pose === 'hurt') weapon(p, look.weapon, g.hand, g.angle);
  if (look.scarf) p.poly([[hx + 3, top], [hx + 6, top], [hx + (pose === 'attack' ? 13 : 9), top + 7], [hx + 5, top + 8]], look.cloth, { light: -0.2 });
  // 足、胴、腕の順に重ねる
  if (look.robe) {
    p.rect(g.feet[0] - 1, 28, 4, 2, R.wood[1]).rect(g.feet[1] - 1, 28, 4, 2, R.wood[1]);
    p.poly([[hx - 3, top], [hx + 5, top], [g.feet[1] + 4, 28], [g.feet[0] - 3, 28]], look.cloth);
    p.line(g.feet[0] - 2, 27, g.feet[1] + 3, 27, look.trim[2]).line(hx, top + 1, g.hip - 1, 26, look.trim[1]);
  } else {
    g.feet.forEach((f, i) => {
      const x = g.hip + (i ? 2 : -2);
      p.poly([[x - 1.6, 21], [x + 1.8, 21], [f + 1.8, 28], [f - 1.2, 28]], look.legs, { light: i ? -0.2 : 0 });
      p.rect(f - 3 + i, 27, 5, 3, R.wood[i ? 1 : 2]);
    });
    p.poly([[hx - 3 - wide, top], [hx + 5 + wide, top], [g.hip + 4 + wide, 23], [g.hip - 4 - wide, 23]], look.cloth, { light: 0.05 });
    p.rect(g.hip - 4, 21, 9, 1, look.trim[2]);
  }
  // 顔と髪
  p.rect(hx - 1, hy + 4, 3, 2, R.skin[1]);
  p.ell(hx, hy, 5.2, 5.3, look.hair);
  p.ell(hx - 1.6, hy + 1.2, 3.9, 3.9, R.skin, { light: 0.15 });
  p.line(hx - 4, hy - 3, hx + 1, hy - 3, look.hair[2]).line(hx + 1, hy - 2, hx + 1, hy, look.hair[1]);
  if (pose === 'hurt') p.line(hx - 4, hy + 1, hx - 2, hy + 1, R.soot[0]).line(hx - 3, hy + 4, hx - 2, hy + 4, R.crimson[1]);
  else p.rect(hx - 3, hy, 1, 2, R.soot[0]).set(hx - 3, hy + 4, R.skin[1]);
  headwear(p, look, hx, hy);
  if (wide) p.ell(hx + 5, top + 1.5, 3, 2.6, R.steel, { light: 0.1 }).ell(hx - 3, top + 1.5, 2.8, 2.4, R.steel, { light: 0.2 });
  if (armed && look.weapon && pose !== 'hurt') weapon(p, look.weapon, g.hand, g.angle);
  p.line(hx - 1, top + 2, g.hand[0], g.hand[1], [look.cloth[3], look.cloth[2]], 2).rect(g.hand[0] - 1, g.hand[1] - 1, 3, 3, R.skin[3]);
  if (look.weapon === 'spear' && pose !== 'hurt' && armed) {
    const sx = pose === 'attack' ? 14 : 15;
    p.ell(sx, 20, 4, 5.4, R.navy, { light: 0.15 }).line(sx, 16, sx, 24, R.brass[2]).line(sx - 2, 20, sx + 2, 20, R.brass[2]);
  }
  return p;
}
export function battler(name, pose) {
  const look = LOOKS[name];
  if (pose !== 'down') return figure(look, pose).outline();
  // 倒れた姿は、持ち物を床に置いた横倒し
  const p = new Pix(32 + REACH, 32);
  p.ox = REACH;
  const body = figure(look, 'idle', false).lay();
  if (look.weapon) weapon(p, look.weapon, [12, 29], 178);
  p.ox = 0;
  return p.blit(body, REACH - 2, 9 - REACH).outline();
}

export function walker(name, dir, frame = 0) {
  const look = LOOKS[name];
  const p = new Pix(16, 22);
  const side = dir === 'left' || dir === 'right';
  const step = frame ? 1 : 0;
  const legs = look.robe ? R.wood : look.legs;
  if (side) {
    p.rect(5 - step, 17, 3, 3, legs[2]).rect(8 + step, 17, 3, 3 - step, legs[1]);
    p.poly([[5, 11], [10, 11], [look.robe ? 12 : 10, 17], [look.robe ? 4 : 5, 17]], look.cloth);
    p.rect(6 - step, 13, 2, 4, look.cloth[3]).rect(6 - step, 16, 2, 1, R.skin[3]);
  } else {
    p.rect(5, 17, 3, 3 - step, legs[2]).rect(8, 17, 3, 2 + step, legs[1]);
    p.poly([[4, 11], [11, 11], [look.robe ? 12 : 11, 17], [look.robe ? 3 : 4, 17]], look.cloth);
    p.rect(3, 12 + step, 1, 4, look.cloth[2]).rect(12, 13 - step, 1, 4, look.cloth[1]).set(3, 16 + step, R.skin[3]).set(12, 17 - step, R.skin[2]);
    if (dir === 'down') p.rect(7, 12, 2, 5, look.trim[2]);
  }
  p.ell(7.5, 7, 4.8, 4.9, look.hair);
  if (dir === 'down') {
    p.rect(5, 7, 6, 4, R.skin[3]).rect(5, 10, 6, 1, R.skin[2]).rect(5, 8, 1, 2, R.soot[0]).rect(10, 8, 1, 2, R.soot[0]);
    if (look.beard) p.rect(5, 10, 6, 3, look.hair[3]);
  } else if (side) {
    p.rect(3, 7, 5, 4, R.skin[3]).rect(4, 10, 4, 1, R.skin[2]).rect(4, 8, 1, 2, R.soot[0]);
    if (look.beard) p.rect(3, 10, 4, 3, look.hair[3]);
  }
  if (look.hat === 'band') p.rect(3, 5, 10, 1, look.trim[3]);
  if (look.hat === 'brim') p.poly([[5, 5], [11, 5], [10, 1], [8, 1]], look.cloth).rect(1, 5, 14, 1, look.cloth[3]).rect(2, 6, 12, 1, look.cloth[1]).rect(5, 4, 6, 1, look.trim[3]);
  if (look.hat === 'hood') p.ell(7.5, 6, 5.4, 5.4, look.cloth, { only: (x, y) => dir === 'up' || y < 6 || (side ? x > 8 : x < 4 || x > 11) });
  if (look.hat === 'helm') p.ell(7.5, 5.5, 5.2, 4.8, R.steel, { only: (x, y) => dir === 'up' || y < 7 || (side && x > 8) }).rect(7, 0, 2, 3, R.crimson[2]);
  if (look.hat === 'cap') p.ell(7.5, 4.5, 5.4, 3.6, look.cloth, { light: 0.1, only: (x, y) => y < 6 }).rect(dir === 'up' ? 3 : 2, 6, side ? 9 : 11, 1, look.cloth[1]).line(11, 3, 13, 0, R.crimson[3]);
  if (look.hat === 'veil') p.ell(7.5, 6, 5.4, 5.6, look.trim, { only: (x, y) => dir === 'up' || y < 5 || (side ? x > 8 : x < 4 || x > 11) }).rect(3, 5, side ? 7 : 10, 1, look.cloth[3]);
  if (look.hat === 'cowl') p.ell(7.5, 6, 5.6, 5.6, look.cloth, { only: (x, y) => dir === 'up' || y < 5 || (side ? x > 7 : x < 4 || x > 11) }).rect(5, 6, dir === 'up' ? 0 : side ? 3 : 5, 1, look.hair[3]);
  if (look.weapon === 'bow' && dir === 'up') p.line(4, 10, 11, 17, R.wood[3]).line(4, 10, 4, 17, R.ivory[2]).line(4, 17, 11, 17, R.ivory[1]);
  if (look.weapon && !['sword', 'bow', 'cards'].includes(look.weapon) && dir !== 'up' && !side) p.line(14, 7, 14, 19, R.wood[2]).rect(13, 5, 2, 2, look.weapon === 'staff' ? R.fire[3] : look.weapon === 'spear' ? R.steel[4] : look.weapon === 'shell' ? '#8fe0d0' : R.brass[3]);
  if (look.weapon === 'sword' && dir === 'up') p.line(4, 17, 11, 10, R.steel[3]).line(11, 10, 12, 9, R.brass[3]);
  if (look.small) { // 子どもは胴を縮めて低くする
    const q = new Pix(16, 22);
    for (let y = 0; y < 22; y++) for (let x = 0; x < 16; x++) q.set(x, y, y > 16 ? p.get(x, y) : p.get(x, y - 4));
    q.data.forEach((c, i) => { p.data[i] = c; });
  }
  const out = p.outline();
  return dir === 'right' ? out.flip() : out;
}
