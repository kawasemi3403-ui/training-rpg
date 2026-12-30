// 自動プレイで難易度を測る: node tests/balance.mjs [1条件あたりの回数]
// 開始3職業 ×「通常攻撃中心」「職業変更と弱点を活用」の6条件を並列に動かし、第1章から第3章までを通す。
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { SKILLS } from '../js/data/skills.js';
import { GEAR } from '../js/data/gear.js';
import { ENEMIES } from '../js/data/enemies.js';
import { ITEMS } from '../js/data/items.js';
import { MAPS } from '../js/maps.js';
import * as P from '../js/party.js';
import * as C from '../js/combat.js';

const N = Number(process.argv[2] ?? 400);
const rng = Math.random;
// 各ボスに挑むレベル（町で教わる目安）。LOW=1 は、できるだけ低いレベルで進む場合
const LEVELS = process.env.LOW ? { crab: 8, uta: 9, cart: 11, furnace: 12 } : { crab: 10, uta: 11, cart: 14, furnace: 15 };
// 秒数の見積もり。event=メッセージ1行（標準の速さ）、attack/skill=コマンドを選ぶ時間
const SEC = { event: 0.52, attack: 1.6, skill: 3.2, battle: 5, step: 0.25, town: 45, story: 260, chapter: 200, job: 12 };

// 相手に最も効く特技を選ぶ。相性は一度見れば覚えている前提
function bestSkill(s, b, i, reserve) {
  const m = s.party[i];
  const st = P.stats(m);
  const value = (action) => {
    const type = C.attackType(m, action);
    if (!type) return { v: 0 };
    const sk = SKILLS[action.id];
    const one = (f) => {
      const raw = type.kind === 'phys' ? C.physBase(st.atk * (sk?.rate ?? 1), f.def) * (sk?.hits ?? 1) : sk.power + sk.rate * st.mag;
      return Math.min(f.hp, raw * C.affinity(f.id, type.kind, type.el));
    };
    const foes = b.foes.map((f, k) => ({ k, v: f.hp > 0 ? one(f) : -1, kill: f.hp > 0 && one(f) >= f.hp })).sort((x, y) => (y.kill - x.kill) || y.v - x.v);
    if (sk?.target === 'enemies') return { v: foes.reduce((a, f) => a + Math.max(0, f.v), 0), k: 0 };
    return { v: foes[0].v, k: foes[0].k };
  };
  let best = { type: 'attack', ...value({ type: 'attack' }) };
  for (const id of P.skillsOf(m)) {
    if (P.skillProblem(s, m, id) || m.mp - SKILLS[id].mp < reserve) continue;
    const r = value({ type: 'skill', id });
    // 通常攻撃より少し強いだけなら、MPを温存する
    if (r.v > best.v * (best.type === 'attack' ? 1.25 : 1.05)) best = { type: 'skill', id, ...r };
  }
  return { ...best, target: best.k };
}

