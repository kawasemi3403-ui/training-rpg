// セーブの検査、書き出し・読み込み、旧版からの変換
import assert from 'node:assert/strict';
import test from 'node:test';
import * as P from '../js/party.js';
import { OLD_SAVE_KEY, SAVE_KEY, exportCode, importCode, load, save, validate } from '../js/save.js';
import { migrateV1 } from '../js/migrate.js';
import { FLAGS, MAPS } from '../js/maps.js';
import { COMPANIONS } from '../js/data/jobs.js';
import { advance, makeState, master, oldSaves, stage1Saves } from './helpers.mjs';

const memory = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};
// 転職・付け替え・専用装備・図鑑まで使った状態
function rich() {
  const s = makeState({ exp: 700, gold: 77, map: 'plain', x: 5, y: 13 });
  const m = P.heroOf(s);
  master(m, 'mage', 6); master(m, 'priest', 4);
  for (const id of ['s1', 'm1', 'r1', 'c2', 'b1']) P.addGear(s, id);
  P.equip(s, m, 's1');
  P.setSub(m, 'circle');
  P.changeJob(s, 'mage');
  P.equipBest(s, m); P.equipBest(s, s.party[1]);
  P.setSub(m, 'heal');
  s.party[1].hp = 0;
  s.dex = { puru: { kills: 3, known: ['phys', 'bolt'] } };
  s.chests = ['forest:1,1'];
  return s;
}

test('職業変更後の状態が、保存と書き出しの往復で変わらない', () => {
  for (const s of [makeState({ quest: false }), makeState(), rich()]) {
    const st = memory();
    assert.equal(load(st).status, 'none');
    assert.ok(save(s, st));
    assert.deepEqual(load(st), { status: 'ok', state: s });
    const code = exportCode(load(st).state);
    assert.match(code, /^TRPG2\.[\w-]+\.[0-9a-f]{8}$/);
    assert.deepEqual(importCode(code), { state: s });
    assert.deepEqual(importCode(`\n  ${code.slice(0, 40)}\n${code.slice(40)}  `), { state: s });
  }
  for (const name of ['トモリ', '𠮷野🔥', 'A b']) assert.equal(importCode(exportCode(makeState({ name }))).state.name, name);
});

test('旧版セーブを変換し、進み具合・持ち物・覚えた特技を引き継ぐ', () => {
  assert.equal(oldSaves.length, 12);
  for (const { job, stage, save: old, code, skills } of oldSaves) {
    const label = `${job} ${stage}`;
    const storage = memory({ [OLD_SAVE_KEY]: JSON.stringify(old) });
    const r = load(storage);
    assert.equal(r.status, 'ok', label);
    assert.ok(r.migrated);
    const s = r.state;
    const m = P.heroOf(s);
    assert.deepEqual(validate(s), s, label);
    for (const k of ['name', 'gold', 'map', 'x', 'y', 'battles', 'time', 'chests']) assert.deepEqual(s[k], old[k], `${label} ${k}`);
    for (const k of FLAGS) assert.equal(s.flags[k], old.flags[k] ?? false, `${label} ${k}`);
    for (const k of ['job', 'lv', 'exp', 'hp', 'mp', 'poison']) assert.equal(m[k], old[k], `${label} ${k}`);
    for (const k of Object.keys(old.items)) assert.equal(s.items[k], old.items[k]);
    assert.equal(m.equip.weapon, old.weapon); assert.equal(m.equip.armor, old.armor);
    for (const id of old.gear) assert.equal(P.ownedGear(s, id), 1, `${label} ${id}`);
    for (const id of skills) assert.ok(P.skillsOf(m).includes(id), `${label} ${id}`);
    assert.deepEqual(s.party.map((p) => p.id), old.flags.quest ? ['hero', 'bram'] : ['hero'], label);
    if (old.flags.quest) assert.equal(s.party[1].lv, old.lv);
    // 旧版の文字列も読める。変換後の保存で旧版の控えは変わらない
    assert.deepEqual(importCode(code), { state: s, migrated: true });
    assert.ok(P.changeJob(s, job === 'mage' ? 'sword' : 'mage'));
    assert.ok(save(s, storage));
    assert.equal(storage.m.get(OLD_SAVE_KEY), JSON.stringify(old));
    assert.deepEqual(load(storage), { status: 'ok', state: s }, 'v2があれば、そちらを使う');
    assert.deepEqual(importCode(exportCode(s)), { state: s });
  }
});

