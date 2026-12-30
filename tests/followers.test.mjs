// 主人公の後ろを歩く仲間の並び
import assert from 'node:assert/strict';
import test from 'node:test';
import { fit, follow, line } from '../js/followers.js';
import { FLAGS as ALL_FLAGS, MAPS, isExit, isWalkable, tileAt } from '../js/maps.js';
import { exportCode, validate } from '../js/save.js';
import * as P from '../js/party.js';
import { makeState, seeded, stage1Saves } from './helpers.mjs';

const D = { u: [0, -1, 'up'], d: [0, 1, 'down'], l: [-1, 0, 'left'], r: [1, 0, 'right'] };
const SIZES = [2, 3, 4];
// 進み具合ごとの印（ボスや人が道をふさぐ・消えるところで分ける）
const FLAGS = [0, 2, 4, 6, 7, 9, 10].map((n) => Object.fromEntries(ALL_FLAGS.map((k, i) => [k, i < n])));
function state(size, map, x, y, flags = {}) {
  const s = makeState({ map, x, y, flags });
  for (const id of ['yuzuri', 'shino'].slice(0, size - 2)) P.join(s, id);
  s.party.length = size;
  return s;
}
const spot = (p) => `${p.x},${p.y}`;
const canStand = (s, p) => { const ch = tileAt(s.flags, s.map, p.x, p.y); return isWalkable(ch) && !isExit(s.map, ch); };
function inspect(s, list, note) {
  assert.equal(list.length, s.party.length - 1, `${note} 人数`);
  assert.deepEqual(list.map((f) => f.who).sort(), s.party.map((_, i) => i).slice(1), `${note} 全員いる`);
  assert.equal(new Set([s, ...list].map(spot)).size, s.party.length, `${note} 重なり ${[s, ...list].map(spot)}`);
  for (const f of list) { assert.ok(canStand(s, f), `${note} 立てない ${spot(f)}`); assert.ok(f.dir, `${note} 向き`); }
}
// ボスにふさがれた坑口の1マスは、ボスを倒すまで立つことがない
const enclosed = (s) => !Object.values(D).some(([dx, dy]) => canStand(s, { x: s.x + dx, y: s.y + dy }));
const inLine = (s, list) => [s, ...list].every((p, i, all) => !i || Math.abs(p.x - all[i - 1].x) + Math.abs(p.y - all[i - 1].y) === 1);
// 道順どおりに歩かせ、毎歩の並びを確かめる
function walk(s, list, path) {
  for (const k of path) {
    const from = { x: s.x, y: s.y };
    s.x += D[k][0]; s.y += D[k][1];
    assert.ok(canStand(s, s), `道順 ${k} が通れない ${spot(s)}`);
    const next = follow(list, from, { x: s.x, y: s.y });
    inspect(s, next, `${path} の ${k}`);
    for (const f of next) {
      const old = list.find((o) => o.who === f.who);
      assert.deepEqual(f.from, { x: old.x, y: old.y });
      assert.ok(Math.abs(f.x - old.x) + Math.abs(f.y - old.y) <= 1, '1歩で隣のマスまで');
    }
    list = next;
  }
  return list;
}

test('直進と曲がり角で、主人公の通った道をそのままなぞる', () => {
  for (const size of SIZES) {
    const s = state(size, 'plain', 2, 6);
    const trail = [];
    let list = line(s, 'down');
    for (const k of 'rrruuurrddddllll') { trail.unshift(spot(s)); list = walk(s, list, k); if (trail.length >= size) assert.deepEqual(list.map(spot), trail.slice(0, size - 1)); }
    // 向きは、それぞれが進んだ方向になる
    list = walk(s, list, 'rrrr'.slice(0, size));
    assert.ok(list.every((f) => f.dir === 'right'));
  }
});

test('狭い通路で引き返しても、主人公は止まらず、仲間は入れ替わる', () => {
  for (const size of SIZES) {
    const s = state(size, 'tower', 1, 9); // 幅1マスの通路
    let list = walk(s, line(s, 'left'), 'uuuuurr');
    assert.ok(inLine(s, list));
    const others = list.map(spot);
    list = walk(s, list, 'l');
    assert.deepEqual([spot(s), spot(list[0])], [others[0], '3,4'], '先頭と場所を入れ替える');
    assert.deepEqual(list.slice(1).map(spot), others.slice(1), 'ほかの仲間は動かない');
    list = walk(s, list, 'lddddd');
    assert.ok(inLine(s, list), '引き返しきると一列に戻る');
    walk(s, list, 'udududuudd');
  }
});

