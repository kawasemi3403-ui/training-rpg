// 成長・職業・装備・戦闘の計算: node --test tests/
import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPANIONS, EXP_TABLE, JOBS, JP_TABLE } from '../js/data/jobs.js';
import { SKILLS, TRAITS } from '../js/data/skills.js';
import { GEAR } from '../js/data/gear.js';
import { ITEMS } from '../js/data/items.js';
import { ENEMIES } from '../js/data/enemies.js';
import * as P from '../js/party.js';
import * as C from '../js/combat.js';
import { validate } from '../js/save.js';
import { MAPS } from '../js/maps.js';
import { advance, makeState, master, mid, partyOfFour, seeded } from './helpers.mjs';

const countAll = (s) => Object.fromEntries(Object.keys(GEAR).map((id) => [id, P.ownedGear(s, id)]));
// 相性だけを差し替えた敵で fn を実行する
function withAff(id, aff, fn) {
  const keep = ENEMIES[id].aff;
  ENEMIES[id].aff = aff;
  try { return fn(); } finally { ENEMIES[id].aff = keep; }
}
const attack = { type: 'attack', target: 0 };
const cast = (id, target = 0) => ({ type: 'skill', id, target });
const useOf = (id, target = 0) => ({ type: 'item', id, target });

// ---- 成長と職業 ----
test('全職業・全仲間がレベルごとに育ち、最大30まで上がる', () => {
  for (const m of [...Object.keys(JOBS).map((job) => makeState({ job }).party[0]), ...partyOfFour(makeState()).party.slice(1)]) {
    const ups = P.gainExp(m, EXP_TABLE.at(-1));
    assert.equal(m.lv, 30);
    assert.equal(ups.length, 29);
    for (const u of ups) for (const k of ['maxHp', 'maxMp', 'atk', 'def']) assert.ok(u.diff[k] >= 1 || k === 'maxMp', `${m.id} ${k}`);
    assert.equal(P.expToNext(m), null);
  }
});

test('職業を変えてもレベルと経験値は同じで、能力・特技・装備できる物が変わる', () => {
  const s = makeState({ exp: 300 });
  const m = P.heroOf(s);
  const seen = new Set();
  for (const job of ['mage', 'priest', 'sword']) {
    assert.deepEqual(P.changeJob(s, job), []);
    assert.equal(m.lv, P.levelForExp(300));
    assert.equal(m.exp, 300);
    seen.add(JSON.stringify([P.stats(m), P.skillsOf(m)]));
    assert.ok(validate(s));
  }
  assert.equal(seen.size, 3);
  assert.equal(P.changeJob(s, 'sword'), null, '同じ職業へは変えない');
  assert.equal(P.changeJob(s, 'constructor'), null);
});

test('職業変更でHPとMPの割合を保ち、くり返しても増えない', () => {
  for (const exp of [0, 165, 1100, EXP_TABLE.at(-1)]) for (const ratio of [0, 0.01, 0.33, 0.5, 0.99, 1]) {
    const s = makeState({ exp });
    const m = P.heroOf(s);
    m.hp = Math.max(1, Math.floor(P.stats(m).maxHp * ratio));
    m.mp = Math.floor(P.stats(m).maxMp * ratio);
    const start = { hp: m.hp, mp: m.mp };
    for (const job of ['mage', 'priest', 'sword']) {
      const old = { hp: m.hp / P.stats(m).maxHp, mp: m.mp / P.stats(m).maxMp };
      P.changeJob(s, job);
      const st = P.stats(m);
      assert.ok(m.hp >= 1 && Math.abs(m.hp - old.hp * st.maxHp) <= 1, `${job} HP`);
      assert.ok(Math.abs(m.mp - old.mp * st.maxMp) < 1, `${job} MP`);
      if (ratio === 1) assert.equal(m.hp, st.maxHp);
    }
    for (let i = 0; i < 60; i++) P.changeJob(s, ['mage', 'priest', 'sword'][i % 3]);
    assert.ok(m.hp <= start.hp && m.mp <= start.mp, `${exp} ${ratio}`);
  }
  const s = makeState();
  P.heroOf(s).hp = 0;
  P.changeJob(s, 'mage');
  assert.equal(P.heroOf(s).hp, 0, '戦闘不能は職業を変えても治らない');
});

