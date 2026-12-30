// 曲と効果音のデータ、音の設定、外部ファイルを使っていないこと
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { ELEMENTS } from '../js/data/skills.js';
import { SE, SONGS, compile, pitch } from '../js/music.js';
import { ENEMIES } from '../js/data/enemies.js';
import { MAPS } from '../js/maps.js';
import * as C from '../js/combat.js';
import { makeState, seeded } from './helpers.mjs';

const root = new URL('../', import.meta.url);
const files = readdirSync(root, { recursive: true }).filter((f) => !/^(\.git|node_modules)/.test(f));
const source = files.filter((f) => /^(js|css)\/.*\.(js|css)$|^index\.html$/.test(f)).map((f) => [f, readFileSync(new URL(f, root), 'utf8')]);

test('必要な曲がすべてあり、小節の長さとトラックの長さがそろう', () => {
  assert.deepEqual(Object.keys(SONGS), ['title', 'town', 'field', 'dungeon', 'battle', 'boss', 'lastboss', 'ending', 'harbor', 'coast', 'chapel', 'mill', 'valley', 'mine', 'keeper', 'victory', 'gameover']);
  for (const m of Object.values(MAPS)) assert.ok(SONGS[m.song], m.name);
  for (const e of Object.values(ENEMIES)) assert.ok(!e.song || SONGS[e.song], e.name);
  for (const [id, song] of Object.entries(SONGS)) {
    const bars = song.tracks.map((t) => (t.notes ? t.notes.split('|').length : t.chords.split(' ').length));
    assert.equal(new Set(bars).size, 1, `${id} の小節数 ${bars}`);
    for (const t of song.tracks) if (t.pattern && !t.hold) assert.equal(16 % t.pattern.split(' ').length, 0, id);
    if (song.drums) assert.equal(song.drums.length, 16, id);
    const c = compile(song); // 小節の長さが合わないと例外になる
    assert.ok(song.once ? c.length < 9 : c.length > 20, `${id} ${c.length}秒`);
    for (const e of c.events) assert.ok(e.t >= 0 && e.t < c.length && e.d > 0 && (e.f === 0 || (e.f > 50 && e.f < 2000)), `${id} ${JSON.stringify(e)}`);
  }
  assert.equal(Math.round(pitch('A4')), 440);
  assert.throws(() => pitch('H4'));
});

test('コードが指定する効果音が、すべてデータにある', () => {
  const used = new Set(['ok', 'cancel', 'hit', 'crit', 'magic', 'heal', 'hurt', 'down', 'revive', 'levelup', 'chest', 'buy', 'run', ...Object.keys(ELEMENTS)]);
  for (const [, text] of source) {
    for (const m of text.matchAll(/playSe\('(\w+)'\)|\bse: '(\w+)'|data-se="(\w+)"/g)) used.add(m[1] ?? m[2] ?? m[3]);
  }
  for (const id of used) assert.ok(SE[id], id);
  for (const [id, layers] of Object.entries(SE)) for (const l of layers) assert.ok(l.d > 0 && l.v > 0 && (l.w === 'noise' || l.f.every((f) => f > 0)), id);
});

test('戦闘の経過に、会心・属性・復活の印が付く', () => {
  const find = (setup, action, rng, test) => {
    const s = makeState({ exp: 1100, ...setup });
    s.items.firepot = 1; s.items.ember = 1;
    if (action.id === 'ember') s.party[1].hp = 0;
    const b = C.createBattle(s, ['puru']);
    return C.act(s, b, 0, action, rng).events.some(test);
  };
  assert.ok(find({}, { type: 'attack', target: 0 }, () => 0, (e) => e.crit && e.fx === 'hit'));
  assert.ok(find({}, { type: 'attack', target: 0 }, () => 0.5, (e) => e.crit === false && e.fx === 'hit'));
  assert.ok(find({}, { type: 'item', id: 'firepot', target: 0 }, () => 0.5, (e) => e.el === 'fire'));
  assert.ok(find({}, { type: 'item', id: 'ember', target: 1 }, () => 0.5, (e) => e.revive && e.fx === 'heal'));
  // ボスの霧は闇、灯台の迷い火は火として見せる
  const s = makeState({ exp: 1100 });
  const seen = new Set();
  const rng = seeded(5);
  for (let i = 0; i < 40; i++) for (const id of ['nox', 'wisp', 'jelly']) for (const e of C.foeAct(structuredClone(s), C.createBattle(s, [id]), 0, rng).events) if (e.el) seen.add(`${id}:${e.el}`);
  assert.ok(seen.has('nox:dark'));
  assert.ok(seen.has('wisp:fire'));
});

test('音の設定は、セーブとは別のキーに保存し、壊れていれば既定に戻す', async () => {
  const m = new Map([['training-rpg:settings', '{"fast":true}'], ['training-rpg:save:v2', 'そのまま']]);
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) } });
  try {
    const a = await import('../js/settings.js?a');
    assert.deepEqual(a.settings, { music: true, se: true, fast: true }, '段階1の設定を引き継ぐ');
    a.setSetting('music', false);
    assert.deepEqual((await import('../js/settings.js?b')).settings, { music: false, se: true, fast: true });
    assert.equal(m.get('training-rpg:save:v2'), 'そのまま');
    m.set('training-rpg:settings', '{"music":"x","se":');
    assert.deepEqual((await import('../js/settings.js?c')).settings, { music: true, se: true, fast: false });
  } finally { if (before) Object.defineProperty(globalThis, 'localStorage', before); else delete globalThis.localStorage; }
});

test('外部の音声・画像・ライブラリを使っていない', () => {
  assert.deepEqual(files.filter((f) => /\.(mp3|m4a|aac|ogg|wav|flac|mid|midi)$/i.test(f)), []);
  for (const [f, text] of source) {
    assert.doesNotMatch(text, /https?:\/\/|data:audio|new Audio\(|<audio|decodeAudioData/, f);
    for (const m of text.matchAll(/from '([^']+)'/g)) assert.ok(m[1].startsWith('.'), `${f} ${m[1]}`);
  }
});