const HEALS = ['deepmend', 'mend', 'heal'];
const ALL_HEALS = ['tide', 'circle'];
const HERBS = ['salve', 'herb'];
function choose(s, b, i, smart) {
  const m = s.party[i];
  const skill = (id, target) => (C.actionProblem(s, b, i, { type: 'skill', id, target }) ? null : { type: 'skill', id, target });
  const item = (id, target) => (C.actionProblem(s, b, i, { type: 'item', id, target }) ? null : { type: 'item', id, target });
  const first = (ids, make) => { for (const id of ids) { const a = make(id); if (a) return a; } return null; };
  const charging = b.foes.some((f) => f.hp > 0 && f.charging);
  const down = s.party.findIndex((p) => p.hp <= 0);
  const weak = s.party.map((p, k) => [p.hp / P.stats(p).maxHp, k]).filter(([r]) => r > 0).sort((x, y) => x[0] - y[0])[0];
  // いやし手は、どちらの遊び方でも回復に回る
  const healer = m.id === 'yuzuri' || smart;
  const limit = b.boss ? 0.5 : 0.35;
  if (down >= 0 && b.boss) {
    const a = (healer && first(['rouse', 'recall'], (id) => skill(id, down))) || item('ember', down);
    if (a) return a;
  }
  // 大技の予告には、どちらの遊び方でも守る（町で教わる）
  if (charging && (smart || m.hp < P.stats(m).maxHp * 0.7)) {
    if (smart && b.wall === 0) { const a = first(['ward', 'prayer'], (id) => skill(id)); if (a) return a; }
    return { type: 'skill', id: 'brace' };
  }
  const hurt = s.party.filter((p) => p.hp > 0 && p.hp < P.stats(p).maxHp * 0.6).length;
  if (healer && hurt > 1) { const a = first(ALL_HEALS, (id) => skill(id)); if (a) return a; }
  if (weak[0] < limit) {
    const a = (healer && first(HEALS, (id) => skill(id, weak[1]))) || first(HERBS, (id) => item(id, weak[1]));
    if (a) return a;
  }
  if (b.boss && m.id !== 'bram' && m.mp < 9 && P.stats(m).maxMp > 25 && (smart || m.id === 'yuzuri')) { const a = first(['dew', 'drop'], (id) => item(id, i)); if (a) return a; }
  if (!smart) {
    const a = C.autoAction(b, s, i);
    if (a) return a;
  } else if (b.boss) {
    if (b.wall === 0) { const a = first(['prayer', 'ward'], (id) => skill(id)); if (a) return a; }
    if (!b.foes[0].crushed) { const a = first(['crush', 'unravel'], (id) => skill(id, 0)); if (a) return a; }
    if (!b.foes[0].dulled && b.round <= 5) { const a = skill('daze', 0); if (a) return a; }
  }
  const best = bestSkill(s, b, i, !b.boss && healer && HEALS.some((id) => P.skillsOf(m).includes(id)) ? 6 : 0);
  if (best.v > 1) return best;
  // 武器も術も通らなければ、攻撃の道具を使う
  const live = b.foes.findIndex((f) => f.hp > 0);
  return first(['firepot', 'lightpot', 'boltpot'], (id) => (C.affinity(b.foes[live].id, 'magic', ITEMS[id].el) > 0 ? item(id, live) : null)) ?? best;
}

function fight(s, ids, log, smart) {
  const b = C.createBattle(s, ids);
  let sec = SEC.battle;
  while (!b.result) {
    const u = C.nextActor(s, b, rng);
    let r;
    if (u.side === 'foe') r = C.foeAct(s, b, u.i, rng);
    else {
      const a = choose(s, b, u.i, smart);
      r = C.act(s, b, u.i, a, rng);
      if (r.error) { r = C.act(s, b, u.i, C.autoAction(b), rng); }
      sec += a.type === 'attack' ? (smart ? SEC.attack : 0.3) : SEC.skill;
    }
    sec += r.events.length * SEC.event;
    if (b.round > 200) { b.result = 'lose'; }
  }
  log.sec += sec; log.fights++;
  if (!b.boss) { log.battleSec[log.ch].push(sec); log.rounds[log.ch].push(b.round); } else (log.bossSec[ids[0]] ??= []).push(sec);
  if (b.result === 'win') C.claimVictory(s, b); else { P.defeat(s); log.deaths++; }
  return b.result === 'win';
}