test('装備できない物だけが外れて持ち物へ戻り、個数が増減しない', () => {
  const s = makeState({ exp: 300 });
  const m = P.heroOf(s);
  for (const id of ['s1', 'h1', 'c1', 'm1', 'r1']) P.addGear(s, id);
  for (const id of ['s1', 'h1', 'c1']) assert.ok(P.equip(s, m, id));
  const total = countAll(s);
  const preview = P.previewJob(s, 'mage');
  assert.deepEqual(preview.removed.sort(), ['h1', 's1']);
  assert.equal(m.job, 'sword', '確認だけでは変わらない');
  assert.deepEqual(P.changeJob(s, 'mage').sort(), ['h1', 's1']);
  assert.deepEqual(m.equip, { weapon: null, armor: null, acc: 'c1' });
  assert.deepEqual(countAll(s), total);
  assert.ok(validate(s));
  assert.ok(P.equipBest(s, m) >= 2);
  assert.deepEqual(m.equip, { weapon: 'm1', armor: 'r1', acc: 'c1' });
  assert.equal(P.equipBest(s, m), 0);
  assert.deepEqual(countAll(s), total);
});

test('熟練度は今の職業だけに入り、特技を順に覚える', () => {
  const s = makeState();
  const m = P.heroOf(s);
  const got = [];
  for (let i = 0; i < 300; i++) for (const u of P.gainJp(m, 1)) got.push(...u.skills);
  assert.deepEqual(got, JOBS.sword.skills.slice(1).map(([, id]) => id));
  assert.equal(m.jobs.sword.jp, JP_TABLE.at(-1));
  assert.equal(P.jobLevel(m), 8);
  assert.equal(P.jpToNext(m), null);
  assert.equal(m.jobs.mage.jp, 0);
  assert.equal(P.jobLevel(m, 'mage'), 1);
  // 戦闘に勝つと入る。戦闘不能でも経験値と熟練度は入る
  const t = makeState({ hero: { hp: 0 } });
  const b = C.createBattle(t, ['puru', 'puru']);
  C.claimVictory(t, b);
  assert.equal(P.heroOf(t).jobs.sword.jp, ENEMIES.puru.jp * 2);
  assert.equal(P.heroOf(t).exp, ENEMIES.puru.exp * 2);
  assert.equal(P.heroOf(t).hp, 0);
  assert.equal(t.party[1].exp, ENEMIES.puru.exp * 2);
});

test('ほかの職業で覚えた特技を1つだけ付け替えられる', () => {
  const s = makeState();
  const m = P.heroOf(s);
  assert.deepEqual(P.subChoices(m).map((c) => c.id).sort(), ['heal', 'spark']);
  assert.equal(P.setSub(m, 'thunder'), false, '未習得');
  assert.equal(P.setSub(m, 'smash'), false, '今の職業の特技');
  assert.equal(P.setSub(m, 'cover'), false, '仲間の特技');
  assert.ok(P.setSub(m, 'heal'));
  assert.ok(P.setSub(m, 'spark'));
  assert.deepEqual(P.skillsOf(m), ['smash', 'spark', 'brace', 'scan']);
  P.changeJob(s, 'mage');
  assert.ok(!P.skillsOf(m).includes('smash'));
  assert.deepEqual(P.skillsOf(m), ['spark', 'brace', 'scan'], '同じ特技が2つ並ばない');
  master(m, 'priest');
  assert.ok(P.setSub(m, 'recall'));
  P.changeJob(s, 'sword');
  assert.ok(P.skillsOf(m).includes('spark'), '職業ごとに覚えている');
  assert.ok(validate(s));
  assert.ok(P.setSub(m, null));
  assert.equal(P.skillsOf(m).length, 3);
  // 付け替えた特技を戦闘で使える
  P.setSub(m, 'spark');
  const b = C.createBattle(s, ['toge']);
  assert.ok(C.act(s, b, 0, cast('spark'), mid).events);
  assert.ok(b.foes[0].hp < b.foes[0].maxHp);
});