test('立てない場所の旧版セーブは町から始まり、壊れた旧版セーブは拒否する', () => {
  const old = oldSaves.find((o) => o.stage === 'quest').save;
  assert.deepEqual([migrateV1({ ...old, x: 0, y: 0 }).map, P.heroOf(migrateV1({ ...old, x: 0, y: 0 })).lv], ['town', old.lv]);
  for (const p of [{ v: 2 }, { name: '' }, { job: 'constructor' }, { lv: 9 }, { exp: -1 }, { hp: 999 }, { mp: -1 }, { gold: 1e9 }, { weapon: 'w3' }, { weapon: 'a1' },
    { gear: [] }, { gear: ['w0', 'a0', 'zz'] }, { items: {} }, { flags: {} }, { map: 'toString' }, { map: 'tower' }, { chests: ['x'] }, { poison: 1 }]) {
    assert.equal(migrateV1({ ...old, ...p }), null, JSON.stringify(p));
  }
});

test('壊れたデータは corrupt になり、旧版の控えがあれば一緒に返す', () => {
  const s = makeState();
  for (const raw of ['', '{', 'null', '[]', '{"v":1}', '{"v":3}', JSON.stringify({ ...s, gold: -1 })]) {
    assert.deepEqual(load(memory({ [SAVE_KEY]: raw })), { status: 'corrupt' }, raw);
    assert.deepEqual(load(memory({ [OLD_SAVE_KEY]: raw })), { status: 'corrupt' }, raw);
  }
  const r = load(memory({ [SAVE_KEY]: '{', [OLD_SAVE_KEY]: JSON.stringify(oldSaves[1].save) }));
  assert.equal(r.status, 'corrupt');
  assert.ok(validate(r.old));
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(load(broken).status, 'unavailable');
  assert.equal(save(s, broken), false);
});

test('不正な値はすべて拒否する', () => {
  const change = (fn) => { const s = rich(); fn(s, s.party[0], s.party[1]); return s; };
  assert.ok(validate(change(() => {})));
  const bad = {
    版: (s) => { s.v = 1; }, 空の名前: (s) => { s.name = ''; }, 長い名前: (s) => { s.name = '1234567'; }, 改行: (s) => { s.name = 'a\n'; },
    金: (s) => { s.gold = 1e9; }, 時間: (s) => { s.time = -1; }, 進行: (s) => { s.flags.boss = true; }, 進行の型: (s) => { s.flags.quest = 1; },
    知らない道具: (s) => { s.items.zz = 1; }, 道具の数: (s) => { s.items.herb = 100; }, 宝箱: (s) => { s.chests = ['x']; },
    知らない装備: (s) => { s.gear.zz = 1; }, 装備の数: (s) => { s.gear.s1 = 99; }, 装備ゼロ個: (s) => { s.gear.s1 = 0; }, 継承した名前: (s) => { s.gear = { toString: 1 }; },
    図鑑の敵: (s) => { s.dex.zz = { kills: 0, known: [] }; }, 図鑑の項目: (s) => { s.dex.puru.known = ['zz']; }, 図鑑の重複: (s) => { s.dex.puru.known = ['phys', 'phys']; },
    壁の中: (s) => { s.x = 0; s.y = 0; }, 出口の上: (s) => { s.x = 1; s.y = 13; }, 場所: (s) => { s.map = 'toString'; }, カギなし灯台: (s) => { s.map = 'tower'; s.x = 6; s.y = 9; }, 宿: (s) => { s.inn = 'plain'; },
    仲間なし: (s) => { s.party.pop(); }, 主人公なし: (s) => { s.party.shift(); }, 同じ仲間: (s) => { s.party.push(structuredClone(s.party[1])); }, 知らない仲間: (s, m, b) => { b.id = 'constructor'; },
    レベル: (s, m) => { m.lv = 30; }, 経験値: (s, m) => { m.exp = 1.5; }, HP: (s, m) => { m.hp = 9999; }, MP: (s, m) => { m.mp = -1; }, 全員戦闘不能: (s, m) => { m.hp = 0; }, 倒れて毒: (s, m, b) => { b.poison = true; },
    知らない職業: (s, m) => { m.job = 'constructor'; }, 未解放の職業: (s, m) => { delete m.jobs.mage; }, 熟練度: (s, m) => { m.jobs.mage.jp = 9999; }, 熟練度なし: (s, m) => { m.jobs.mage = {}; },
    未習得の付け替え: (s, m) => { m.jobs.mage.sub = 'dawn'; }, 今の職の付け替え: (s, m) => { m.jobs.mage.sub = 'spark'; }, 仲間の特技: (s, m) => { m.jobs.mage.sub = 'cover'; }, 変な付け替え: (s, m) => { m.jobs.mage.sub = {}; },
    着られない装備: (s, m) => { m.equip.weapon = 's1'; }, 部位ちがい: (s, m) => { m.equip.acc = 'm1'; }, ブラムに杖: (s, m, b) => { b.equip.weapon = 'm1'; }, 装備なし: (s, m) => { m.equip = null; },
  };
  for (const [name, fn] of Object.entries(bad)) assert.equal(validate(change(fn)), null, name);
});

