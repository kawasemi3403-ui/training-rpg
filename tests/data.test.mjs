// データの検査: 詰み防止、未定義のID、マップ、ドット絵
import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPANIONS, JOBS, JOB_LEVEL_MAX } from '../js/data/jobs.js';
import { COMMON_SKILLS, ELEMENTS, SKILLS, TRAITS } from '../js/data/skills.js';
import { GEAR, SLOTS } from '../js/data/gear.js';
import { CHESTS, ITEMS } from '../js/data/items.js';
import { ENEMIES } from '../js/data/enemies.js';
import { FOE_MAX, affinity } from '../js/combat.js';
import { FLAGS, MAPS, bossFlag, chestId, isExit, isWalkable, tileAt } from '../js/maps.js';
import { CHAPTERS, TALKERS, bossIntro, exitProblem, linesOf, objective } from '../js/story.js';
import { makeState } from './helpers.mjs';
import { FOE_NAMES, foe } from '../js/sprites/foes.js';
import { LOOKS, POSES, battler, walker } from '../js/sprites/heroes.js';
import { ground, object } from '../js/sprites/tiles.js';
import { backdrop, vista } from '../js/sprites/scenes.js';
import { EFFECT_NAMES, FRAMES, effectFrame } from '../js/sprites/effects.js';

// 物理無効の敵を出してよいマップ。魔法役の仲間（ユズリ）が加わった後の場所を足していく
const MAGE_JOINED = ['chapel', 'mine'];
const spawns = Object.entries(MAPS).flatMap(([map, { foes }]) => (foes ?? []).flatMap(([ids]) => ids.map((id) => [map, id])));
spawns.push(...Object.entries(MAPS).flatMap(([map, { bosses }]) => Object.values(bosses ?? {}).map((id) => [map, id])));

test('詰み防止: どの敵にも通る攻撃があり、物理無効は魔法役の加入後だけ', () => {
  for (const [id, e] of Object.entries(ENEMIES)) {
    for (const [k, v] of Object.entries(e.aff)) {
      assert.ok(Object.hasOwn(TRAITS, k), `${id} ${k}`);
      assert.ok([0, 0.25, 0.3, 0.5, 1.5].includes(v), `${id} ${k} ${v}`);
    }
    const magic = [undefined, ...Object.keys(ELEMENTS)].map((el) => affinity(id, 'magic', el));
    const phys = affinity(id, 'phys');
    assert.ok(phys > 0 || magic.some((n) => n >= 1), `${id} に通る攻撃がない`);
    // 片方がほとんど効かないなら、もう片方は十分に効く
    if (phys <= 0.25) assert.ok(magic.filter((n) => n >= 1).length >= 3, `${id} は魔法で倒せるべき`);
    if ((e.aff.magic ?? 1) <= 0.25) assert.ok(phys >= 1, `${id} は物理で倒せるべき`);
    if (e.boss) assert.ok(phys >= 0.5 && magic.filter((n) => n >= 1).length >= 2, `${id} は特定の攻撃だけに頼らず倒せるべき`);
  }
  for (const [map, id] of spawns) if (ENEMIES[id].aff.phys === 0) assert.ok(MAGE_JOINED.includes(map), `${map} の ${id}`);
  for (const m of Object.values(MAPS)) for (const [ids] of m.foes ?? []) assert.ok(ids.some((id) => ENEMIES[id].aff.phys !== 0), `${ids} が物理無効だけ`);
  // 物理無効の敵が出る章の町では、攻撃用の道具とMPの回復が買える
  for (const id of ['miotsu', 'kamadori']) assert.ok(MAPS[id].shop.items.includes('drop') && MAPS[id].shop.items.some((k) => ITEMS[k].kind === 'magic'));
  assert.ok(ITEMS.drop.price > 0 && ITEMS.firepot.price > 0);
  // MPが0でも、主人公はどの職業からでも相性を変えられる
  assert.ok(Object.values(ITEMS).some((it) => it.kind === 'magic'));
});

test('物理がほとんど効かない敵と、魔法がほとんど効かない敵が出現する', () => {
  const ids = new Set(spawns.map(([, id]) => id));
  assert.ok([...ids].some((id) => (ENEMIES[id].aff.phys ?? 1) <= 0.25));
  assert.ok([...ids].some((id) => (ENEMIES[id].aff.magic ?? 1) <= 0.25));
  assert.deepEqual([...ids].sort(), Object.keys(ENEMIES).sort(), '出番のない敵がいない');
});