test('職業を増やしても、データと解放だけで動く', () => {
  JOBS.test = { ...JOBS.sword, name: '見本', skills: [[1, 'quake']] };
  try {
    const s = makeState();
    assert.equal(P.changeJob(s, 'test'), null, '解放前は選べない');
    P.unlockJob(s, 'test');
    assert.ok(P.changeJob(s, 'test'));
    assert.deepEqual(P.ownSkills(P.heroOf(s)), ['quake']);
    assert.ok(validate(s));
  } finally { delete JOBS.test; }
});

// ---- 装備と店 ----
test('全装備×全職業・全仲間で、装備できるかと理由が一致する', () => {
  const members = [...Object.keys(JOBS).map((job) => makeState({ job }).party[0]), ...partyOfFour(makeState()).party.slice(1)];
  assert.equal(members.length, 7);
  for (const m of members) for (const [id, g] of Object.entries(GEAR)) {
    const ok = g.who.includes(m.id) || g.who.includes(m.job);
    const s = partyOfFour(makeState({ job: m.job ?? 'sword' }));
    const who = s.party.find((p) => p.id === m.id);
    P.addGear(s, id);
    const before = structuredClone(s);
    assert.equal(P.gearProblem(who, id) === null, ok, `${m.id} ${m.job} ${id}`);
    if (!ok) assert.match(P.gearProblem(who, id), new RegExp(`${P.isHero(m) ? JOBS[m.job].name : COMPANIONS[m.id].name}.*装備できない`));
    assert.equal(P.equip(s, who, id), ok);
    if (ok) { assert.equal(who.equip[g.slot], id); assert.deepEqual(P.stats(who), P.statsWith(before.party[s.party.indexOf(who)], id)); }
    else assert.deepEqual(s, before);
    assert.ok(validate(s));
  }
});

test('買い物・宿屋は残高を正しく扱い、誰も使えない装備は買えない', () => {
  const s = makeState({ gold: 59, quest: false });
  assert.match(P.buyGearProblem(s, 'w1'), /ルクス/);
  assert.equal(P.buyGear(s, 'w1'), false);
  s.gold = 60;
  assert.ok(P.buyGear(s, 'w1'));
  assert.equal(s.gold, 0);
  assert.equal(P.equip(s, P.heroOf(s), 'a3'), false, '持っていない');
  s.gold = 9999;
  assert.match(P.buyGearProblem(s, 'b1'), /仲間では/);
  assert.equal(P.buyGear(s, 'b1'), false);
  assert.equal(P.buyGearProblem(s, 'm1'), null, '転職すれば使える物は買える');
  assert.deepEqual(P.gearJobs(s, 'm1'), ['mage']);
  for (let i = 0; i < 20; i++) P.buyGear(s, 'w1');
  assert.equal(s.gear.w1, 9);
  s.gold = P.innPrice(s) - 1;
  P.heroOf(s).hp = 0;
  assert.equal(P.stayInn(s), false);
  s.gold++;
  assert.ok(P.stayInn(s));
  assert.equal(P.heroOf(s).hp, P.stats(P.heroOf(s)).maxHp, '宿で戦闘不能も治る');
  assert.equal(P.buyItem(s, 'herb'), false);
});

// ---- 相性 ----
test('弱点・耐性・強い耐性・無効でダメージと表示が変わる', () => {
  const lost = (aff, action, job = 'mage') => withAff('golem', aff, () => {
    const s = makeState({ job, exp: 1100 });
    master(P.heroOf(s), job);
    const b = C.createBattle(s, ['golem']);
    const { events } = C.act(s, b, 0, action, mid);
    const hit = events.find((e) => 'tag' in e);
    return { n: b.foes[0].maxHp - b.foes[0].hp, tag: hit.tag, text: hit.text };
  });
  const base = lost({}, cast('spark')).n;
  const cases = [[{ fire: 1.5 }, 1.5, '弱点！'], [{ fire: 0.5 }, 0.5, '耐性'], [{ magic: 0.25 }, 0.25, 'ほとんど効かない'],
    [{ magic: 1.5, fire: 1.5 }, 2.25, '弱点！'], [{ magic: 0.5, fire: 0.5 }, 0.25, 'ほとんど効かない'], [{ ice: 0, phys: 0 }, 1, '']];
  for (const [aff, mult, tag] of cases) {
    const r = lost(aff, cast('spark'));
    assert.ok(Math.abs(r.n - base * mult) <= 2, JSON.stringify([aff, r.n, base * mult]));
    assert.equal(r.tag, tag);
    if (tag) assert.match(r.text, new RegExp(tag));
  }
  for (const [aff, action] of [[{ magic: 0 }, cast('spark')], [{ fire: 0, magic: 1.5 }, cast('spark')], [{ phys: 0 }, attack]]) {
    const r = lost(aff, action);
    assert.equal(r.n, 0, '無効は0');
    assert.match(r.text, /効かない/);
  }
  assert.equal(lost({ phys: 0.25 }, attack).tag, 'ほとんど効かない');
  assert.equal(C.finalDamage(0.4, 0.25), 1, '無効でなければ最低1');
});