// いまいる章の町で、宿・装備・道具をそろえる
function shop(s, log) {
  s.map = log.town;
  const stock = MAPS[log.town].shop;
  P.stayInn(s);
  const keep = 40;
  for (let bought = true; bought;) {
    bought = false;
    for (const m of s.party) for (const slot of ['weapon', 'armor', 'acc']) {
      const now = m.equip[slot] ? P.gearScore(m, m.equip[slot]) : 0;
      const id = stock.gear.filter((k) => GEAR[k].slot === slot && !P.gearProblem(m, k) && P.gearScore(m, k) >= now + 2
        && !P.buyGearProblem(s, k) && s.gold >= GEAR[k].price + keep).sort((a, c) => P.gearScore(m, c) - P.gearScore(m, a))[0];
      if (id) { P.buyGear(s, id); P.equipBest(s, m); bought = true; }
    }
  }
  if (log.ch === 1) while (s.items.herb < 6 && s.gold > 30) if (!P.buyItem(s, 'herb')) break;
  if (log.ch > 1) for (const [id, n] of [['salve', 8], ['firepot', 3], ['ember', 2], ['drop', 4], ['lightpot', 3]]) while (stock.items.includes(id) && s.items[id] < n && s.gold > 90) P.buyItem(s, id);
  if (P.heroOf(s).lv >= 5) for (const id of ['ember', 'drop', 'drop']) if (s.items[id] < 2 && s.gold > 90) P.buyItem(s, id);
  log.sec += SEC.town;
}
function patch(s, smart) {
  for (const m of s.party) {
    const i = s.party.indexOf(m);
    while (m.hp > 0 && m.hp < P.stats(m).maxHp * 0.5) {
      const [healer, id] = s.party.filter((h) => h.hp > 0 && (smart || h.id === 'yuzuri'))
        .flatMap((h) => ['mend', 'heal'].filter((k) => P.skillsOf(h).includes(k) && !P.skillProblem(s, h, k, m)).map((k) => [h, k]))[0] ?? [];
      const herb = HERBS.find((k) => !P.itemProblem(s, k, m));
      if (healer) P.castSupport(s, healer, id, m);
      else if (herb) P.useItem(s, herb, s.party[i]);
      else break;
    }
  }
}
const weary = (s) => s.party.some((m) => m.hp <= 0) || (s.items.herb + s.items.salve < 2 && s.party.some((m) => m.hp < P.stats(m).maxHp * 0.45));

function play(job, smart) {
  const s = P.newState('テスト', job);
  const m = P.heroOf(s);
  const log = { ch: 1, town: 'town', sec: SEC.story, fights: 0, deaths: 0, tries: {}, end: {}, battleSec: { 1: [], 2: [], 3: [] }, rounds: { 1: [], 2: [], 3: [] }, bossSec: {} };
  s.flags.quest = true; P.join(s, 'bram'); P.addGold(s, 50); s.items.herb += 3;
  shop(s, log);
  const change = (to) => { if (smart && to !== m.job) { P.changeJob(s, to); P.equipBest(s, m); log.sec += SEC.job; } };
  const outing = (map, until) => {
    while (!until()) {
      log.sec += 13 * SEC.step;
      if (!fight(s, P.pickFoes(map, rng), log, smart) || weary(s)) { log.sec += 30 * SEC.step; shop(s, log); }
      patch(s, smart);
    }
  };
  const goal = (map, id, steps, spring, road = map) => {
    log.tries[id] = 0;
    for (;;) {
      shop(s, log);
      let ok = true;
      for (let i = 0; i < 3 && ok; i++) { ok = fight(s, P.pickFoes(i ? map : road, rng), log, smart); patch(s, smart); }
      log.sec += steps * SEC.step;
      if (!ok) continue;
      if (spring) P.fullHeal(s);
      log.tries[id]++;
      if (fight(s, [id], log, smart)) return;
      if (log.tries[id] > 30) { log.gaveUp = id; return; }
      outing(map, () => rng() < 0.4); // 負けたら少し戦って出直す
    }
  };
  outing('plain', () => m.lv >= 4);
  // 森は魔法に弱い敵がいるので術士を試し、灯台は祈り手の光で闇の敵を攻める
  change('mage');
  outing('forest', () => m.lv >= 6);
  goal('forest', 'golem', 70, false, 'plain');
  change('priest');
  P.setSub(m, P.subChoices(m).some((c) => c.id === 'ice') ? 'ice' : null);
  shop(s, log);
  outing('tower', () => m.lv >= 7);
  goal('tower', 'nox', 80, true, 'plain');
  const end = () => { log.end[log.ch] = { sec: log.sec, lv: m.lv, gold: s.gold }; };
  // 教わった弱点に合わせ、覚えた回復か攻撃の特技を1つ付け替える
  const sub = (...ids) => P.setSub(m, ids.find((id) => P.subChoices(m).some((c) => c.id === id)) ?? null);
  end();

  // 第2章: ユズリが加わる
  log.ch = 2; log.sec += SEC.chapter + 60 * SEC.step;
  P.addGold(s, 200); s.items.salve += 3; s.items.firepot += 5;
  shop(s, log);
  for (let i = 0; i < 2; i++) { fight(s, P.pickFoes('coast', rng), log, smart); patch(s, smart); }
  log.town = 'miotsu'; P.join(s, 'yuzuri'); s.items.drop += 2;
  shop(s, log);
  change(job === 'priest' ? 'sword' : job); if (smart) sub('ice', 'heal');
  outing('coast', () => m.lv >= LEVELS.crab);
  goal('coast', 'crab', 40, false);
  shop(s, log);
  outing('chapel', () => m.lv >= LEVELS.uta);
  goal('chapel', 'uta', 90, true, 'coast');
  end();

  // 第3章: シノが加わる
  log.ch = 3; log.sec += SEC.chapter + 60 * SEC.step;
  P.unlockJob(s, 'ranger');
  shop(s, log);
  P.join(s, 'shino'); s.items.dew += 1; s.items.lightpot += 2;
  for (let i = 0; i < 2; i++) { fight(s, P.pickFoes('valley', rng), log, smart); patch(s, smart); }
  log.town = 'kamadori';
  shop(s, log);
  outing('valley', () => m.lv >= LEVELS.cart);
  goal('valley', 'cart', 60, false);
  shop(s, log);
  outing('mine', () => m.lv >= LEVELS.furnace);
  goal('mine', 'furnace', 80, true, 'valley');
  end();
  return log;
}

