// 自動プレイで難易度を測る: node tests/balance.mjs [1条件あたりの回数]
// 開始3職業 ×「通常攻撃中心」「職業変更と弱点を活用」の6条件を並列に動かす。
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { SKILLS } from '../js/data/skills.js';
import { GEAR } from '../js/data/gear.js';
import { ENEMIES } from '../js/data/enemies.js';
import { MAPS } from '../js/maps.js';
import * as P from '../js/party.js';
import * as C from '../js/combat.js';

const N = Number(process.argv[2] ?? 400);
const rng = Math.random;
// 秒数の見積もり。event=メッセージ1行（標準の速さ）、attack/skill=コマンドを選ぶ時間
const SEC = { event: 0.52, attack: 1.6, skill: 3.2, battle: 5, step: 0.25, town: 45, story: 260, job: 12 };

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

function choose(s, b, i, smart) {
  const m = s.party[i];
  const can = (id, t) => !C.actionProblem(s, b, i, { type: 'skill', id, target: t });
  const has = (id, t) => !C.actionProblem(s, b, i, { type: 'item', id, target: t });
  const charging = b.foes.some((f) => f.hp > 0 && f.charging);
  const down = s.party.findIndex((p) => p.hp <= 0);
  const weak = s.party.map((p, k) => [p.hp / P.stats(p).maxHp, k]).filter(([r]) => r > 0).sort((x, y) => x[0] - y[0])[0];
  const limit = b.boss ? 0.5 : 0.35;
  if (down >= 0 && b.boss) {
    if (smart && can('recall', down)) return { type: 'skill', id: 'recall', target: down };
    if (has('ember', down)) return { type: 'item', id: 'ember', target: down };
  }
  // 大技の予告には、どちらの遊び方でも守る（町で教わる）
  if (charging && (smart || m.hp < P.stats(m).maxHp * 0.7)) return { type: 'skill', id: 'brace' };
  if (weak[0] < limit) {
    if (smart && can('circle') && s.party.filter((p) => p.hp > 0 && p.hp < P.stats(p).maxHp * 0.6).length > 1) return { type: 'skill', id: 'circle' };
    if (smart && can('heal', weak[1])) return { type: 'skill', id: 'heal', target: weak[1] };
    if (has('herb', weak[1])) return { type: 'item', id: 'herb', target: weak[1] };
  }
  if (!smart) return C.autoAction(b);
  if (b.boss) {
    if (b.wall === 0 && can('prayer')) return { type: 'skill', id: 'prayer' };
    if (!b.foes[0].crushed && can('crush', 0)) return { type: 'skill', id: 'crush', target: 0 };
    if (P.isHero(m) && m.mp < 6 && has('drop', i)) return { type: 'item', id: 'drop', target: i };
  }
  return bestSkill(s, b, i, !b.boss && P.skillsOf(m).includes('heal') ? 6 : 0);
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
  if (!b.boss) { log.battleSec.push(sec); log.rounds.push(b.round); } else log.bossSec.push(sec);
  if (b.result === 'win') C.claimVictory(s, b); else { P.defeat(s); log.deaths++; }
  return b.result === 'win';
}

function shop(s, log) {
  P.stayInn(s);
  const keep = 40;
  for (let bought = true; bought;) {
    bought = false;
    for (const m of s.party) for (const slot of ['weapon', 'armor', 'acc']) {
      const now = m.equip[slot] ? P.gearScore(m, m.equip[slot]) : 0;
      const id = Object.keys(GEAR).filter((k) => GEAR[k].slot === slot && !P.gearProblem(m, k) && P.gearScore(m, k) >= now + 2
        && !P.buyGearProblem(s, k) && s.gold >= GEAR[k].price + keep).sort((a, c) => P.gearScore(m, c) - P.gearScore(m, a))[0];
      if (id) { P.buyGear(s, id); P.equipBest(s, m); bought = true; }
    }
  }
  while (s.items.herb < 6 && s.gold > 30) if (!P.buyItem(s, 'herb')) break;
  if (P.heroOf(s).lv >= 5) for (const id of ['ember', 'drop', 'drop']) if (s.items[id] < 2 && s.gold > 90) P.buyItem(s, id);
  log.sec += SEC.town;
}
function patch(s, smart) {
  for (const m of s.party) {
    const i = s.party.indexOf(m);
    while (m.hp > 0 && m.hp < P.stats(m).maxHp * 0.5) {
      const healer = s.party.find((h) => h.hp > 0 && smart && P.skillsOf(h).includes('heal') && !P.skillProblem(s, h, 'heal', m));
      if (healer) P.castSupport(s, healer, 'heal', m);
      else if (!P.itemProblem(s, 'herb', m)) P.useItem(s, 'herb', s.party[i]);
      else break;
    }
  }
}
const weary = (s) => s.party.some((m) => m.hp <= 0) || (s.items.herb < 2 && s.party.some((m) => m.hp < P.stats(m).maxHp * 0.45));

function play(job, smart) {
  const s = P.newState('テスト', job);
  const m = P.heroOf(s);
  const log = { sec: SEC.story, fights: 0, deaths: 0, bossTries: 0, golemTries: 0, battleSec: [], rounds: [], bossSec: [] };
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
  const goal = (map, id, steps, spring, key) => {
    for (;;) {
      shop(s, log);
      let ok = true;
      for (let i = 0; i < 3 && ok; i++) { ok = fight(s, P.pickFoes(i ? map : 'plain', rng), log, smart); patch(s, smart); }
      log.sec += steps * SEC.step;
      if (!ok) continue;
      if (spring) P.fullHeal(s);
      log[key]++;
      if (fight(s, [id], log, smart)) return;
      if (log[key] > 30) { log.gaveUp = true; return; }
      outing(map, () => rng() < 0.4); // 負けたら少し戦って出直す
    }
  };
  outing('plain', () => m.lv >= 4);
  // 森は魔法に弱い敵がいるので術士を試し、灯台は祈り手の光で闇の敵を攻める
  change('mage');
  outing('forest', () => m.lv >= 6);
  goal('forest', 'golem', 70, false, 'golemTries');
  change('priest');
  P.setSub(m, P.subChoices(m).some((c) => c.id === 'ice') ? 'ice' : null);
  shop(s, log);
  outing('tower', () => m.lv >= 7);
  goal('tower', 'nox', 80, true, 'bossTries');
  log.lv = m.lv; log.gold = s.gold; log.jp = P.jobLevel(m, job);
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
  const rate = (k) => `${((100 * runs.filter((r) => r[k] === 1).length) / N).toFixed(0)}%`;
  const at = (k, q) => { const all = runs.flatMap((r) => r[k]).sort((a, b) => a - b); return all[Math.floor(all.length * q)].toFixed(0); };
  parentPort.postMessage([job.padEnd(6), smart ? '活用　' : '攻撃のみ', `推定${avg((r) => r.sec / 60)}分 戦闘${avg((r) => r.fights)}回 敗北${avg((r) => r.deaths)} 突破率${((100 * runs.filter((r) => !r.gaveUp).length) / N).toFixed(0)}% クリアLv${avg((r) => r.lv)}`,
    `通常戦 中央${at('battleSec', 0.5)}秒/${at('rounds', 0.5)}巡 90%点${at('battleSec', 0.9)}秒`, `番人初回${rate('golemTries')} ノクス初回${rate('bossTries')}`,
    `ボス戦中央${at('bossSec', 0.5)}秒 残金${avg((r) => r.gold)}`].join(' '));
}