test('武器の属性は通常攻撃にも効き、攻撃の道具は魔法として扱う', () => {
  const s = makeState({ job: 'priest' });
  P.addGear(s, 'p2'); P.equip(s, P.heroOf(s), 'p2');
  assert.deepEqual(C.attackType(P.heroOf(s), attack), { kind: 'phys', el: 'light' });
  s.items.firepot = 1; s.items.icepot = 1;
  const b = C.createBattle(s, ['jelly', 'jelly']);
  C.act(s, b, 1, useOf('firepot', 1), mid);
  assert.equal(b.foes[1].maxHp - b.foes[1].hp > ITEMS.firepot.damage, true, '魔法に弱い敵');
  assert.equal(b.foes[0].hp, b.foes[0].maxHp);
  C.act(s, b, 1, useOf('icepot'), mid);
  assert.ok(b.foes[0].hp < b.foes[0].maxHp, '全体に当たる');
  assert.equal(s.items.firepot + s.items.icepot, 0);
});

test('状態異常の無効と、毒・凍え・守り低下の効果', () => {
  const s = makeState({ job: 'mage', exp: 1100 });
  const m = P.heroOf(s);
  master(m, 'mage'); master(m, 'sword');
  let b = C.createBattle(s, ['golem']);
  assert.ok(C.act(s, b, 0, cast('mist'), () => 0.06).events.some((e) => /毒は 効かない/.test(e.text)));
  assert.equal(b.foes[0].poison, false);
  b = C.createBattle(s, ['toge']);
  b.foes[0].maxHp = 500; b.foes[0].hp = 500;
  C.act(s, b, 0, cast('mist'), mid);
  assert.ok(b.foes[0].poison);
  const hp = b.foes[0].hp;
  C.act(s, b, 0, cast('ice'), () => 0.1);
  const party = structuredClone(s.party);
  const hit = b.foes[0].hp;
  C.foeAct(s, b, 0, mid);
  assert.deepEqual(s.party, party, '凍えた敵は動けない');
  assert.equal(b.foes[0].hp, hit - 50, '毒のダメージ');
  assert.ok(hit < hp);
  assert.equal(b.foes[0].frozen, false);
  P.changeJob(s, 'sword');
  C.act(s, b, 0, cast('crush'), mid);
  assert.equal(b.foes[0].def, Math.floor(ENEMIES.toge.def / 2));
  C.act(s, b, 0, cast('crush'), mid);
  assert.equal(b.foes[0].def, Math.floor(ENEMIES.toge.def / 2), '重ねて下がらない');
});

test('図鑑: 当てた分だけ判明し、見きわめるとすべて判明する', () => {
  const s = makeState({ job: 'mage' });
  const b = C.createBattle(s, ['jelly', 'puru']);
  assert.deepEqual(s.dex, { jelly: { kills: 0, known: [] }, puru: { kills: 0, known: [] } });
  const fire = { kind: 'magic', el: 'fire' };
  assert.equal(C.knownLabel(s, 'jelly', fire), '？');
  C.act(s, b, 0, cast('spark'), mid);
  assert.deepEqual(s.dex.jelly.known, ['magic', 'fire']);
  assert.equal(C.knownLabel(s, 'jelly', fire), '弱点！');
  assert.equal(C.knownLabel(s, 'jelly', { kind: 'phys' }), '？');
  assert.deepEqual(s.dex.puru.known, []);
  const { events } = C.act(s, b, 1, cast('scan', 1), mid);
  assert.equal(s.dex.puru.known.length, Object.keys(TRAITS).length);
  assert.match(events.at(-1).text, /弱点：雷/);
  assert.equal(C.knownLabel(s, 'puru', { kind: 'phys' }), 'ふつう');
  C.claimVictory(s, b);
  assert.equal(s.dex.jelly.kills, 1);
  assert.ok(validate(s));
});

