// node --test tests/rules.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { CHESTS, ENEMIES, EXP_TABLE, JOBS, SKILLS } from '../js/data.js';
import { MAPS, chestId, isExit, isWalkable, tileAt } from '../js/maps.js';
import * as R from '../js/rules.js';
import { SAVE_KEY, exportCode, importCode, load, save, validate } from '../js/save.js';
import { SPRITE_NAMES, colorOf, grid } from '../js/sprites.js';

const mid = () => 0.5;
const memory = (init) => {
  const m = new Map(init ? [[SAVE_KEY, init]] : []);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};
const hero = (patch = {}) => Object.assign(R.newState('トモリ', 'sword'), patch);

test('ダメージは最低1で、攻撃力が高いほど大きい', () => {
  assert.equal(R.physDamage(1, 999, mid), 1);
  assert.equal(R.physDamage(20, 10, mid), 15);
});

test('全職業でレベルアップごとに4能力が育ち、特技を覚える', () => {
  for (const job of Object.keys(JOBS)) {
    const s = R.newState('あ', job);
    const ups = R.gainExp(s, EXP_TABLE.at(-1));
    assert.equal(s.lv, 10);
    assert.equal(ups.length, 9);
    for (const u of ups) for (const n of Object.values(u.diff)) assert.ok(n >= 1, job);
    assert.equal(R.skillsOf(s).length, 4);
    assert.equal(R.expToNext(s), null);
  }
});

test('買い物・装備・宿屋は残高を正しく扱う', () => {
  const s = hero({ gold: 59, hp: 1 });
  assert.equal(R.buyGear(s, 'w1'), false);
  assert.equal(s.gold, 59);
  s.gold = 60;
  const before = R.stats(s).atk;
  assert.ok(R.buyGear(s, 'w1'));
  assert.equal(s.gold, 0);
  assert.equal(R.buyGear(s, 'w1'), false);
  assert.ok(R.equip(s, 'w1'));
  assert.equal(R.stats(s).atk, before + 4);
  assert.equal(R.equip(s, 'a3'), false);
  assert.equal(R.stayInn(s), false);
  assert.equal(s.hp, 1);
  s.gold = R.innPrice(s);
  assert.ok(R.stayInn(s));
  assert.equal(s.hp, R.stats(s).maxHp);
  assert.equal(R.buyItem(s, 'herb'), false);
});

test('MP不足・不要な道具・未習得の特技ではターンを消費しない', () => {
  const s = hero({ mp: 0 });
  const b = R.createBattle('puru');
  for (const a of [{ type: 'skill', id: 'smash' }, { type: 'item', id: 'herb' }, { type: 'skill', id: 'thunder' }]) {
    assert.ok(R.takeTurn(s, b, a, mid).error);
  }
  assert.equal(b.turn, 0);
  assert.equal(s.items.herb, 2);
});

test('みがまえると被害が半分になる。ボスからは逃げられない', () => {
  const lost = (action) => {
    const s = hero();
    R.takeTurn(s, Object.assign(R.createBattle('puru'), { hp: 999 }), action, mid);
    return R.stats(s).maxHp - s.hp;
  };
  assert.ok(lost({ type: 'skill', id: 'brace' }) <= Math.ceil(lost({ type: 'attack' }) / 2));
  for (const id of ['golem', 'nox']) {
    const b = R.createBattle(id);
    R.takeTurn(hero(), b, { type: 'run' }, () => 0);
    assert.notEqual(b.result, 'run');
  }
});

test('全職業・全敵・全特技の戦闘が、値を壊さず必ず決着する', () => {
  let seed = 7;
  const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const job of Object.keys(JOBS)) for (const id of Object.keys(ENEMIES)) for (let n = 0; n < 40; n++) {
    const s = R.newState('あ', job);
    R.gainExp(s, EXP_TABLE[n % 10]);
    s.items = { herb: 5, drop: 5, antidote: 5 };
    const b = R.createBattle(id);
    const acts = [{ type: 'attack' }, { type: 'run' }, ...Object.keys(SKILLS).map((k) => ({ type: 'skill', id: k })), ...['herb', 'drop', 'antidote'].map((k) => ({ type: 'item', id: k }))];
    let i = 0;
    while (!b.result && i++ < 3000) {
      R.takeTurn(s, b, acts[Math.floor(rng() * acts.length)], rng);
      const st = R.stats(s);
      assert.ok(s.hp >= 0 && s.hp <= st.maxHp && s.mp >= 0 && s.mp <= st.maxMp && b.hp >= 0 && b.hp <= b.maxHp);
      assert.ok([s.hp, s.mp, b.hp].every(Number.isInteger));
    }
    assert.ok(b.result);
  }
});