test('特技・装備・道具・宝箱・敵の編成のIDが正しい', () => {
  for (const [id, j] of Object.entries(JOBS)) {
    assert.equal(j.skills.length, 6, id);
    assert.ok(j.skills.every(([lv, k]) => lv >= 1 && lv <= JOB_LEVEL_MAX && SKILLS[k]), id);
  }
  const all = [...Object.values(JOBS), ...Object.values(COMPANIONS)].flatMap((p) => p.skills.map(([, k]) => k));
  assert.deepEqual([...all, ...COMMON_SKILLS].sort(), Object.keys(SKILLS).sort(), '使われない特技や重複がない');
  for (const [id, sk] of Object.entries(SKILLS)) {
    assert.ok(['enemy', 'enemies', 'ally', 'allies', 'self', 'fallen'].includes(sk.target), id);
    if (sk.el) assert.ok(ELEMENTS[sk.el], id);
  }
  for (const [id, g] of Object.entries(GEAR)) {
    assert.ok(SLOTS[g.slot], id);
    assert.ok(g.who.length && g.who.every((w) => w === 'hero' || JOBS[w] || COMPANIONS[w]), id);
  }
  for (const c of Object.values(COMPANIONS)) for (const [slot, id] of Object.entries(c.equip)) if (id) assert.equal(GEAR[id].slot, slot);
  for (const c of Object.values(CHESTS)) assert.ok(c.gold > 0 || GEAR[c.gear] || (ITEMS[c.item] && c.count > 0));
  // 値段のある装備はどこかの店で買え、値段のない物は売らない
  const stock = new Set(Object.values(MAPS).flatMap((m) => m.shop?.gear ?? []));
  assert.deepEqual([...stock].sort(), Object.keys(GEAR).filter((id) => GEAR[id].price > 0).sort());
  assert.deepEqual([...new Set(Object.values(MAPS).flatMap((m) => m.shop?.items ?? []))].sort(), Object.keys(ITEMS).sort());
  for (const m of Object.values(MAPS)) for (const [ids, w] of m.foes ?? []) assert.ok(w > 0 && ids.length >= 1 && ids.length <= FOE_MAX && ids.every((id) => ENEMIES[id] && !ENEMIES[id].boss));
});

// flags の進み具合で、ホタリの町から歩いて行ける場所をすべて調べる。gate は出口を通れるか
function explore(flags) {
  const s = { flags };
  const seen = new Set();
  const touched = {};
  const chests = new Set();
  const queue = [['town', ...MAPS.town.start]];
  while (queue.length) {
    const [id, x, y] = queue.shift();
    if (seen.has(`${id}:${x},${y}`)) continue;
    seen.add(`${id}:${x},${y}`);
    touched[id] ??= new Set();
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const [nx, ny] = [x + dx, y + dy];
      const ch = tileAt(flags, id, nx, ny);
      assert.notEqual(ch, null, `${id} の外へ出られる ${nx},${ny}`);
      touched[id].add(ch);
      if (ch === 'C') chests.add(chestId(id, nx, ny));
      if (!isWalkable(ch)) continue;
      if (!isExit(id, ch)) { queue.push([id, nx, ny]); continue; }
      const { to, at } = MAPS[id].exits[ch];
      if (!exitProblem(s, id, ch)) queue.push([to, ...at]);
    }
  }
  return { seen, touched, chests };
}
const flagsAt = (n) => Object.fromEntries(FLAGS.map((k, i) => [k, i < n]));

test('マップの形・出入口・到達できる場所が正しい', () => {
  for (const [id, map] of Object.entries(MAPS)) {
    for (const row of map.rows) assert.equal(row.length, map.rows[0].length, `${id} ${row}`);
    const starts = Object.values(map.exits).map((e) => [e.to, e.at]);
    if (map.start) starts.push([id, map.start], [id, map.respawn]);
    // 到着地点は、どの進み具合でも立てる
    for (const [to, [x, y]] of starts) for (const n of [0, FLAGS.length]) {
      const ch = tileAt(flagsAt(n), to, x, y);
      assert.ok(isWalkable(ch) && !isExit(to, ch), `${to} ${x},${y}`);
    }
    for (const ch of new Set(map.rows.join('').match(/[A-Z0-9]/g))) {
      assert.ok('IWSCQL'.includes(ch) || map.exits[ch] || map.people?.[ch] || map.bosses?.[ch], `${id} の ${ch} に役目がない`);
    }
  }
});