// ---- 戦闘 ----
test('素早い順に全員が1回ずつ動き、倒れた者は飛ばす', () => {
  const s = partyOfFour(makeState());
  const b = C.createBattle(s, ['crow', 'puru', 'toge', 'puru']);
  assert.deepEqual(b.foes.map((f) => f.name), ['煤ガラス', 'ぷるもちＡ', 'トゲマル', 'ぷるもちＢ']);
  s.party[2].hp = 0; b.foes[2].hp = 0;
  const order = Array.from({ length: 6 }, () => C.nextActor(s, b, mid));
  assert.equal(new Set(order.map((u) => u.side + u.i)).size, 6);
  assert.ok(!order.some((u) => u.i === 2));
  assert.deepEqual(order[0], { side: 'foe', i: 0 });
  assert.equal(b.round, 1);
  C.nextActor(s, b, mid);
  assert.equal(b.round, 2);
});

test('対象を選べて、倒れた対象は生きている対象へ切り替わる', () => {
  const s = makeState();
  const b = C.createBattle(s, ['toge', 'toge', 'toge']);
  C.act(s, b, 0, { type: 'attack', target: 2 }, mid);
  assert.deepEqual(b.foes.map((f) => f.hp < f.maxHp), [false, false, true]);
  b.foes[2].hp = 0;
  C.act(s, b, 0, { type: 'attack', target: 2 }, mid);
  assert.ok(b.foes[0].hp < b.foes[0].maxHp);
  assert.equal(b.foes[2].hp, 0);
});

test('全体攻撃は生きている敵すべて、全体回復は戦闘不能以外の味方すべてに効く', () => {
  const s = partyOfFour(makeState({ exp: 1100 }));
  const m = P.heroOf(s);
  master(m, 'sword'); master(m, 'priest');
  const b = C.createBattle(s, ['armor', 'armor', 'armor', 'armor']);
  b.foes[1].hp = 0;
  C.act(s, b, 0, cast('sweep'), mid);
  assert.deepEqual(b.foes.map((f) => f.hp < f.maxHp), [true, true, true, true]);
  assert.equal(b.foes[1].hp, 0);
  P.changeJob(s, 'priest');
  s.party.forEach((p, i) => { p.hp = i === 2 ? 0 : 5; });
  C.act(s, b, 0, cast('circle'), mid);
  assert.deepEqual(s.party.map((p) => p.hp > 5), [true, true, false, true]);
  s.items.broth = 1;
  const before = s.party.map((p) => p.hp);
  C.act(s, b, 1, useOf('broth'), mid);
  assert.deepEqual(s.party.map((p, i) => p.hp > before[i]), [true, true, false, true]);
});

test('戦闘不能・復活・全滅', () => {
  const s = makeState({ job: 'priest', gold: 101, map: 'forest', x: 1, y: 11 });
  const [m, bram] = s.party;
  master(m, 'priest');
  P.gainExp(m, 600);
  m.mp = P.stats(m).maxMp;
  bram.hp = 1; bram.poison = true; m.hp = 40;
  const b = C.createBattle(s, ['armor']);
  const { events } = C.foeAct(s, b, 0, () => 0.99);
  assert.ok(events.some((e) => e.fx === 'fall'));
  assert.equal(bram.hp, 0);
  assert.equal(bram.poison, false);
  assert.equal(b.result, null, '1人でも残れば続く');
  s.items.herb = 1; s.items.ember = 1;
  assert.ok(C.act(s, b, 0, cast('heal', 1), mid).error, '普通の回復は効かない');
  assert.ok(C.act(s, b, 0, useOf('herb', 1), mid).error);
  assert.ok(C.act(s, b, 0, useOf('ember', 0), mid).error, '倒れていない人には使えない');
  assert.equal(s.items.herb + s.items.ember, 2);
  C.act(s, b, 0, cast('recall', 1), mid);
  assert.equal(bram.hp, Math.floor(P.stats(bram).maxHp / 2));
  bram.hp = 0;
  C.act(s, b, 0, useOf('ember', 1), mid);
  assert.ok(bram.hp > 0);
  m.hp = 0; bram.hp = 1;
  C.foeAct(s, b, 0, () => 0.99);
  assert.equal(b.result, 'lose');
  P.defeat(s);
  assert.equal(s.gold, 50);
  assert.equal(s.map, 'town');
  assert.ok(s.party.every((p) => p.hp === P.stats(p).maxHp && !p.poison));
  assert.ok(validate(s));
});

