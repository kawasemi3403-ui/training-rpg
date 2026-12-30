// 成長・職業・装備・道具・移動の計算。画面に依存せず、乱数は引数で受け取る。
// s = ゲーム全体の状態、m = 味方1人（s.party の要素。先頭が主人公）
import {
  COMPANIONS, EXP_TABLE, JOBS, JOB_LEVEL_MAX, JP_TABLE, PARTY_MAX, START_JOBS,
} from './data/jobs.js';
import { COMMON_SKILLS, SKILLS } from './data/skills.js';
import { GEAR, GEAR_MAX, SLOTS } from './data/gear.js';
import { GOLD_MAX, ITEMS, ITEM_MAX } from './data/items.js';
import { FLAGS, MAPS } from './maps.js';

export const STAT_KEYS = ['atk', 'def', 'mag', 'spd'];

export function newState(name, job) {
  const [x, y] = MAPS.town.start;
  const hero = {
    id: 'hero', lv: 1, exp: 0, hp: 1, mp: 0, poison: false, job,
    jobs: Object.fromEntries(START_JOBS.map((j) => [j, { jp: 0, sub: null }])),
    equip: { weapon: 'w0', armor: 'a0', acc: null },
  };
  const s = {
    v: 2, name, gold: 30,
    items: { ...Object.fromEntries(Object.keys(ITEMS).map((k) => [k, 0])), herb: 2 },
    gear: {}, flags: Object.fromEntries(FLAGS.map((k) => [k, false])), chests: [],
    map: 'town', x, y, inn: 'town', battles: 0, time: 0, dex: {}, party: [hero],
  };
  fullHeal(s);
  return s;
}

// ---- 人物 ----
export const heroOf = (s) => s.party[0];
export const isHero = (m) => m.id === 'hero';
export const nameOf = (s, m) => (isHero(m) ? s.name : COMPANIONS[m.id].name);
// 能力の基になる表。主人公は職業、仲間は固定
export const profile = (m) => (isHero(m) ? JOBS[m.job] : COMPANIONS[m.id]);
export const roleName = (m) => (isHero(m) ? JOBS[m.job].name : COMPANIONS[m.id].role);

export function stats(m, equip = m.equip) {
  const { base, growth } = profile(m);
  const at = (k) => Math.floor(base[k] + growth[k] * (m.lv - 1) + 1e-9);
  const out = { maxHp: at('hp'), maxMp: at('mp') };
  for (const k of STAT_KEYS) {
    out[k] = at(k);
    for (const slot of Object.keys(SLOTS)) out[k] += GEAR[equip[slot]]?.stats[k] ?? 0;
    out[k] = Math.max(0, out[k]);
  }
  return out;
}

export function healMember(m) {
  const st = stats(m);
  m.hp = st.maxHp; m.mp = st.maxMp; m.poison = false;
}
export const fullHeal = (s) => s.party.forEach(healMember);

export function join(s, id) {
  if (s.party.length >= PARTY_MAX || s.party.some((m) => m.id === id)) return false;
  const lead = heroOf(s);
  const m = { id, lv: lead.lv, exp: lead.exp, hp: 1, mp: 0, poison: false, equip: { ...COMPANIONS[id].equip } };
  healMember(m);
  s.party.push(m);
  return true;
}

const levelIn = (table, n) => {
  let lv = 1;
  while (lv < table.length && n >= table[lv]) lv++;
  return lv;
};
export const levelForExp = (exp) => levelIn(EXP_TABLE, exp);
export const expToNext = (m) => (m.lv >= EXP_TABLE.length ? null : EXP_TABLE[m.lv] - m.exp);
export const jobLevel = (m, job = m.job) => levelIn(JP_TABLE, m.jobs[job]?.jp ?? 0);
export const jpToNext = (m, job = m.job) => {
  const lv = jobLevel(m, job);
  return lv >= JOB_LEVEL_MAX ? null : JP_TABLE[lv] - m.jobs[job].jp;
};

