// データの検査: 詰み防止、未定義のID、マップ、ドット絵
import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPANIONS, JOBS, JOB_LEVEL_MAX } from '../js/data/jobs.js';
import { COMMON_SKILLS, ELEMENTS, SKILLS, TRAITS } from '../js/data/skills.js';
import { GEAR, SLOTS } from '../js/data/gear.js';
import { CHESTS, ITEMS } from '../js/data/items.js';
import { ENEMIES } from '../js/data/enemies.js';
import { FOE_MAX, affinity } from '../js/combat.js';
import { MAPS, chestId, isExit, isWalkable, tileAt } from '../js/maps.js';
import { FOE_NAMES, foe } from '../js/sprites/foes.js';
import { LOOKS, POSES, battler, walker } from '../js/sprites/heroes.js';
import { ground, object } from '../js/sprites/tiles.js';
import { backdrop, vista } from '../js/sprites/scenes.js';
import { EFFECT_NAMES, FRAMES, effectFrame } from '../js/sprites/effects.js';

// 物理無効の敵を出してよいマップ。魔法役の仲間（段階3のユズリ）が加わった後の場所を足していく
const MAGE_JOINED = [];
const spawns = Object.entries(MAPS).flatMap(([map, { foes }]) => (foes ?? []).flatMap(([ids]) => ids.map((id) => [map, id])));
spawns.push(['forest', 'golem'], ['tower', 'nox']);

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
  for (const c of Object.values(CHESTS)) assert.ok(c.gold > 0 || (ITEMS[c.item] && c.count > 0));
  for (const m of Object.values(MAPS)) for (const [ids, w] of m.foes ?? []) assert.ok(w > 0 && ids.length >= 1 && ids.length <= FOE_MAX && ids.every((id) => ENEMIES[id] && !ENEMIES[id].boss));
});

test('マップの形・出入口・到達できる場所が正しい', () => {
  const flags = { quest: true, golem: false, boss: false };
  const found = new Set();
  for (const [id, map] of Object.entries(MAPS)) {
    for (const row of map.rows) assert.equal(row.length, map.rows[0].length, `${id} ${row}`);
    const starts = Object.values(MAPS).flatMap((m) => Object.values(m.exits)).filter((e) => e.to === id).map((e) => e.at);
    if (map.start) starts.push(map.start, map.respawn);
    for (const [x, y] of starts) {
      const ch = tileAt(flags, id, x, y);
      assert.ok(isWalkable(ch) && !isExit(id, ch), `${id} ${x},${y}`);
    }
    const seen = new Set([String(starts[0])]);
    const touched = new Set();
    const queue = [starts[0]];
    while (queue.length) {
      const [cx, cy] = queue.shift();
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const [nx, ny] = [cx + dx, cy + dy];
        const ch = tileAt(flags, id, nx, ny);
        assert.notEqual(ch, null, `${id} の外へ出られる ${nx},${ny}`);
        touched.add(ch);
        if (ch === 'C') found.add(chestId(id, nx, ny));
        if (!isWalkable(ch) || isExit(id, ch) || seen.has(`${nx},${ny}`)) continue;
        seen.add(`${nx},${ny}`); queue.push([nx, ny]);
      }
    }
    for (const p of starts) assert.ok(seen.has(String(p)), `${id} ${p}`);
    for (const ch of new Set(map.rows.join('').match(/[A-Z]/g))) assert.ok(touched.has(ch), `${id} の ${ch} に届かない`);
  }
  assert.deepEqual([...found].sort(), Object.keys(CHESTS).sort());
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
      assert.equal(painted(ground('~=,'.includes(ch) ? ch : '.', map.floor, !!map.dark, 0), ch), 256, `${id} ${ch}`);
      if (!'.,_~='.includes(ch)) assert.ok(painted(object(ch, { dark: !!map.dark }, 0), ch) > 5, `${id} ${ch}`);
    }
    if (map.foes) assert.equal(painted(backdrop(id), id), 200 * 220, `${id} の背景`);
  }
  for (const lit of [true, false]) assert.equal(painted(vista(lit), 'vista'), 180 * 320);
  for (const name of [...EFFECT_NAMES, ...Object.keys(ELEMENTS)]) for (let f = 0; f < FRAMES; f++) assert.ok(painted(effectFrame(name, f), name), `${name} ${f}`);
});