test('使えない行動は番を消費しない', () => {
  const s = makeState({ hero: { mp: 0 } });
  const b = C.createBattle(s, ['puru']);
  for (const a of [cast('smash'), useOf('herb'), cast('thunder'), useOf('ember', 1), useOf('firepot')]) {
    assert.ok(C.act(s, b, 0, a, mid).error);
  }
  assert.ok(C.act(s, b, 1, cast('cover', 1), mid).error, '自分はかばえない');
  assert.equal(s.items.herb, 2);
  assert.equal(b.foes[0].hp, b.foes[0].maxHp);
});

test('みがまえる・かばう・名のり・守りの祈りで被害が変わる', () => {
  const run = (setup) => {
    const s = makeState({ exp: 1100, job: 'priest' });
    master(P.heroOf(s), 'priest');
    const b = C.createBattle(s, ['armor']);
    setup(s, b);
    const hp = s.party.map((m) => m.hp);
    C.foeAct(s, b, 0, () => 0.3); // 先頭（主人公）を狙う
    return hp.map((h, i) => h - s.party[i].hp);
  };
  const plain = run(() => {});
  assert.ok(plain[0] > 0 && plain[1] === 0);
  assert.ok(run((s, b) => C.act(s, b, 0, cast('brace'), mid))[0] <= plain[0] / 2 + 1);
  assert.ok(run((s, b) => C.act(s, b, 0, cast('prayer'), mid))[0] < plain[0] * 0.7);
  for (const action of [cast('cover', 0), cast('taunt')]) {
    const [a, c] = run((s, b) => C.act(s, b, 1, action, mid));
    assert.equal(a, 0, action.id);
    assert.ok(c > 0, action.id);
  }
});

test('通常戦闘は3回目までに必ず逃げられ、ボスからは逃げられない', () => {
  const s = makeState();
  let b = C.createBattle(s, ['jelly', 'jelly']);
  for (let i = 0; i < 3; i++) C.act(s, b, 0, { type: 'run' }, () => 0.999);
  assert.equal(b.result, 'run');
  b = C.createBattle(s, ['golem']);
  C.act(s, b, 0, { type: 'run' }, () => 0);
  assert.equal(b.result, null);
});

test('どの編成・職業・行動でも値を壊さず、4人対4体まで必ず決着する', () => {
  const rng = seeded(7);
  const ids = Object.keys(ENEMIES);
  for (const job of Object.keys(JOBS)) for (let n = 0; n < 250; n++) {
    const s = makeState({ job, exp: EXP_TABLE[n % 30] });
    if (n % 2) partyOfFour(s);
    for (const j of Object.keys(JOBS)) P.unlockJob(s, j);
    for (const j of Object.keys(JOBS)) master(P.heroOf(s), j);
    P.setSub(P.heroOf(s), P.subChoices(P.heroOf(s))[n % (6 * (Object.keys(JOBS).length - 1))].id);
    for (const k of Object.keys(s.items)) s.items[k] = 5;
    const b = C.createBattle(s, Array.from({ length: 1 + (n % 4) }, (_, i) => ids[(n + i * 5) % ids.length]));
    const acts = [{ type: 'attack' }, { type: 'run' }, ...Object.keys(SKILLS).map((id) => ({ type: 'skill', id })), ...Object.keys(ITEMS).map((id) => ({ type: 'item', id }))];
    let guard = 0;
    while (!b.result && guard++ < 6000) {
      const u = C.nextActor(s, b, rng);
      if (u.side === 'foe') C.foeAct(s, b, u.i, rng);
      else for (let t = 0; t < 40; t++) {
        const a = t === 39 ? C.autoAction(b) : { ...acts[Math.floor(rng() * acts.length)], target: Math.floor(rng() * s.party.length) };
        const { error, events } = C.act(s, b, u.i, a, rng);
        if (!error) { assert.ok(events.every((e) => e.text && !/undefined|NaN/.test(e.text))); break; }
      }
      for (const m of s.party) {
        const st = P.stats(m);
        assert.ok(Number.isInteger(m.hp) && Number.isInteger(m.mp) && m.hp >= 0 && m.hp <= st.maxHp && m.mp >= 0 && m.mp <= st.maxMp);
      }
      for (const f of b.foes) assert.ok(Number.isInteger(f.hp) && f.hp >= 0 && f.hp <= f.maxHp);
    }
    assert.ok(b.result, `${job} ${n}`);
  }
});