const learned = (table, lv) => table.filter(([l]) => l <= lv).map(([, id]) => id);
// 今の役割で覚えている特技（共通の特技と付け替えた特技は除く）
export const ownSkills = (m) => learned(profile(m).skills, isHero(m) ? jobLevel(m) : m.lv);
export function skillsOf(m) {
  const sub = isHero(m) ? m.jobs[m.job].sub : null;
  return [...ownSkills(m), ...(sub ? [sub] : []), ...COMMON_SKILLS];
}

// 経験値を加え、上がったレベルごとの成長内容を返す。戦闘不能でも成長する
export function gainExp(m, exp) {
  m.exp = Math.min(EXP_TABLE.at(-1), m.exp + exp);
  const ups = [];
  while (m.lv < levelForExp(m.exp)) {
    const before = stats(m);
    m.lv++;
    const after = stats(m);
    const diff = Object.fromEntries(Object.keys(after).map((k) => [k, after[k] - before[k]]));
    if (m.hp > 0) m.hp += diff.maxHp;
    m.mp += diff.maxMp;
    const skills = isHero(m) ? [] : profile(m).skills.filter(([l]) => l === m.lv).map(([, id]) => id);
    ups.push({ lv: m.lv, diff, skills });
  }
  return ups;
}

// 熟練度は今の職業にだけ入る。上がった職業レベルごとに返す
export function gainJp(m, jp) {
  const before = jobLevel(m);
  const j = m.jobs[m.job];
  j.jp = Math.min(JP_TABLE.at(-1), j.jp + jp);
  const ups = [];
  for (let lv = before + 1; lv <= jobLevel(m); lv++) {
    ups.push({ job: m.job, lv, skills: JOBS[m.job].skills.filter(([l]) => l === lv).map(([, id]) => id) });
  }
  return ups;
}

// ---- 職業 ----
export function unlockJob(s, job) { heroOf(s).jobs[job] ??= { jp: 0, sub: null }; }

// 切り捨てるので、何度変更しても割合が増えることはない
const keepRatio = (now, oldMax, newMax) => (now >= oldMax ? newMax : Math.floor((now * newMax) / oldMax));

// 職業を変え、外れて持ち物へ戻った装備のIDを返す。変えられないなら null
export function changeJob(s, job) {
  const m = heroOf(s);
  if (!Object.hasOwn(m.jobs, job) || job === m.job) return null;
  const before = stats(m);
  m.job = job;
  const after = stats(m);
  if (m.hp > 0) m.hp = Math.max(1, keepRatio(m.hp, before.maxHp, after.maxHp));
  m.mp = keepRatio(m.mp, before.maxMp, after.maxMp);
  const removed = [];
  for (const slot of Object.keys(SLOTS)) {
    const id = m.equip[slot];
    if (id && gearProblem(m, id)) { m.equip[slot] = null; addGear(s, id); removed.push(id); }
  }
  return removed;
}
// 実際には変えずに、変更後の主人公を返す（確認画面用）
export function previewJob(s, job) {
  const copy = structuredClone(s);
  const removed = changeJob(copy, job);
  return { m: heroOf(copy), removed };
}

export function subProblem(m, id) {
  if (JOBS[m.job].skills.some(([, k]) => k === id)) return '今の職業の 特技です。';
  const known = Object.keys(m.jobs).some((j) => learned(JOBS[j].skills, jobLevel(m, j)).includes(id));
  return known ? null : 'まだ 覚えていません。';
}
export const subChoices = (m) => Object.keys(m.jobs).filter((j) => j !== m.job)
  .flatMap((j) => learned(JOBS[j].skills, jobLevel(m, j)).map((id) => ({ job: j, id })))
  .filter(({ id }) => !subProblem(m, id));
export function setSub(m, id) {
  if (id !== null && subProblem(m, id)) return false;
  m.jobs[m.job].sub = id;
  return true;
}