test('どの進み具合でも、次の目的の人やボスに歩いて届き、町へ戻れる', () => {
  // 次の印を立てる相手のいる場所
  const goals = { quest: ['town', 'M'], golem: ['forest', 'B'], boss: ['tower', 'N'], road: ['town', 'M'], yuzuri: ['miotsu', '9'], crab: ['coast', 'B'], uta: ['chapel', 'N'], shino: ['valley', '1'], cart: ['valley', 'B'], furnace: ['mine', 'N'] };
  assert.deepEqual(Object.keys(goals), FLAGS);
  for (let n = 0; n <= FLAGS.length; n++) {
    const flags = flagsAt(n);
    const { seen, touched, chests } = explore(flags);
    if (n < FLAGS.length) {
      const [map, ch] = goals[FLAGS[n]];
      assert.ok(touched[map]?.has(ch), `${FLAGS[n]} の相手に届かない`);
    }
    // セーブの検査は「行ける場所にいる」ことだけを認める
    for (const [id, map] of Object.entries(MAPS)) if (n > 0) assert.equal(!!touched[id], !map.need || flags[map.need], `${id} ${FLAGS[n]}`);
    for (const key of seen) assert.ok(!key.startsWith('undefined'));
    if (n === FLAGS.length) {
      assert.deepEqual([...chests].sort(), Object.keys(CHESTS).sort());
      for (const [id, map] of Object.entries(MAPS)) {
        map.rows.forEach((r, y) => [...r].forEach((_, x) => { const ch = tileAt(flags, id, x, y); if (isWalkable(ch) && !isExit(id, ch)) assert.ok(seen.has(`${id}:${x},${y}`), `${id} ${x},${y} は囲まれていて入れない`); }));
        const gone = new Set([...Object.keys(map.bosses ?? {}), ...Object.entries(map.people ?? {}).filter(([, p]) => p.gone).map(([ch]) => ch)]);
        for (const ch of new Set(map.rows.join('').match(/[A-Z0-9]/g))) if (!gone.has(ch)) assert.ok(touched[id].has(ch), `${id} の ${ch} に届かない`);
      }
    }
  }
});

test('会話・ボス・章の区切りがそろい、進み具合ごとに目的が出る', () => {
  const people = Object.values(MAPS).flatMap((m) => Object.values(m.people ?? {}));
  for (const p of people) { assert.ok(TALKERS.includes(p.id), p.id); assert.ok(LOOKS[p.look], p.look); }
  assert.deepEqual(people.map((p) => p.id).sort(), [...TALKERS].sort(), '出番のない会話がない');
  assert.ok(people.length >= 20);
  const goals = new Set();
  for (let n = 0; n <= FLAGS.length; n++) {
    const s = makeState();
    s.flags = flagsAt(n);
    goals.add(objective(s));
    for (const id of TALKERS.slice(3)) for (const line of linesOf(id, s.flags)) assert.ok(line.length > 5 && line.split('\n').length <= 4, `${id} ${line}`);
  }
  assert.equal(goals.size, FLAGS.length + 1);
  for (const m of Object.values(MAPS)) for (const id of Object.values(m.bosses ?? {})) assert.ok(bossIntro(id)[0] && ENEMIES[id].boss && FLAGS.includes(bossFlag(id)), id);
  assert.deepEqual(Object.keys(CHAPTERS), ['1', '2', '3']);
});

// 塗られたドットの数。色の書き方も確かめる
const painted = (p, name) => {
  assert.equal(p.data.length, p.w * p.h, name);
  for (const c of p.data) assert.ok(c === null || /^#[0-9a-f]{6}$/.test(c), `${name} の色 ${c}`);
  return p.data.filter(Boolean).length;
};
test('全職業・仲間に4つの姿と歩く姿があり、互いに違う', () => {
  for (const { look } of [...Object.values(JOBS), ...Object.values(COMPANIONS)]) {
    assert.ok(LOOKS[look], look);
    const seen = POSES.map((pose) => { const p = battler(look, pose); assert.ok(painted(p, look) > 150, `${look} ${pose}`); return p.data.join(); });
    assert.deepEqual(POSES, ['idle', 'attack', 'hurt', 'down']);
    assert.equal(new Set(seen).size, POSES.length, look);
    for (const dir of ['up', 'down', 'left', 'right']) for (const f of [0, 1]) assert.ok(painted(walker(look, dir, f), look) > 100);
  }
});
test('全部の敵・地形・背景・攻撃の光に絵がある', () => {
  assert.deepEqual([...FOE_NAMES].sort(), Object.keys(ENEMIES).sort());
  for (const id of FOE_NAMES) assert.ok(painted(foe(id), id) > 300, id);
  for (const [id, map] of Object.entries(MAPS)) {
    for (const ch of new Set(map.rows.join(''))) {
      assert.equal(painted(ground('~=,'.includes(ch) ? ch : '.', map.floor, !!map.dark, 0, map.theme), ch), 256, `${id} ${ch}`);
      const what = { dark: !!map.dark, theme: map.theme, boss: map.bosses?.[ch], look: map.people?.[ch]?.look };
      if (!'.,_~=v'.includes(ch)) for (let seed = 0; seed < 4; seed++) assert.ok(painted(object(ch, what, seed), ch) > 5, `${id} ${ch}`);
    }
    if (map.foes) assert.equal(painted(backdrop(id), id), 200 * 220, `${id} の背景`);
  }
  for (const n of [0, 1, 2, 3]) assert.equal(painted(vista(n), 'vista'), 180 * 320);
  for (const name of [...EFFECT_NAMES, ...Object.keys(ELEMENTS)]) for (let f = 0; f < FRAMES; f++) assert.ok(painted(effectFrame(name, f), name), `${name} ${f}`);
});