// ---- 第2・3章 ----
test('攻め低下は攻撃と魔力を下げ、重ならず、効かない相手には効かない', () => {
  const s = partyOfFour(makeState({ exp: 3600 }));
  const shino = s.party.findIndex((m) => m.id === 'shino');
  const b = C.createBattle(s, ['lamp', 'pick']);
  const { events } = C.act(s, b, shino, cast('daze'), () => 0.1);
  assert.equal(events.filter((e) => /攻めが 弱まった/.test(e.text)).length, 2, '敵全体に効く');
  for (const f of b.foes) assert.deepEqual([f.atk, f.mag, f.hp], [Math.floor(ENEMIES[f.id].atk * 0.8), Math.floor(ENEMIES[f.id].mag * 0.8), f.maxHp]);
  assert.match(C.act(s, b, shino, cast('daze'), () => 0.1).events.at(-1).text, /うまく かからなかった/, '重ねて下がらない');
  C.act(s, b, shino, cast('unravel'), () => 0.1);
  assert.equal(b.foes[1].crushed, true);
  assert.equal(b.foes[0].crushed, false, 'カンテラの守りは下がらない');
});

test('データで書いた敵の行動: 溜め・全体・毒・回復・後半の変化', () => {
  const setup = (id, ids = [id]) => { const s = partyOfFour(makeState({ exp: 6000 })); s.party.forEach((m) => { m.hp = P.stats(m).maxHp; }); return [s, C.createBattle(s, ids)]; };
  const hurt = (s) => s.party.filter((m) => m.hp < P.stats(m).maxHp).length;
  // ウタカタは2番目の行動で必ず溜め、次の番に味方全体へ放つ
  let [s, b] = setup('uta');
  const turns = [];
  for (let i = 0; i < 3; i++) { s.party.forEach((m) => { m.hp = P.stats(m).maxHp; }); turns.push([C.foeAct(s, b, 0, () => 0.99).events.map((e) => e.text).join(), b.foes[0].charging, hurt(s)]); }
  assert.match(turns[1][0], /息を 吸いこんだ/);
  assert.deepEqual(turns[1].slice(1), [true, 0]);
  assert.match(turns[2][0], /大うねり/);
  assert.deepEqual(turns[2].slice(1), [false, 4]);
  // 体力が半分を切ると一度だけ変化し、力が増す
  b.foes[0].hp = Math.floor(b.foes[0].maxHp * 0.4);
  const before = b.foes[0].atk;
  assert.match(C.foeAct(s, b, 0, () => 0.99).events[0].text, /悲鳴に 変わった/);
  assert.ok(b.foes[0].atk > before);
  assert.doesNotMatch(C.foeAct(s, b, 0, () => 0.99).events[0].text, /悲鳴に 変わった/);
  // 藻がらみは毒を与え、ろうそくは傷ついた仲間だけを治す
  [s, b] = setup('kelp');
  C.foeAct(s, b, 0, () => 0.1);
  assert.equal(s.party.filter((m) => m.poison).length, 1);
  [s, b] = setup('candle', ['bell', 'candle']);
  assert.doesNotMatch(C.foeAct(s, b, 1, () => 0.1).events[0].text, /てらした/);
  b.foes[0].hp = 10;
  assert.match(C.foeAct(s, b, 1, () => 0.1).events[0].text, /てらした/);
  assert.equal(b.foes[0].hp, 10 + Math.floor(b.foes[0].maxHp * 0.25));
});