// ---- 装備 ----
const fits = (who, m) => who.includes(m.id) || (isHero(m) && who.includes(m.job));
// 装備できない理由。装備できるなら null
export const gearProblem = (m, id) => (fits(GEAR[id].who, m) ? null : `${isHero(m) ? JOBS[m.job].name : COMPANIONS[m.id].name}は 装備できない`);
// 主人公が転職すれば装備できる、解放済みの職業
export const gearJobs = (s, id) => {
  const h = heroOf(s);
  return Object.keys(h.jobs).filter((job) => fits(GEAR[id].who, { id: 'hero', job }));
};
export const gearWho = (id) => GEAR[id].who.map((w) => (w === 'hero' ? '主人公の全職業' : JOBS[w]?.name ?? COMPANIONS[w].name)).join('・');
export const isUsable = (s, id) => gearJobs(s, id).length > 0 || s.party.some((m) => !gearProblem(m, id));

export const ownedGear = (s, id) => (s.gear[id] ?? 0) + s.party.filter((m) => Object.values(m.equip).includes(id)).length;
export function addGear(s, id) { s.gear[id] = (s.gear[id] ?? 0) + 1; }
function takeGear(s, id) { if (--s.gear[id] <= 0) delete s.gear[id]; }

export function equip(s, m, id) {
  if (!s.gear[id] || gearProblem(m, id)) return false;
  const { slot } = GEAR[id];
  takeGear(s, id);
  if (m.equip[slot]) addGear(s, m.equip[slot]);
  m.equip[slot] = id;
  return true;
}
export function unequip(s, m, slot) {
  if (!m.equip[slot]) return false;
  addGear(s, m.equip[slot]);
  m.equip[slot] = null;
  return true;
}
// その装備に替えたときの能力
export const statsWith = (m, id) => stats(m, { ...m.equip, [GEAR[id].slot]: id });

export function gearScore(m, id) {
  const { pref } = profile(m);
  const g = GEAR[id].stats;
  return (g.atk ?? 0) * pref.atk + (g.mag ?? 0) * pref.mag + (g.def ?? 0) + (g.spd ?? 0) * 0.3;
}
// 持っている物から、役割に合う装備を選んで付ける。変えた数を返す
export function equipBest(s, m) {
  let changed = 0;
  for (const slot of Object.keys(SLOTS)) {
    const best = Object.keys(s.gear).filter((id) => GEAR[id].slot === slot && !gearProblem(m, id))
      .sort((a, b) => gearScore(m, b) - gearScore(m, a))[0];
    if (best && (!m.equip[slot] || gearScore(m, best) > gearScore(m, m.equip[slot]))) { equip(s, m, best); changed++; }
  }
  return changed;
}

// ---- 町 ----
export function addGold(s, n) { s.gold = Math.min(GOLD_MAX, s.gold + n); }
export function addItem(s, id, n) { s.items[id] = Math.min(ITEM_MAX, s.items[id] + n); }

export const innPrice = (s) => 4 + heroOf(s).lv * 2;
export function stayInn(s) {
  if (s.gold < innPrice(s)) return false;
  s.gold -= innPrice(s);
  fullHeal(s);
  s.inn = s.map;
  return true;
}
export function buyItem(s, id) {
  if (s.gold < ITEMS[id].price || s.items[id] >= ITEM_MAX) return false;
  s.gold -= ITEMS[id].price;
  s.items[id]++;
  return true;
}
// 買えない理由。買えるなら null
export function buyGearProblem(s, id) {
  if (!isUsable(s, id)) return 'いまの仲間では 装備できない';
  if ((s.gear[id] ?? 0) >= GEAR_MAX) return 'これ以上 持てない';
  if (s.gold < GEAR[id].price) return 'ルクスが 足りない';
  return null;
}
export function buyGear(s, id) {
  if (buyGearProblem(s, id)) return false;
  s.gold -= GEAR[id].price;
  addGear(s, id);
  return true;
}