if (isMainThread) {
  const jobs = ['sword', 'mage', 'priest'].flatMap((job) => [false, true].map((smart) => ({ job, smart })));
  const run = (data) => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: data, argv: process.argv.slice(2) });
    w.once('message', resolve); w.once('error', reject);
  });
  console.log(`${N}回ずつ。maps: ${Object.keys(MAPS).join(' ')}`);
  const out = new Array(jobs.length);
  let next = 0;
  const lane = async () => { while (next < jobs.length) { const i = next++; out[i] = await run(jobs[i]); } };
  await Promise.all([lane(), lane(), lane()]);
  for (const line of out) console.log(line);
} else {
  const { job, smart } = workerData;
  const runs = Array.from({ length: N }, () => play(job, smart));
  const avg = (f) => (runs.reduce((a, r) => a + f(r), 0) / N).toFixed(1);
  const pct = (n, all) => `${((100 * n) / all).toFixed(0)}%`;
  const q = (all, at) => { all.sort((a, b) => a - b); return (all[Math.floor(all.length * at)] ?? 0).toFixed(0); };
  const lines = [`${job} ${smart ? '活用' : '攻撃のみ'}: 突破率${pct(runs.filter((r) => !r.gaveUp).length, N)} 敗北${avg((r) => r.deaths)} 戦闘${avg((r) => r.fights)}回`];
  for (const [ch, bosses] of [[1, ['golem', 'nox']], [2, ['crab', 'uta']], [3, ['cart', 'furnace']]]) {
    const sec = runs.flatMap((r) => r.battleSec[ch]);
    lines.push([`  ${ch}章 ${avg((r) => (r.end[ch].sec - (r.end[ch - 1]?.sec ?? 0)) / 60)}分 Lv${avg((r) => r.end[ch].lv)} 残金${avg((r) => r.end[ch].gold)}`,
      `通常戦 中央${q(sec, 0.5)}秒/${q(runs.flatMap((r) => r.rounds[ch]), 0.5)}巡 90%点${q(sec, 0.9)}秒`,
      ...bosses.map((id) => `${ENEMIES[id].name} 初回${pct(runs.filter((r) => r.tries[id] === 1).length, N)} ${q(runs.flatMap((r) => r.bossSec[id]), 0.5)}秒`)].join(' | '));
  }
  parentPort.postMessage(lines.join('\n'));
}