test('おまかせは、効かないと分かった敵を避け、効く相手がいなければ手を止める', () => {
  const s = partyOfFour(makeState({ exp: 3600 }));
  const b = C.createBattle(s, ['veil', 'drown']);
  assert.equal(C.autoAction(b, s, 0).target, 0, '判明するまでは体力の少ない敵を狙う');
  C.act(s, b, 0, attack, mid);
  assert.equal(b.foes[0].hp, b.foes[0].maxHp);
  assert.equal(C.autoAction(b, s, 0).target, 1);
  b.foes[1].hp = 0;
  assert.equal(C.autoAction(b, s, 0), null);
});

test('物理無効の敵は、MPがなくても、だれの手でも道具で倒せる', () => {
  for (const [id, pot, exp] of [['veil', 'firepot', 1440], ['haze', 'lightpot', 2920]]) for (let i = 0; i < 4; i++) {
    const s = partyOfFour(makeState({ exp }));
    for (const m of s.party) m.mp = 0;
    s.items[pot] = 9;
    const b = C.createBattle(s, [id]);
    let used = 0;
    while (!b.result) { assert.ok(C.act(s, b, i, useOf(pot), mid).events); used++; }
    assert.ok(used <= 3, `${id} に ${used} 個`);
  }
});

test('仲間は主人公のレベルに合わせて加わり、自分の装備と特技を持つ', () => {
  for (const exp of [420, 1440, 3600]) {
    const s = advance(makeState({ exp }), 'shino');
    assert.deepEqual(s.party.map((m) => m.id), ['hero', 'bram', 'yuzuri', 'shino']);
    for (const m of s.party) assert.equal(m.lv, P.heroOf(s).lv);
    for (const m of s.party.slice(1)) for (const id of Object.values(m.equip)) if (id) assert.equal(P.gearProblem(m, id), null);
    assert.ok(P.skillsOf(s.party[2]).includes('mend') && P.skillsOf(s.party[3]).includes('cinder'));
    assert.ok(P.changeJob(s, 'ranger'));
    assert.ok(P.setSub(P.heroOf(s), 'heal'), '新しい職業でも特技を付け替えられる');
    assert.ok(validate(s));
  }
  // ユズリの全体回復は味方全体に効く
  const s = advance(makeState({ exp: 1440 }), 'shino');
  s.party.forEach((m) => { m.hp = 10; });
  const b = C.createBattle(s, ['gull']);
  C.act(s, b, 2, cast('tide'), mid);
  assert.ok(s.party.every((m) => m.hp > 10));
});

test('出現する編成は、どれも4人で最後まで戦える', () => {
  const rng = seeded(31);
  for (const [map, m] of Object.entries(MAPS)) for (const [ids] of m.foes ?? []) for (const job of Object.keys(JOBS)) {
    const s = advance(makeState({ exp: 6000, gold: 9999 }), 'shino');
    P.changeJob(s, job);
    for (const id of MAPS.kamadori.shop.gear) P.addGear(s, id);
    for (const m of s.party) P.equipBest(s, m);
    P.fullHeal(s);
    const b = C.createBattle(s, ids);
    for (let guard = 0; !b.result && guard < 400; guard++) {
      const u = C.nextActor(s, b, rng);
      if (u.side === 'foe') { C.foeAct(s, b, u.i, rng); continue; }
      s.items.firepot = 9; s.items.lightpot = 9;
      const live = b.foes.findIndex((f) => f.hp > 0);
      const a = C.autoAction(b, s, u.i) ?? useOf(ENEMIES[b.foes[live].id].aff.fire > 0 ? 'firepot' : 'lightpot', live);
      assert.ok(C.act(s, b, u.i, a, rng).events, `${map} ${ids}`);
    }
    assert.equal(b.result, 'win', `${map} ${ids} ${job}`);
  }
});
