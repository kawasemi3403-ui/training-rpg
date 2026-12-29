// 自動プレイで難易度を測る: node tests/balance.mjs [回数]
import { ARMORS, ENEMIES, ITEMS, SKILLS, WEAPONS } from '../js/data.js';
import * as R from '../js/rules.js';

const N = Number(process.argv[2] ?? 400);
const rng = Math.random;
// 1ターンの操作と表示、歩行、戦闘ごとの出入りにかかる秒数の見積もり
const SEC = { turn: 5.5, step: 0.25, battle: 7, town: 40, story: 240 };

function choose(s, b) {
  const st = R.stats(s);
  const boss = ENEMIES[b.id].boss;
  const danger = b.charging ? b.atk * 1.1 : b.atk * 0.9;
  const hurt = s.hp < Math.max(st.maxHp * 0.4, danger * 0.8);
  const can = (id) => R.skillsOf(s).includes(id) && !R.skillProblem(s, id);
  if (hurt && s.hp < st.maxHp * 0.75) {
    if (can('heal')) return { type: 'skill', id: 'heal' };
    if (s.items.herb) return { type: 'item', id: 'herb' };
  }
  if (b.charging) return { type: 'skill', id: 'brace' };
  if (boss && b.prayer === 0 && can('prayer')) return { type: 'skill', id: 'prayer' };
  if (boss && !b.crushed && can('crush')) return { type: 'skill', id: 'crush' };
  if (boss && s.mp < 7 && s.items.drop && s.job !== 'sword') return { type: 'item', id: 'drop' };
  const reserve = !boss && s.job === 'priest' ? 9 : 0;
  const weak = R.stats(s).atk - b.def / 2 >= b.hp;
  if (!weak) for (const id of ['combo', 'thunder', 'ice', 'light', 'smash', 'spark']) {
    if (can(id) && s.mp - SKILLS[id].mp >= reserve) return { type: 'skill', id };
  }
  return { type: 'attack' };
}

function fight(s, id, log) {
  const b = R.createBattle(id);
  while (!b.result) { R.takeTurn(s, b, choose(s, b), rng); log.sec += SEC.turn; }
  log.sec += SEC.battle; log.fights++;
  if (b.result === 'win') R.claimVictory(s, b); else { R.defeat(s); log.deaths++; }
  return b.result === 'win';
}
function shop(s, log) {
  if (s.gold >= R.innPrice(s)) R.stayInn(s);
  for (;;) {
    const next = [...Object.entries(WEAPONS), ...Object.entries(ARMORS)]
      .filter(([id]) => !s.gear.includes(id) && id > (id[0] === 'w' ? s.weapon : s.armor)).sort((a, b) => a[1].price - b[1].price)[0];
    if (!next || s.gold < next[1].price + 20) break;
    R.buyGear(s, next[0]); R.equip(s, next[0]);
  }
  while (s.items.herb < 5 && s.gold > 30) if (!R.buyItem(s, 'herb')) break;
  if (s.lv >= 6) while (s.items.drop < 2 && s.gold > ITEMS.drop.price + 30) if (!R.buyItem(s, 'drop')) break;
  log.sec += SEC.town;
}
const weary = (s) => s.hp < R.stats(s).maxHp * 0.45 && s.items.herb < 2;

function play(job) {
  const s = R.newState('テスト', job);
  const log = { sec: SEC.story, fights: 0, deaths: 0, bossTries: 0, golemTries: 0 };
  s.gold += 50; s.items.herb += 3; s.flags.quest = true;
  shop(s, log);
  const train = (map, until) => {
    while (!until()) {
      log.sec += 12 * SEC.step;
      if (!fight(s, R.pickEnemy(map, rng), log) || weary(s)) { log.sec += 30 * SEC.step; shop(s, log); }
      const st = R.stats(s);
      while (s.hp < st.maxHp * 0.5 && s.items.herb > 0) R.useItem(s, 'herb');
    }
  };
  train('plain', () => s.lv >= 4);
  shop(s, log);
  train('forest', () => s.lv >= 6);
  do { log.golemTries++; shop(s, log); log.sec += 60 * SEC.step; } while (!fight(s, 'golem', log));
  shop(s, log);
  train('tower', () => s.lv >= 7);
  for (;;) {
    log.bossTries++; shop(s, log);
    // 町から灯台の奥まで歩く間の戦闘
    let alive = true;
    for (let i = 0; i < 4 && alive; i++) {
      alive = fight(s, R.pickEnemy(i < 2 ? 'plain' : 'tower', rng), log);
      while (alive && s.hp < R.stats(s).maxHp * 0.5 && s.items.herb > 0) R.useItem(s, 'herb');
    }
    log.sec += 70 * SEC.step;
    if (!alive) { log.bossTries--; continue; }
    R.fullHeal(s); // 泉
    if (fight(s, 'nox', log)) break;
    if (log.bossTries > 50) break;
  }
  return { ...log, lv: s.lv, gold: s.gold, gear: s.weapon + s.armor };
}

for (const job of ['sword', 'mage', 'priest']) {
  const runs = Array.from({ length: N }, () => play(job));
  const avg = (f) => (runs.reduce((a, r) => a + f(r), 0) / N).toFixed(1);
  const tries = runs.reduce((a, r) => a + r.bossTries, 0);
  const gears = {};
  for (const r of runs) gears[r.gear] = (gears[r.gear] ?? 0) + 1;
  console.log(job.padEnd(7), `推定${avg((r) => r.sec / 60)}分 戦闘${avg((r) => r.fights)}回 敗北${avg((r) => r.deaths)}回 クリアLv${avg((r) => r.lv)}`,
    `番人勝率${(100 * N / runs.reduce((a, r) => a + r.golemTries, 0)).toFixed(0)}% ボス勝率${(100 * N / tries).toFixed(0)}% 残金${avg((r) => r.gold)}`,
    Object.entries(gears).sort((a, b) => b[1] - a[1])[0].join(' x'));
}
