// localStorageへの保存と、セーブ文字列の書き出し・読み込み。
import { COMPANIONS, EXP_TABLE, JOBS, JP_TABLE, PARTY_MAX } from './data/jobs.js';
import { ENEMIES } from './data/enemies.js';
import { GEAR, GEAR_MAX, SLOTS } from './data/gear.js';
import { CHESTS, GOLD_MAX, ITEMS, ITEM_MAX } from './data/items.js';
import { TRAITS } from './data/skills.js';
import { FLAGS, MAPS, isExit, isWalkable, tileAt } from './maps.js';
import { gearProblem, levelForExp, stats, subProblem } from './party.js';
import { migrateV1 } from './migrate.js';
import { isInt, isObj, isUniqueList, isValidName } from './check.js';

export const SAVE_KEY = 'training-rpg:save:v2';
// 旧版の保存先。読むだけで、書き換えも削除もしない
export const OLD_SAVE_KEY = 'training-rpg:save:v1';
const PREFIX = 'TRPG2';
const OLD_PREFIX = 'TRPG1';
const CODE_MAX = 30000;

const has = Object.hasOwn;
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
// どの項目も table にある名前で、値が test を満たす
const everyEntry = (o, table, test) => isObj(o) && Object.entries(o).every(([k, v]) => has(table, k) && test(v));

function validateMember(d, index) {
  if (!isObj(d) || (index === 0 ? d.id !== 'hero' : typeof d.id !== 'string' || !has(COMPANIONS, d.id))) return null;
  if (!isInt(d.exp, 0, EXP_TABLE.at(-1)) || d.lv !== levelForExp(d.exp) || typeof d.poison !== 'boolean') return null;
  const m = pick(d, ['id', 'lv', 'exp', 'hp', 'mp', 'poison']);
  if (index === 0) {
    if (!everyEntry(d.jobs, JOBS, (j) => isObj(j) && isInt(j.jp, 0, JP_TABLE.at(-1)))) return null;
    if (typeof d.job !== 'string' || !has(d.jobs, d.job)) return null;
    m.job = d.job;
    m.jobs = Object.fromEntries(Object.entries(d.jobs).map(([k, j]) => [k, { jp: j.jp, sub: j.sub ?? null }]));
    for (const [job, { sub }] of Object.entries(m.jobs)) {
      if (sub !== null && (typeof sub !== 'string' || subProblem({ ...m, job }, sub))) return null;
    }
  }
  if (!isObj(d.equip)) return null;
  m.equip = {};
  for (const slot of Object.keys(SLOTS)) {
    const id = d.equip[slot] ?? null;
    if (id !== null && (typeof id !== 'string' || !has(GEAR, id) || GEAR[id].slot !== slot || gearProblem(m, id))) return null;
    m.equip[slot] = id;
  }
  const st = stats(m);
  if (!isInt(d.hp, 0, st.maxHp) || !isInt(d.mp, 0, st.maxMp) || (d.hp === 0 && d.poison)) return null;
  return m;
}