// ---- 道具と回復（移動中・戦闘中共通）。使えない理由があれば文字列を返す ----
// 味方への効果が、その人に意味を持つかを調べる
function effectProblem(m, { heal, mp, cure, revive }) {
  const st = stats(m);
  if (revive) return m.hp > 0 ? '戦闘不能では ない。' : null;
  if (m.hp <= 0) return '戦闘不能だ。';
  if (heal && m.hp >= st.maxHp) return 'HPは 減っていない。';
  if (mp && m.mp >= st.maxMp) return 'MPは 減っていない。';
  if (cure && !m.poison) return '毒には かかっていない。';
  return null;
}
const skillEffect = (sk) => ({ heal: sk.type === 'heal', cure: sk.type === 'cure', revive: sk.type === 'revive' });
const ALL = (t) => t === 'allies' || t === 'enemies' || t === 'self';

// t を省くと「誰かには使えるか」を調べる
function anyone(s, t, effect) {
  if (t) return effectProblem(t, effect);
  const problems = s.party.map((m) => effectProblem(m, effect));
  if (problems.includes(null)) return null;
  if (effect.revive) return '戦闘不能の 仲間はいない。';
  return problems.find((p) => p !== '戦闘不能だ。') ?? problems[0];
}
export function itemProblem(s, id, t = null) {
  const it = ITEMS[id];
  if (!(s.items[id] > 0)) return 'もっていない。';
  if (it.damage) return null;
  return anyone(s, ALL(it.target) ? null : t, it);
}
export function skillProblem(s, m, id, t = null) {
  const sk = SKILLS[id];
  if (m.mp < sk.mp) return 'MPが 足りない。';
  if (!['heal', 'cure', 'revive'].includes(sk.type)) return null;
  return anyone(s, ALL(sk.target) ? null : t, skillEffect(sk));
}

const restore = (m, n) => {
  const got = Math.min(n, stats(m).maxHp - m.hp);
  m.hp += got;
  return got;
};
// 効果を反映し、人ごとの結果を返す。[{m, text, n}]
function apply(s, targets, effect) {
  return targets.filter((m) => !effectProblem(m, effect)).map((m) => {
    const name = nameOf(s, m);
    if (effect.revive) {
      m.hp = Math.max(1, Math.floor(stats(m).maxHp * effect.revive));
      return { m, n: m.hp, text: `${name}は 立ち上がった！` };
    }
    if (effect.heal) { const n = restore(m, effect.heal); return { m, n, text: `${name}の HPが ${n} 回復した。` }; }
    if (effect.mp) {
      const n = Math.min(effect.mp, stats(m).maxMp - m.mp); m.mp += n;
      return { m, n, text: `${name}の MPが ${n} 回復した。` };
    }
    m.poison = false;
    return { m, n: 0, text: `${name}の 毒が 消えた。` };
  });
}
export function useItem(s, id, t) {
  const it = ITEMS[id];
  s.items[id]--;
  return apply(s, it.target === 'allies' ? s.party : [t], it);
}
export function castSupport(s, m, id, t) {
  const sk = SKILLS[id];
  m.mp -= sk.mp;
  const effect = {
    heal: { heal: Math.floor(sk.power + sk.rate * stats(m).mag) }, cure: { cure: true }, revive: { revive: sk.rate },
  }[sk.type];
  return apply(s, sk.target === 'allies' ? s.party : [t], effect);
}

// ---- 移動 ----
export const SAFE_STEPS = 6;
export const encounterChance = (steps) => (steps <= SAFE_STEPS ? 0 : Math.min(0.25, 0.025 * (steps - SAFE_STEPS)));
export function pickFoes(mapId, rng) {
  const table = MAPS[mapId].foes;
  let r = rng() * table.reduce((a, [, w]) => a + w, 0);
  for (const [ids, w] of table) if ((r -= w) < 0) return ids;
  return table.at(-1)[0];
}
// 移動中の毒。戦闘不能にはしない
export function walkPoison(s) {
  let hurt = false;
  for (const m of s.party) if (m.poison && m.hp > 1) { m.hp--; hurt = true; }
  return hurt;
}
export function defeat(s) {
  s.gold = Math.floor(s.gold / 2);
  fullHeal(s);
  s.map = s.inn;
  [s.x, s.y] = MAPS[s.inn].respawn;
}
