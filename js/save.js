// localStorageへの保存と、セーブ文字列の書き出し・読み込み。
import { ARMORS, CHESTS, EXP_TABLE, GOLD_MAX, ITEMS, ITEM_MAX, JOBS, NAME_MAX, WEAPONS } from './data.js';
import { MAPS, isExit, isWalkable, tileAt } from './maps.js';
import { levelForExp, stats } from './rules.js';

export const SAVE_KEY = 'training-rpg:save:v1';
const PREFIX = 'TRPG1';
const CODE_MAX = 5000;

const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const has = Object.hasOwn;
const isUniqueList = (a, table) =>
  Array.isArray(a) && new Set(a).size === a.length && a.every((k) => typeof k === 'string' && has(table, k));

export const nameLength = (name) => [...name].length;
export const isValidName = (name) =>
  typeof name === 'string' && name.trim() === name && !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(name)
  && isInt(nameLength(name), 1, NAME_MAX);

// 全項目を調べ、正しければ既知の項目だけを持つ新しい状態を返す。不正なら null。
export function validate(d) {
  if (!isObj(d) || d.v !== 1) return null;
  if (!isValidName(d.name) || typeof d.job !== 'string' || !has(JOBS, d.job)) return null;
  if (!isInt(d.exp, 0, EXP_TABLE.at(-1)) || d.lv !== levelForExp(d.exp)) return null;
  if (!isInt(d.gold, 0, GOLD_MAX) || typeof d.poison !== 'boolean') return null;
  if (!isInt(d.battles, 0, 1e6) || !isInt(d.time, 0, 1e8)) return null;

  if (!isUniqueList(d.gear, { ...WEAPONS, ...ARMORS })) return null;
  if (!d.gear.includes('w0') || !d.gear.includes('a0')) return null;
  if (!d.gear.includes(d.weapon) || !has(WEAPONS, d.weapon)) return null;
  if (!d.gear.includes(d.armor) || !has(ARMORS, d.armor)) return null;

  const st = stats(d);
  if (!isInt(d.hp, 1, st.maxHp) || !isInt(d.mp, 0, st.maxMp)) return null;

  if (!isObj(d.items) || !Object.keys(ITEMS).every((k) => has(d.items, k) && isInt(d.items[k], 0, ITEM_MAX))) return null;
  if (!isUniqueList(d.chests, CHESTS)) return null;

  const f = d.flags;
  if (!isObj(f) || !['quest', 'golem', 'boss'].every((k) => typeof f[k] === 'boolean')) return null;
  if ((f.boss && !f.golem) || (f.golem && !f.quest)) return null;

  if (typeof d.map !== 'string' || !has(MAPS, d.map)) return null;
  if (d.map !== 'town' && !f.quest) return null;
  if (d.map === 'tower' && !f.golem) return null;
  if (!isInt(d.x, 0, 99) || !isInt(d.y, 0, 99)) return null;
  const tile = tileAt(f, d.map, d.x, d.y);
  if (!isWalkable(tile) || isExit(d.map, tile)) return null;

  const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
  return {
    ...pick(d, ['v', 'name', 'job', 'lv', 'exp', 'hp', 'mp', 'gold', 'poison', 'weapon', 'armor']),
    gear: [...d.gear], items: pick(d.items, Object.keys(ITEMS)),
    ...pick(d, ['map', 'x', 'y']),
    flags: pick(f, ['quest', 'golem', 'boss']), chests: [...d.chests],
    ...pick(d, ['battles', 'time']),
  };
}

function storageOf(storage) {
  // 設定によっては localStorage を参照しただけで例外になる
  return storage ?? globalThis.localStorage;
}

// status: ok / none / corrupt / unavailable
export function load(storage) {
  let raw;
  try { raw = storageOf(storage).getItem(SAVE_KEY); } catch { return { status: 'unavailable' }; }
  if (raw === null) return { status: 'none' };
  try {
    const state = validate(JSON.parse(raw));
    if (state) return { status: 'ok', state };
  } catch { /* 下で corrupt として扱う */ }
  return { status: 'corrupt' };
}

export function save(state, storage) {
  const clean = validate(state);
  if (!clean) return false;
  try {
    const text = JSON.stringify(clean);
    const st = storageOf(storage);
    st.setItem(SAVE_KEY, text);
    return st.getItem(SAVE_KEY) === text;
  } catch { return false; }
}

// 貼り付け漏れや破損を見つけるための値（改造防止ではない）
function checksum(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

export function exportCode(state) {
  const clean = validate(state);
  if (!clean) throw new Error('invalid state');
  const bytes = new TextEncoder().encode(JSON.stringify(clean));
  const body = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${PREFIX}.${body}.${checksum(`${PREFIX}.${body}`)}`;
}

// 文字列を調べるだけで、保存はしない。{state} か {error} を返す。
export function importCode(input) {
  if (typeof input !== 'string') return { error: 'セーブ文字列を 読み取れませんでした。' };
  if (input.length > CODE_MAX) return { error: '文字列が 長すぎます。' };
  const code = input.replace(/\s+/g, '');
  if (!code) return { error: '文字列が 入力されていません。' };
  const parts = code.split('.');
  if (/^TRPG\d+$/.test(parts[0]) && parts[0] !== PREFIX) {
    return { error: '対応していない版の セーブ文字列です。' };
  }
  if (parts[0] !== PREFIX) return { error: 'このゲームの セーブ文字列では ありません。' };
  const broken = { error: '文字列が 欠けているか、壊れています。もう一度 全体を コピーしてください。' };
  if (parts.length !== 3 || !/^[\w-]+$/.test(parts[1])) return broken;
  if (checksum(`${parts[0]}.${parts[1]}`) !== parts[2]) return broken;
  try {
    const bin = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const state = validate(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
    return state ? { state } : { error: 'セーブの内容が 正しくありません。' };
  } catch { return broken; }
}