test('小さく回っても、行き止まりで往復しても重ならない', () => {
  for (const size of SIZES) {
    const s = state(size, 'plain', 2, 11);
    walk(s, line(s, 'up'), 'rdlurdlurrdlluldrrlrlr');
    const t = state(size, 'forest', 1, 1); // 宝箱のある行き止まり（隣のマスから始める）
    t.x = 2;
    walk(t, line(t, 'right'), 'rrlrllrr');
  }
});

test('全マップを歩き回っても、重ならず、壁や出入口に入らず、離れすぎない', () => {
  const rng = seeded(77);
  for (const size of SIZES) for (const flags of FLAGS) for (const map of Object.keys(MAPS)) for (let n = 0; n < 6; n++) {
    const s = state(size, map, 0, 0, flags);
    do { s.x = Math.floor(rng() * MAPS[map].rows[0].length); s.y = Math.floor(rng() * MAPS[map].rows.length); } while (!canStand(s, s) || enclosed(s));
    let list = line(s, 'down');
    let last = 'd';
    for (let i = 0; i < 150; i++) {
      const open = Object.keys(D).filter((k) => canStand(s, { x: s.x + D[k][0], y: s.y + D[k][1] }));
      if (!(open.includes(last) && rng() < 0.65)) last = open[Math.floor(rng() * open.length)];
      list = walk(s, list, last);
      for (const f of list) assert.ok(Math.abs(f.x - s.x) + Math.abs(f.y - s.y) <= 3, '離れすぎ');
    }
  }
});

test('どのマス・どの出入口の到着地点でも、重ならず一列に並べる', () => {
  for (const size of SIZES) for (const flags of FLAGS) for (const [map, m] of Object.entries(MAPS)) {
    const spots = [...m.rows].flatMap((r, y) => [...r].map((_, x) => [x, y]));
    for (const [x, y] of spots) for (const [,, dir] of Object.values(D)) {
      const s = state(size, map, x, y, flags);
      if (!canStand(s, s)) continue;
      if (enclosed(s)) { assert.deepEqual([map, x, y, s.flags.cart], ['valley', 19, 2, false]); continue; }
      const list = line(s, dir);
      inspect(s, list, `${map} ${x},${y}`);
      assert.ok(inLine(s, list));
    }
  }
  for (const m of Object.values(MAPS)) for (const { to, at: [x, y] } of Object.values(m.exits)) assert.ok(canStand(state(2, to, x, y), { x, y }));
  // 空いていれば、主人公の真後ろに並ぶ
  assert.deepEqual(line(state(4, 'plain', 5, 13), 'right').map(spot), ['4,13', '3,13', '2,13']);
});

test('1人なら出さず、加わった仲間は最後尾につく', () => {
  const s = state(1, 'town', 7, 9);
  assert.deepEqual(line(s, 'right'), []);
  assert.deepEqual(follow([], { x: 7, y: 9 }, { x: 7, y: 10 }), []);
  let list = [];
  for (const size of SIZES) {
    const before = list;
    s.party = state(size, 'town', 7, 9).party;
    list = fit(list, s, 'right');
    inspect(s, list, `${size}人`);
    assert.deepEqual(list.slice(0, before.length), before, '先にいた仲間は動かない');
    assert.equal(fit(list, s, 'right'), list, '人数が同じなら何もしない');
  }
  s.party.length = 2;
  inspect(s, fit(list, s, 'right'), '減ったとき');
});

test('並びを作っても、セーブの内容は変わらない', () => {
  for (const { save } of stage1Saves) {
    const s = structuredClone(save);
    let list = line(s, 'down');
    list = follow(list, { x: s.x, y: s.y }, { x: s.x, y: s.y + 1 });
    fit(list, s, 'down');
    assert.deepEqual(s, save);
    assert.equal(exportCode(validate(s)), exportCode(validate(save)));
  }
});
