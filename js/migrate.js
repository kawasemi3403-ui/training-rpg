// 旧版（v1、1人旅）のセーブを調べ、いまの形式（v2）へ変換する。
// 上半分の表は公開済みのv1の値を写したもの。ゲームの調整に合わせて変えてはいけない。
import { JOB_LEVEL_MAX, JP_TABLE } from './data/jobs.js';
import { MAPS, isExit, isWalkable, tileAt } from './maps.js';
import { addGear, heroOf, join, newState, stats } from './party.js';
import { isInt, isObj, isUniqueList, isValidName } from './check.js';

const V1_EXP = [0, 14, 42, 90, 165, 275, 420, 600, 820, 1100];
// [HP基礎, HP成長, MP基礎, MP成長]
const V1_JOBS = { sword: [32, 7, 6, 2], mage: [22, 6.3, 16, 5.5], priest: [26, 6.3, 12, 4.5] };
const V1_WEAPONS = ['w0', 'w1', 'w2', 'w3'];
const V1_ARMORS = ['a0', 'a1', 'a2', 'a3'];
const V1_ITEMS = ['herb', 'drop', 'antidote'];
const V1_CHESTS = ['forest:1,1', 'forest:15,11', 'tower:3,8'];
const V1_MAPS = ['town', 'plain', 'forest', 'tower'];
const V1_FLAGS = ['quest', 'golem', 'boss'];

export function isValidV1(d) {
  if (!isObj(d) || d.v !== 1) return false;
  if (!isValidName(d.name) || typeof d.job !== 'string' || !Object.hasOwn(V1_JOBS, d.job)) return false;
  if (!isInt(d.exp, 0, V1_EXP.at(-1)) || d.lv !== V1_EXP.filter((n) => d.exp >= n).length) return false;
  if (!isInt(d.gold, 0, 99999) || typeof d.poison !== 'boolean') return false;
  if (!isInt(d.battles, 0, 1e6) || !isInt(d.time, 0, 1e8)) return false;
  if (!isUniqueList(d.gear, [...V1_WEAPONS, ...V1_ARMORS]) || !d.gear.includes('w0') || !d.gear.includes('a0')) return false;
  if (!d.gear.includes(d.weapon) || !V1_WEAPONS.includes(d.weapon)) return false;
  if (!d.gear.includes(d.armor) || !V1_ARMORS.includes(d.armor)) return false;
  const [hp, hpUp, mp, mpUp] = V1_JOBS[d.job];
  if (!isInt(d.hp, 1, Math.floor(hp + hpUp * (d.lv - 1))) || !isInt(d.mp, 0, Math.floor(mp + mpUp * (d.lv - 1)))) return false;
  if (!isObj(d.items) || !V1_ITEMS.every((k) => isInt(d.items[k], 0, 99))) return false;
  if (!isUniqueList(d.chests, V1_CHESTS)) return false;
  const f = d.flags;
  if (!isObj(f) || !V1_FLAGS.every((k) => typeof f[k] === 'boolean')) return false;
  if ((f.boss && !f.golem) || (f.golem && !f.quest)) return false;
  if (!V1_MAPS.includes(d.map) || !isInt(d.x, 0, 99) || !isInt(d.y, 0, 99)) return false;
  return (d.map === 'town' || f.quest) && (d.map !== 'tower' || f.golem);
}

// 正しいv1ならv2の状態を返す。不正なら null
export function migrateV1(d) {
  if (!isValidV1(d)) return null;
  const s = newState(d.name, d.job);
  const m = heroOf(s);
  m.lv = d.lv; m.exp = d.exp; m.poison = d.poison;
  // v1の特技はレベルで覚えた。同じ職業レベルにするので、覚えた特技は失われない
  m.jobs[d.job].jp = JP_TABLE[Math.min(d.lv, JOB_LEVEL_MAX) - 1];
  m.equip.weapon = d.weapon; m.equip.armor = d.armor;
  for (const id of d.gear) if (id !== d.weapon && id !== d.armor) addGear(s, id);
  const st = stats(m);
  m.hp = Math.min(d.hp, st.maxHp); m.mp = Math.min(d.mp, st.maxMp);
  s.gold = d.gold; s.battles = d.battles; s.time = d.time;
  for (const k of V1_ITEMS) s.items[k] = d.items[k];
  for (const k of V1_FLAGS) s.flags[k] = d.flags[k];
  s.chests = [...d.chests];
  if (s.flags.quest) join(s, 'bram');
  // 地形が変わって立てない場所なら、町の入口から始める
  const tile = tileAt(s.flags, d.map, d.x, d.y);
  if (isWalkable(tile) && !isExit(d.map, tile)) { s.map = d.map; s.x = d.x; s.y = d.y; }
  return s;
}