test('後の版で増える項目が欠けていても読める', () => {
  const s = structuredClone(rich());
  delete s.items.icepot; delete s.flags.boss; delete s.party[1].equip.acc; delete s.party[0].jobs.sword;
  const v = validate(s);
  assert.equal(v.items.icepot, 0);
  assert.equal(v.flags.boss, false);
  assert.equal(v.party[1].equip.acc, null);
});

test('壊れたセーブ文字列を拒否する', () => {
  for (const code of [exportCode(makeState()), oldSaves[0].code]) {
    for (let i = 0; i < code.length; i++) {
      const c = code[i] === 'A' ? 'B' : 'A';
      assert.ok(importCode(code.slice(0, i) + c + code.slice(i + 1)).error, `改変 ${i}`);
      assert.ok(importCode(code.slice(0, i)).error, `途中切れ ${i}`);
    }
  }
  const code = exportCode(makeState());
  for (const x of ['', '   ', 'こんにちは', code + code, code.replace('TRPG2', 'TRPG1'), code.replace('TRPG2', 'TRPG3'), 'A'.repeat(40000), null]) {
    assert.ok(importCode(x).error);
  }
});

// 前の版にあった項目は、すべて同じ値で残っているか
const kept = (now, old, path = '') => {
  if (typeof old !== 'object' || old === null) assert.equal(now, old, path);
  else for (const k of Object.keys(old)) kept(now[k], old[k], `${path}.${k}`);
};
test('段階1・2の版で作ったセーブと文字列を、変換せずそのまま読める', () => {
  assert.equal(stage1Saves.length, 12);
  for (const { job, stage, save: old, code } of stage1Saves) {
    const raw = JSON.stringify(old);
    const st = memory({ [SAVE_KEY]: raw });
    const r = load(st);
    assert.equal(r.status, 'ok', `${job} ${stage}`);
    assert.equal(r.migrated, undefined);
    kept(r.state, old);
    assert.equal(r.state.party.length, old.party.length);
    // 増えるのは、まだ立っていない印と、0個の道具だけ
    assert.deepEqual(Object.keys(r.state).sort(), Object.keys(old).sort());
    for (const k of FLAGS) if (!(k in old.flags)) assert.equal(r.state.flags[k], false);
    for (const k of Object.keys(r.state.items)) if (!(k in old.items)) assert.equal(r.state.items[k], 0);
    assert.deepEqual(importCode(code), { state: r.state });
    assert.deepEqual(importCode(exportCode(r.state)), { state: r.state });
    assert.ok(save(r.state, st));
    assert.deepEqual(load(st), r, '保存し直しても同じ');
  }
});

test('第2・3章のどの段階でも、保存と書き出しができる', () => {
  for (const flag of FLAGS) for (const [map, m] of Object.entries(MAPS)) {
    const s = advance(makeState({ exp: 3600 }), flag);
    if (m.need && !s.flags[m.need]) {
      // まだ行けない場所にいるセーブと、泊まれるはずのない宿は受け付けない
      const at = Object.values(MAPS).flatMap((e) => Object.values(e.exits)).find((e) => e.to === map).at;
      assert.equal(validate({ ...s, map, x: at[0], y: at[1] }), null, `${flag} ${map}`);
      assert.equal(validate({ ...s, inn: map }), null);
      continue;
    }
    const at = m.start ?? Object.values(MAPS).flatMap((e) => Object.values(e.exits)).find((e) => e.to === map).at;
    Object.assign(s, { map, x: at[0], y: at[1], inn: m.respawn ? map : 'town' });
    assert.deepEqual(validate(s), s, `${flag} ${map}`);
    assert.deepEqual(importCode(exportCode(s)), { state: s }, `${flag} ${map}`);
  }
  const full = advance(makeState({ exp: 3600 }), 'furnace');
  const change = (fn) => { const s = structuredClone(full); fn(s); return validate(s); };
  for (let i = 0; i < FLAGS.length - 1; i++) assert.equal(change((s) => { s.flags[FLAGS[i]] = false; }), null, `${FLAGS[i]} だけ抜けた進行`);
  for (const id of Object.keys(COMPANIONS)) assert.equal(change((s) => { s.party = s.party.filter((m) => m.id !== id); }), null, `${id} がいない`);
  assert.equal(validate({ ...makeState(), party: [...makeState().party, full.party[2]] }), null, 'まだ会っていない仲間');
  assert.equal(change((s) => { s.party[2].equip.weapon = 'm3'; }), null, 'ユズリに術士の杖');
  // 解放前の職業は拒否し、解放後に欠けていれば補う
  const early = makeState(); early.party[0].jobs.ranger = { jp: 0, sub: null };
  assert.equal(validate(early), null);
  assert.deepEqual(change((s) => { delete s.party[0].jobs.ranger; }).party[0].jobs.ranger, { jp: 0, sub: null });
  assert.ok(change((s) => { P.changeJob(s, 'ranger'); }));
});