test('敗北すると所持金が半分になり、町で全回復する', () => {
  const s = hero({ gold: 101, hp: 0, poison: true, map: 'forest', x: 1, y: 11 });
  s.flags.quest = true;
  R.defeat(s);
  assert.equal(s.gold, 50);
  assert.equal(s.map, 'town');
  assert.equal(s.poison, false);
  assert.ok(validate(s));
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
    for (const [x, y] of [starts[0]].concat([])) {
      const queue = [[x, y]];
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
    }
    for (const p of starts) assert.ok(seen.has(String(p)), `${id} ${p}`);
    for (const ch of new Set(map.rows.join('').match(/[A-Z]/g))) assert.ok(touched.has(ch), `${id} の ${ch} に届かない`);
  }
  assert.deepEqual([...found].sort(), Object.keys(CHESTS).sort());
});

test('ドット絵は長方形で、未定義の色がない', () => {
  for (const name of SPRITE_NAMES) {
    const g = grid(name);
    const w = name === 'nox' ? 24 : 16;
    assert.equal(g.length, w, name);
    for (const row of g) {
      assert.equal(row.length, w, `${name} ${row.join('')}`);
      for (const ch of row) if (ch !== '.') assert.ok(colorOf(name, ch), `${name} ${ch}`);
    }
  }
});

test('保存した内容がそのまま読み込まれ、壊れたデータは corrupt になる', () => {
  const st = memory();
  assert.equal(load(st).status, 'none');
  const s = hero({ gold: 77 });
  assert.ok(save(s, st));
  assert.deepEqual(load(st), { status: 'ok', state: s });
  for (const raw of ['', '{', 'null', '[]', '{"v":2}', JSON.stringify({ ...s, hp: 9999 })]) {
    assert.equal(load({ getItem: () => raw }).status, 'corrupt', raw);
  }
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(load(broken).status, 'unavailable');
  assert.equal(save(s, broken), false);
});

test('不正な値はすべて拒否する', () => {
  const bad = [
    { v: 2 }, { name: '' }, { name: '1234567' }, { name: ' a' }, { name: 'a\n' }, { name: 5 },
    { job: 'constructor' }, { job: 'x' }, { lv: 5 }, { exp: -1 }, { exp: 1.5 }, { exp: '0' },
    { hp: 0 }, { hp: 33 }, { mp: 99 }, { gold: -1 }, { gold: 1e9 }, { poison: 0 },
    { weapon: 'w3' }, { weapon: 'a0' }, { gear: [] }, { gear: ['w0', 'a0', 'a0'] }, { gear: ['w0', 'a0', 'zz'] },
    { items: null }, { items: { herb: 1 } }, { items: { herb: 100, drop: 0, antidote: 0 } },
    { map: 'plain' }, { map: 'toString' }, { x: 0, y: 0 }, { x: 7, y: 14 }, { x: 999 },
    { flags: { quest: false, golem: true, boss: false } }, { flags: {} }, { chests: ['x'] },
    { map: 'tower', x: 6, y: 9, flags: { quest: true, golem: false, boss: false } }, { time: -1 }, { battles: null },
  ];
  assert.ok(validate(hero()));
  for (const p of bad) assert.equal(validate(hero(p)), null, JSON.stringify(p));
});

test('セーブ文字列は往復で同じ内容に戻る', () => {
  for (const name of ['トモリ', '𠮷野🔥', 'A b']) {
    const s = hero({ name });
    const code = exportCode(s);
    assert.match(code, /^TRPG1\.[\w-]+\.[0-9a-f]{8}$/);
    assert.deepEqual(importCode(code), { state: s });
    assert.deepEqual(importCode(`\n  ${code.slice(0, 40)}\n${code.slice(40)}  `), { state: s });
  }
});

test('壊れたセーブ文字列を拒否する', () => {
  const code = exportCode(hero());
  for (let i = 0; i < code.length; i++) {
    const c = code[i] === 'A' ? 'B' : 'A';
    assert.ok(importCode(code.slice(0, i) + c + code.slice(i + 1)).error, `改変 ${i}`);
    assert.ok(importCode(code.slice(0, i)).error, `途中切れ ${i}`);
  }
  for (const x of ['', '   ', 'こんにちは', code + code, code.replace('TRPG1', 'TRPG2'), 'A'.repeat(6000), null]) {
    assert.ok(importCode(x).error);
  }
});
