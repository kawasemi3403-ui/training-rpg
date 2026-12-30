// マップの約束ごとと、タイルの判定。地形そのものは js/maps/ に章ごとに置く。
// 通れる: . 地面  , 道  f 花  = 橋  _ 床  v 潮が引くと歩ける所   出入口: E T F X K G H J D
// 通れない: # 木  ^ 岩  ~ 水  r 屋根  w 壁  % 石壁  L 灯籠
// 触れると反応: I 宿屋  W 装備屋  S 道具屋  C 宝箱  Q 泉、people の人、bosses のボス
//
// foes:   [[出現する敵のID（最大4体）], 出やすさ]
// people: {文字: {id: 会話(story.js)のID, look: 姿, gone: この印が立つといなくなる}}
// bosses: {文字: 敵のID}。倒すと立つ印は、敵のIDと同じ名前（ノクスだけは旧版から boss）
// gates:  {文字: {flag, shut}}。印が立つまでは shut の地形として扱う
// theme:  地形の見た目  need: そこにいるために必要な印  clear: 立つと霧が晴れる印
// headroom: 上端の余白（マス）。背の高いボスを上まで見せる
import { CH1 } from './maps/ch1.js';
import { CH2 } from './maps/ch2.js';
import { CH3 } from './maps/ch3.js';

export const MAPS = { ...CH1, ...CH2, ...CH3 };

// 進行の印。前から順に立つ。途中だけが抜けることはない
export const FLAGS = ['quest', 'golem', 'boss', 'road', 'yuzuri', 'crab', 'uta', 'shino', 'cart', 'furnace'];
export const bossFlag = (foeId) => (foeId === 'nox' ? 'boss' : foeId);

const WALKABLE = new Set('.,f=_vETFXKGHJD');

// 進行状況を反映したタイルを返す（倒したボスや旅立った人は消える）
export function tileAt(flags, mapId, x, y) {
  const map = MAPS[mapId];
  const ch = map.rows[y]?.[x];
  if (ch === undefined) return null;
  const gate = map.gates?.[ch];
  if (gate && !flags[gate.flag]) return gate.shut;
  const boss = map.bosses?.[ch];
  if (boss && flags[bossFlag(boss)]) return map.floor;
  const person = map.people?.[ch];
  if (person?.gone && flags[person.gone]) return map.floor;
  return ch;
}
export const isWalkable = (ch) => ch !== null && WALKABLE.has(ch);
export const isExit = (mapId, ch) => ch in MAPS[mapId].exits;
export const chestId = (mapId, x, y) => `${mapId}:${x},${y}`;