// 全項目を調べ、正しければ既知の項目だけを持つ新しい状態を返す。不正なら null。
// 後の版で増えた道具と進行の印は、欠けていても初期値で補う。
export function validate(d) {
  if (!isObj(d) || d.v !== 2 || !isValidName(d.name)) return null;
  if (!isInt(d.gold, 0, GOLD_MAX) || !isInt(d.battles, 0, 1e6) || !isInt(d.time, 0, 1e8)) return null;
  if (!everyEntry(d.items, ITEMS, (n) => isInt(n, 0, ITEM_MAX))) return null;
  // 持ち物の上限は買うときの制限。外した装備が戻ると、装備していた人数分だけ超えることがある
  if (!everyEntry(d.gear, GEAR, (n) => isInt(n, 1, GEAR_MAX + PARTY_MAX))) return null;
  if (!isUniqueList(d.chests, Object.keys(CHESTS))) return null;
  if (!everyEntry(d.dex, ENEMIES, (e) => isObj(e) && isInt(e.kills, 0, 9999) && isUniqueList(e.known, Object.keys(TRAITS)))) return null;

  if (!isObj(d.flags) || !FLAGS.every((k) => ['boolean', 'undefined'].includes(typeof d.flags[k]))) return null;
  const flags = Object.fromEntries(FLAGS.map((k) => [k, d.flags[k] ?? false]));
  // 進行の印は順に立つ。前の印だけが抜けていれば不正
  if (FLAGS.some((k, i) => i > 0 && flags[k] && !flags[FLAGS[i - 1]])) return null;

  if (!Array.isArray(d.party) || !isInt(d.party.length, 1, PARTY_MAX)) return null;
  const party = d.party.map(validateMember);
  if (party.includes(null) || new Set(party.map((m) => m.id)).size !== party.length) return null;
  if (party.every((m) => m.hp === 0)) return null;
  // 仲間は、加入の印が立った人だけが、必ずいる
  if (Object.entries(COMPANIONS).some(([id, c]) => flags[c.flag] !== party.some((m) => m.id === id))) return null;
  // 物語で解放される職業も同じ。後の版で増えた職業は、印が立っていれば補う
  for (const [id, { flag }] of Object.entries(JOBS)) {
    if (!flag) continue;
    if (!flags[flag] && has(party[0].jobs, id)) return null;
    if (flags[flag]) party[0].jobs[id] ??= { jp: 0, sub: null };
  }

  const canBeIn = (id) => typeof id === 'string' && has(MAPS, id) && (!MAPS[id].need || flags[MAPS[id].need]);
  if (!canBeIn(d.map) || !canBeIn(d.inn) || !MAPS[d.inn].respawn) return null;
  if (!isInt(d.x, 0, 99) || !isInt(d.y, 0, 99)) return null;
  const tile = tileAt(flags, d.map, d.x, d.y);
  if (!isWalkable(tile) || isExit(d.map, tile)) return null;

  return {
    ...pick(d, ['v', 'name', 'gold']),
    items: Object.fromEntries(Object.keys(ITEMS).map((k) => [k, d.items[k] ?? 0])),
    gear: { ...d.gear }, flags, chests: [...d.chests],
    ...pick(d, ['map', 'x', 'y', 'inn', 'battles', 'time']),
    dex: Object.fromEntries(Object.entries(d.dex).map(([k, e]) => [k, { kills: e.kills, known: [...e.known] }])),
    party,
  };
}

function storageOf(storage) {
  // 設定によっては localStorage を参照しただけで例外になる
  return storage ?? globalThis.localStorage;
}
const parse = (raw, read) => { try { return read(JSON.parse(raw)); } catch { return null; } };

// status: ok / none / corrupt / unavailable
// ok で migrated なら旧版から変換した状態。corrupt で old があれば、旧版の控えから再開できる
export function load(storage) {
  let raw;
  let oldRaw;
  try {
    raw = storageOf(storage).getItem(SAVE_KEY);
    oldRaw = storageOf(storage).getItem(OLD_SAVE_KEY);
  } catch { return { status: 'unavailable' }; }
  if (raw === null && oldRaw === null) return { status: 'none' };
  const old = oldRaw === null ? null : parse(oldRaw, migrateV1);
  if (raw !== null) {
    const state = parse(raw, validate);
    if (state) return { status: 'ok', state };
    return old ? { status: 'corrupt', old } : { status: 'corrupt' };
  }
  return old ? { status: 'ok', state: old, migrated: true } : { status: 'corrupt' };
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

// 文字列を調べるだけで、保存はしない。{state} か {error} を返す。旧版の文字列は変換する
export function importCode(input) {
  if (typeof input !== 'string') return { error: 'セーブ文字列を 読み取れませんでした。' };
  if (input.length > CODE_MAX) return { error: '文字列が 長すぎます。' };
  const code = input.replace(/\s+/g, '');
  if (!code) return { error: '文字列が 入力されていません。' };
  const parts = code.split('.');
  const read = { [PREFIX]: validate, [OLD_PREFIX]: migrateV1 }[parts[0]];
  if (!read) return { error: /^TRPG\d+$/.test(parts[0]) ? '対応していない版の セーブ文字列です。' : 'このゲームの セーブ文字列では ありません。' };
  const broken = { error: '文字列が 欠けているか、壊れています。もう一度 全体を コピーしてください。' };
  if (parts.length !== 3 || !/^[\w-]+$/.test(parts[1])) return broken;
  if (checksum(`${parts[0]}.${parts[1]}`) !== parts[2]) return broken;
  try {
    const bin = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const state = read(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
    if (!state) return { error: 'セーブの内容が 正しくありません。' };
    return parts[0] === OLD_PREFIX ? { state, migrated: true } : { state };
  } catch { return broken; }
}
