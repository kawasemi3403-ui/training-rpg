// iPhone相当のブラウザで、タップだけの通し確認をする: node tests/e2e.mjs
// Playwright が必要。画像は SHOTS=フォルダ を付けたときだけ保存する。
import assert from 'node:assert/strict';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JOBS, START_JOBS } from '../js/data/jobs.js';
import { GEAR } from '../js/data/gear.js';
import { ENEMIES } from '../js/data/enemies.js';
import { MAPS, isExit, isWalkable, tileAt } from '../js/maps.js';
import * as P from '../js/party.js';
import { OLD_SAVE_KEY, SAVE_KEY, importCode, validate } from '../js/save.js';
import { SE, SONGS } from '../js/music.js';
import { advance, makeState, oldSaves, partyOfFour, stage1Saves } from './helpers.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' };
// GitHub Pages と同じく /training-rpg/ の下で配信する
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  let file = join(ROOT, normalize(path.replace(/^\/training-rpg/, '')));
  if (path === '/training-rpg/') file = join(ROOT, 'index.html');
  if (!path.startsWith('/training-rpg/') || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] ?? 'text/plain' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => { server.listen(0, r); });
const URL_BASE = `http://localhost:${server.address().port}/training-rpg/`;

const browser = await chromium.launch();
const errors = [];
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

async function open(viewport = { width: 390, height: 844 }, extra = () => {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  // 乱数を固定する。0.5 = 平均的な結果、__r を変えるとエンカウントなども操作できる
  await context.addInitScript(() => { window.__r = 0.99; Math.random = () => window.__r; });
  await context.addInitScript(extra);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  page.setDefaultTimeout(8000);
  await page.goto(URL_BASE);
  return page;
}
const rand = (page, v) => page.evaluate((x) => { window.__r = x; }, v);
const saved = (page) => page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
const savedState = async (page) => validate(JSON.parse(await saved(page)));
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
const tapText = (page, text) => page.locator('#overlay .shade:last-child button', { hasText: text }).first().tap();
const visible = (page, sel) => page.locator(sel).isVisible();

// 会話をすべて読み進める
async function talk(page) {
  await page.locator('.shade.talk').waitFor();
  while (await visible(page, '.shade.talk')) {
    await page.waitForTimeout(140);
    await page.locator('.shade.talk').tap();
    await page.waitForTimeout(30);
  }
}
async function menu(page, text) { await page.locator('#btn-menu').tap(); if (text) await tapText(page, text); }
async function saveGame(page) { await menu(page, /^セーブ$/); await tapText(page, 'とじる'); return savedState(page); }
async function inject(page, s) {
  assert.ok(validate(s), '投入するセーブが正しい');
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, JSON.stringify(s)]);
  await page.reload();
  await page.locator('#btn-continue').tap();
  await page.locator('#screen-field').waitFor();
}
const at = { map: 'plain', x: 5, y: 13 };
const quest = { quest: true, golem: false, boss: false };
// 第2・3章のマップで、立って始められる場所
const PLACES = Object.fromEntries(['miotsu', 'coast', 'chapel', 'kamadori', 'valley', 'mine'].map((id) => [id, MAPS[id].start ?? Object.values(MAPS).flatMap((m) => Object.values(m.exits)).find((e) => e.to === id).at]));
// その印まで物語を進めた、よく育った一行
function veteran(flag, map, [x, y], exp = 12000) {
  const s = advance(makeState({ exp }), flag);
  for (const [id, g] of Object.entries(GEAR)) if (g.price > 400) P.addGear(s, id);
  for (const m of s.party) P.equipBest(s, m);
  Object.assign(s.items, { herb: 40, salve: 40, drop: 5, firepot: 5, lightpot: 5 });
  P.fullHeal(s);
  return Object.assign(s, { map, x, y, gold: 3000 });
}
// 終盤の装備と十分な道具を持った2人
function strong(patch) {
  const s = makeState({ exp: 1100, ...patch });
  for (const id of ['w3', 'a3', 'b2', 'h1']) P.addGear(s, id);
  for (const m of s.party) P.equipBest(s, m);
  s.items.herb = 40;
  P.fullHeal(s);
  return s;
}

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function route(s, [tx, ty]) {
  const queue = [[s.x, s.y, []]];
  const seen = new Set([`${s.x},${s.y}`]);
  while (queue.length) {
    const [x, y, path] = queue.shift();
    for (const [d, [dx, dy]] of Object.entries(DIRS)) {
      const [nx, ny] = [x + dx, y + dy];
      if (nx === tx && ny === ty) return [...path, d];
      const ch = tileAt(s.flags, s.map, nx, ny);
      if (!isWalkable(ch) || isExit(s.map, ch) || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`); queue.push([nx, ny, [...path, d]]);
    }
  }
  throw new Error('道がない');
}
const find = (map, ch) => { const y = MAPS[map].rows.findIndex((r) => r.includes(ch)); return [MAPS[map].rows[y].indexOf(ch), y]; };
async function walk(page, path) {
  for (const d of path) { await page.locator(`#pad [data-dir=${d}]`).tap(); await page.waitForTimeout(210); }
}
async function command(page, cmd) {
  await page.waitForFunction(() => !document.querySelector('#commands button').disabled);
  await page.locator(`#commands [data-cmd=${cmd}]`).tap();
}
// 会話か次の入力待ちになるまで、メッセージをタップで早送りする
async function settle(page) {
  for (let i = 0; i < 400; i++) {
    if (await visible(page, '.shade.talk') || !await visible(page, '#screen-battle')
      || await page.locator('#commands [data-cmd=attack]').isEnabled()) return;
    await page.locator('#battle-log').tap({ timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(15);
  }
  throw new Error('戦闘が進まない');
}
// 対象を選ぶ画面が出ていれば、先頭の選べる相手をタップする
async function pickFirst(page, index = null) {
  await page.waitForTimeout(30);
  if (!await visible(page, '#btn-cancel')) return;
  await (index === null ? page.locator('.unit.pick').first() : page.locator('.member').nth(index)).tap();
}
async function attackUntilEnd(page) {
  for (;;) {
    await settle(page);
    if (await visible(page, '.shade.talk') || !await visible(page, '#screen-battle')) return;
    // 大技の予告には守り、体力が減った人を回復する
    const hp = (await page.locator('#battle-status').textContent()).match(/HP\d+\/\d+/g).map((x) => x.slice(2).split('/').map(Number));
    const weak = hp.findIndex(([now, max]) => now > 0 && now < max * 0.45);
    const herb = weak >= 0 && await visible(page, '#commands');
    if (/大きな攻撃/.test(await page.locator('#battle-log').textContent())) {
      await command(page, 'skill'); await tapText(page, 'みがまえる');
    } else if (herb) {
      await command(page, 'item');
      const item = page.locator('.options button', { hasText: /軟膏|ほたる草/ }).last(); // よく効くほう
      if (await item.count()) { await item.tap(); await pickFirst(page, weak); } else { await tapText(page, 'もどる'); await command(page, 'attack'); await pickFirst(page); }
    } else { await command(page, 'attack'); await pickFirst(page); }
    await page.waitForTimeout(30);
  }
}
// r は乱数。0なら編成表の先頭の敵が出る
async function meet(page, r = 0, dir = 'right') {
  await rand(page, r);
  const back = { right: 'left', left: 'right', up: 'down', down: 'up' };
  for (let i = 0; i < 24 && !await visible(page, '#screen-battle'); i++) {
    await page.locator(`#pad [data-dir=${dir}]`).tap({ timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(190);
    dir = back[dir];
  }
  assert.ok(await visible(page, '#screen-battle'), 'エンカウントする');
  await rand(page, 0.5);
  await settle(page);
}

const only = process.argv[2];
let passed = 0;
const failed = [];
const checks = [];
// 各確認は別々のブラウザ環境で動くので、いくつかを同時に進める
const check = (name, fn) => { if (!only || name.includes(only)) checks.push([name, fn]); };
async function worker() {
  while (checks.length) {
    const [name, fn] = checks.shift();
    const t = Date.now();
    const sec = () => ((Date.now() - t) / 1000).toFixed(1);
    try {
      await fn(); passed++;
      console.log(`ok - ${name}（${sec()}秒）`);
    } catch (e) { failed.push(name); console.error(`not ok - ${name}（${sec()}秒）\n${e.stack}`); }
  }
}

try {
  check('3職業で開始し、町長に会うまで外へ出られない', async () => {
    for (const job of START_JOBS) {
      const { name } = JOBS[job];
      const page = await open();
      assert.ok(await page.locator('#btn-continue').isDisabled());
      if (job === 'sword') await shot(page, 'title');
      await page.locator('#btn-new').tap();
      if (job === 'mage') await page.locator('#name-input').fill('  あいうえおかきく ');
      if (job === 'priest') await page.locator('#name-input').fill('<b>x');
      await page.locator('#job-list button', { hasText: name }).tap();
      if (job === 'sword') await shot(page, 'create');
      await page.locator('#btn-start').tap();
      await talk(page);
      const s = await savedState(page);
      assert.equal(P.heroOf(s).job, job);
      assert.equal(s.name, { sword: 'トモリ', mage: 'あいうえおか', priest: '<b>x' }[job]);
      assert.equal(await page.locator('#field-status b').count(), 0);
      if (job === 'sword') {
        await walk(page, ['left']);
        await page.locator('#btn-check').tap();
        assert.match(await page.locator('.message').textContent(), /変わったものはない/);
        await talk(page);
        s.x--;
        await walk(page, route(s, find('town', 'E')));
        assert.match(await page.locator('.message').textContent(), /町長/);
        await talk(page);
        const now = await saveGame(page);
        assert.equal(now.map, 'town');
        await walk(page, route(now, find('town', 'M')));
        await shot(page, 'talk');
        await talk(page);
        const after = await savedState(page);
        assert.ok(after.flags.quest);
        assert.equal(after.gold, now.gold + 50);
        assert.deepEqual(after.party.map((m) => m.id), ['hero', 'bram']);
        assert.equal(await page.locator('#field-status .row').count(), 2);
        await walk(page, route(after, find('town', 'E')));
        assert.equal(await page.locator('#place-name').textContent(), 'そよぎ草原');
        assert.equal((await savedState(page)).map, 'plain');
        await shot(page, 'field');
      }
      await page.context().close();
    }
  });

  check('戦闘: 特技・道具・味方の対象・勝利・レベルアップ', async () => {
    const page = await open();
    const s = makeState({ ...at, exp: 13 });
    P.heroOf(s).hp = 20;
    await inject(page, s);
    await meet(page);
    await shot(page, 'battle');
    assert.equal(await page.locator('.foe').count(), 1);
    assert.ok((await page.locator('.foe').boundingBox()).x < (await page.locator('.member').first().boundingBox()).x, '敵が左、味方が右');
    await command(page, 'item');
    await tapText(page, 'ほたる草');
    await page.locator('#btn-cancel').waitFor();
    assert.ok(await page.locator('.member').nth(1).isDisabled(), '減っていない人は選べない');
    await page.locator('.member').first().tap();
    await settle(page);
    await command(page, 'skill'); await tapText(page, 'かばう');
    assert.ok(await page.locator('.member').nth(1).isDisabled(), '自分はかばえない');
    await page.locator('.member').first().tap();
    await settle(page);
    await command(page, 'skill');
    await shot(page, 'skill');
    await tapText(page, '強打');
    await attackUntilEnd(page);
    let text = '';
    while (await visible(page, '.shade.talk')) {
      text += await page.locator('.message').textContent();
      await page.waitForTimeout(140); await page.locator('.shade.talk').tap(); await page.waitForTimeout(30);
    }
    assert.match(text, /経験値 4/);
    assert.match(text, /テストは レベル 2/);
    assert.match(text, /ブラムは レベル 2/);
    await page.locator('#screen-field').waitFor();
    const now = await saveGame(page);
    assert.deepEqual(now.party.map((m) => m.lv), [2, 2]);
    assert.equal(now.items.herb, s.items.herb - 1);
    assert.equal(now.gold, s.gold + ENEMIES.puru.gold);
    assert.equal(now.battles, 1);
    assert.equal(P.heroOf(now).jobs.sword.jp, ENEMIES.puru.jp);
    await page.context().close();
  });

  check('戦闘: 敵を選ぶ・やめる・弱点の表示・見きわめる・図鑑', async () => {
    const page = await open();
    const s = makeState({ ...at, job: 'mage' });
    s.items.firepot = 1;
    await inject(page, s);
    await meet(page, 0.22); // ぷるもち2体
    assert.deepEqual(await page.locator('.foe .label').allTextContents(), ['ぷるもちＡ', 'ぷるもちＢ']);
    await command(page, 'attack');
    assert.deepEqual(await page.locator('.foe .hint').allTextContents(), ['？', '？']);
    await shot(page, 'target');
    await page.locator('#btn-cancel').tap();
    assert.ok(await page.locator('#commands [data-cmd=attack]').isEnabled(), 'やめるとコマンドへ戻る');
    await command(page, 'skill'); await tapText(page, '見きわめる');
    await page.locator('.foe').nth(1).tap();
    await page.waitForFunction(() => /弱点：雷/.test(document.querySelector('#battle-log').textContent));
    await settle(page);
    await command(page, 'attack');
    assert.deepEqual(await page.locator('.foe .hint').allTextContents(), ['ふつう', 'ふつう']);
    await page.locator('.foe').nth(1).tap();
    await settle(page);
    const width = (i) => page.locator('.foe .bar i').nth(i).evaluate((n) => parseFloat(n.style.width));
    assert.equal(await width(0), 100);
    assert.ok(await width(1) < 100, '選んだ敵だけが減る');
    // おまかせと速さ
    await command(page, 'speed');
    assert.match(await page.locator('[data-cmd=speed]').textContent(), /高速/);
    await command(page, 'auto');
    await page.locator('.shade.talk').waitFor({ timeout: 20000 });
    await talk(page);
    await page.locator('#screen-field').waitFor();
    await menu(page, '敵の図鑑');
    await tapText(page, 'ぷるもち');
    assert.match(await page.locator('.dex').textContent(), /雷弱点！/);
    assert.match(await page.locator('.shade:last-child .body').textContent(), /しずめた数 2/);
    await shot(page, 'dex');
    await page.context().close();
  });

  check('戦闘: 物理が効きにくい敵と火打ち玉、戦闘不能と命の灯', async () => {
    const page = await open();
    const s = makeState({ map: 'forest', x: 3, y: 11, exp: 200 });
    s.items.firepot = 1; s.items.ember = 1;
    await inject(page, s);
    await page.evaluate(async (state) => {
      const { runBattle } = await import('./js/battle.js');
      state.party[1].hp = 0;
      window.__s = state;
      window.__done = runBattle(state, ['jelly', 'jelly']);
    }, s);
    await rand(page, 0.5);
    await settle(page);
    assert.match(await page.locator('#battle-status').textContent(), /戦闘不能/);
    await command(page, 'attack'); await pickFirst(page);
    await page.locator('.pop small', { hasText: 'ほとんど効かない' }).waitFor();
    await settle(page);
    await command(page, 'item'); await tapText(page, '火打ち玉'); await pickFirst(page);
    await page.locator('.pop small', { hasText: '弱点！' }).waitFor();
    await shot(page, 'weak');
    await settle(page);
    await command(page, 'item'); await tapText(page, '命の灯');
    assert.ok(await page.locator('.member').first().isDisabled());
    await page.locator('.member').nth(1).tap();
    await settle(page);
    assert.ok(await page.evaluate(() => window.__s.party[1].hp > 0));
    await page.context().close();
  });

  check('戦闘: にげる・全滅して町へ', async () => {
    const page = await open();
    const s = makeState({ map: 'tower', x: 6, y: 9, gold: 101, flags: { ...quest, golem: true } });
    for (const m of s.party) m.hp = 1;
    await inject(page, s);
    await meet(page);
    await command(page, 'run');
    await settle(page);
    await page.locator('#screen-field').waitFor();
    await meet(page);
    for (;;) {
      await settle(page);
      if (await visible(page, '.shade.talk')) break;
      await command(page, 'attack'); await page.waitForTimeout(30);
    }
    await talk(page);
    await page.locator('#screen-field').waitFor();
    const now = await savedState(page);
    assert.equal(now.map, 'town');
    assert.equal(now.gold, 50);
    for (const m of now.party) assert.equal(m.hp, P.stats(m).maxHp);
    await page.context().close();
  });

  check('職業変更 → 装備が外れる → おすすめ装備 → 特技の付け替え → 保存', async () => {
    const page = await open();
    const s = makeState({ exp: 300, ...at });
    const m = P.heroOf(s);
    for (const id of ['s1', 'h1', 'm1', 'r1']) P.addGear(s, id);
    P.equip(s, m, 's1'); P.equip(s, m, 'h1');
    m.hp = Math.floor(P.stats(m).maxHp / 2);
    await inject(page, s);
    await menu(page, '職業');
    assert.ok(await page.locator('.options button', { hasText: 'いまの職業' }).isDisabled());
    await shot(page, 'jobs');
    await tapText(page, '術士');
    const body = await page.locator('.shade:last-child .body').textContent();
    assert.match(body, /外れる装備 .*見習いの剣/);
    assert.match(body, /魔力 \d+→\d+（\+/);
    await shot(page, 'job-confirm');
    await tapText(page, /^職業を変える$/);
    await tapText(page, /^整える$/);
    await tapText(page, '付け替え特技');
    await tapText(page, '強打');
    await tapText(page, 'もどる');
    await tapText(page, '特技');
    await tapText(page, 'テスト');
    assert.match(await page.locator('.shade:last-child .options').textContent(), /火花.*強打/s);
    await tapText(page, 'もどる'); await tapText(page, 'もどる');
    // 装備できない物は理由つきで選べない
    await tapText(page, /^装備$/); await tapText(page, 'テスト'); await tapText(page, '武器');
    const sword = page.locator('.options button', { hasText: '見習いの剣' });
    assert.ok(await sword.isDisabled());
    assert.match(await sword.textContent(), /術士は 装備できない/);
    await shot(page, 'equip');
    await tapText(page, 'もどる'); await tapText(page, 'もどる');
    await tapText(page, 'ブラム'); await tapText(page, '防具');
    assert.ok(await page.locator('.options button', { hasText: '鎖かたびら' }).isEnabled(), '外れた防具をブラムが着られる');
    for (let i = 0; i < 3; i++) await tapText(page, 'もどる');
    await tapText(page, /^セーブ$/); await tapText(page, 'とじる');
    await page.reload();
    await page.locator('#btn-continue').tap();
    const now = P.heroOf(await saveGame(page));
    assert.equal(now.job, 'mage'); assert.equal(now.lv, m.lv); assert.equal(now.exp, 300);
    assert.deepEqual(now.equip, { weapon: 'm1', armor: 'r1', acc: null });
    assert.equal(now.jobs.mage.sub, 'smash');
    assert.ok(Math.abs(now.hp / P.stats(now).maxHp - 0.5) < 0.05);
    await page.context().close();
  });

  check('宿屋・装備屋・道具屋', async () => {
    const page = await open();
    const s = makeState({ gold: 1000 });
    s.party[1].hp = 0; Object.assign(P.heroOf(s), { hp: 3, poison: true });
    await inject(page, s);
    await walk(page, route(s, find('town', 'I')));
    await tapText(page, '泊まる');
    await talk(page);
    let now = await saveGame(page);
    for (const m of now.party) { assert.equal(m.hp, P.stats(m).maxHp); assert.equal(m.poison, false); }
    assert.equal(now.gold, 1000 - P.innPrice(s));
    await walk(page, route(now, find('town', 'W')));
    await tapText(page, '武器');
    await shot(page, 'shop');
    const text = (name) => page.locator('.options button', { hasText: name }).textContent();
    assert.match(await text('見習いの剣'), /装備：剣士.*テスト：攻撃 \d+→\d+.*ブラム：装備できない/s);
    assert.match(await text('樫の杖'), /術士になれば 装備できる/);
    await tapText(page, '見習いの剣'); await tapText(page, /^買う$/);
    assert.ok(await page.locator('.shade:last-child .options button', { hasText: 'ブラム' }).isDisabled());
    await tapText(page, 'テスト');
    await tapText(page, '樫の杖'); await tapText(page, /^買う$/);
    await tapText(page, 'もどる'); await tapText(page, 'もどる');
    now = await saveGame(page);
    assert.equal(P.heroOf(now).equip.weapon, 's1');
    assert.deepEqual(now.gear, { w0: 1, m1: 1 });
    await walk(page, route(now, find('town', 'S')));
    await tapText(page, 'ほたる草');
    await tapText(page, 'もどる');
    assert.equal((await saveGame(page)).items.herb, now.items.herb + 1);
    // 所持金が足りない物と、誰も使えない物は買えない
    await inject(page, makeState({ gold: 10, quest: false }));
    await walk(page, route(makeState({ quest: false }), find('town', 'W')));
    await tapText(page, '武器');
    assert.match(await text('見習いの剣'), /ルクスが 足りない/);
    assert.match(await text('樫柄の槍'), /いまの仲間では 装備できない/);
    assert.ok(await page.locator('.options button', { hasText: '樫柄の槍' }).isDisabled());
    await page.context().close();
  });

  check('前の版のセーブ: つづきから・文字列の読み込み・控えからの再開', async () => {
    const page = await open();
    const { save: old, code } = oldSaves.find((o) => o.job === 'mage' && o.stage === 'golem');
    const raw = JSON.stringify(old);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [OLD_SAVE_KEY, raw]);
    await page.reload();
    assert.match(await page.locator('#title-note').textContent(), /引き継いで/);
    await page.locator('#btn-continue').tap();
    await talk(page);
    const now = await saveGame(page);
    assert.equal(P.heroOf(now).lv, old.lv); assert.equal(now.map, 'tower'); assert.equal(now.party.length, 2);
    const oldRaw = () => page.evaluate((k) => localStorage.getItem(k), OLD_SAVE_KEY);
    assert.equal(await oldRaw(), raw, '前の版の控えは変えない');
    // 新しいセーブが壊れたら、控えから再開できる
    await page.evaluate((k) => localStorage.setItem(k, '{壊'), SAVE_KEY);
    await page.reload();
    await page.locator('#btn-continue', { hasText: '控え' }).tap();
    await talk(page);
    assert.equal((await savedState(page)).map, 'tower');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('#btn-title-import').tap();
    await page.locator('textarea').fill(code);
    await tapText(page, '内容を確認する');
    assert.match(await page.locator('.shade:last-child .body').textContent(), /仲間 1人/);
    await tapText(page, /^読み込む$/);
    await talk(page);
    assert.equal(P.heroOf(await saveGame(page)).exp, old.exp);
    await page.context().close();
  });

  check('セーブ → 再読み込み → つづきから。はじめからは上書き確認', async () => {
    const page = await open();
    const s = makeState({ gold: 123, ...at, exp: 100 });
    await inject(page, s);
    await walk(page, ['right', 'right']);
    const now = await saveGame(page);
    assert.equal(now.x, 7);
    await page.reload();
    await page.locator('#btn-continue').tap();
    await page.locator('#screen-field').waitFor();
    const again = await saveGame(page);
    assert.deepEqual({ ...again, time: 0 }, { ...now, time: 0 });
    await page.reload();
    const raw = await saved(page);
    await page.locator('#btn-new').tap();
    await tapText(page, 'やめる');
    assert.ok(await visible(page, '#screen-title'));
    assert.equal(await saved(page), raw);
    await page.evaluate((k) => localStorage.setItem(k, '{壊'), SAVE_KEY);
    await page.reload();
    assert.ok(await page.locator('#btn-continue').isDisabled());
    assert.match(await page.locator('#title-note').textContent(), /読み取れません/);
    await page.context().close();
  });

  check('書き出し → 消去 → タイトルから読み込み。失敗時は既存セーブを守る', async () => {
    // クリップボードが使えない環境を再現する
    const page = await open(undefined, () => {
      Object.defineProperty(navigator, 'clipboard', { value: window.__clip ?? { writeText: () => Promise.reject(new Error('no')) } });
    });
    const s = makeState({ gold: 321, ...at, exp: 100 });
    await inject(page, s);
    await menu(page, 'セーブの書き出し');
    await tapText(page, 'コピー');
    const area = page.locator('textarea');
    const code = await area.inputValue();
    assert.match(await page.locator('.shade:last-child .note').textContent(), /長押し/);
    assert.equal(await area.evaluate((a) => a.selectionEnd - a.selectionStart), code.length);
    assert.equal(importCode(code).state.gold, 321);
    await shot(page, 'export');

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('#btn-title-import').tap();
    await page.locator('textarea').fill(code);
    await tapText(page, '内容を確認する');
    await shot(page, 'import');
    assert.equal(await saved(page), null, '確認前は保存しない');
    await tapText(page, /^読み込む$/);
    await page.locator('#screen-field').waitFor();
    const { state } = importCode(code);
    assert.deepEqual(await savedState(page), state);

    // 別のセーブがある状態で、壊れた文字列・キャンセル・保存失敗を試す
    const other = makeState({ gold: 9, quest: false });
    await inject(page, other);
    const raw = await saved(page);
    await menu(page, 'セーブの読み込み');
    for (const bad of ['', 'abc', code.slice(0, -3), code.replace(/.$/, (c) => (c === '0' ? '1' : '0')), code.replace('TRPG2', 'TRPG9')]) {
      await page.locator('textarea').fill(bad);
      await tapText(page, '内容を確認する');
      assert.match(await page.locator('.shade:last-child .note').textContent(), /そのまま/);
      assert.equal(await saved(page), raw);
    }
    await page.locator('textarea').fill(code);
    await tapText(page, '内容を確認する');
    await tapText(page, 'やめる');
    assert.equal(await saved(page), raw);
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    await tapText(page, '内容を確認する');
    await tapText(page, /^読み込む$/);
    assert.match(await page.locator('.shade:last-child .note').textContent(), /中止/);
    assert.equal(await saved(page), raw);
    await tapText(page, 'もどる'); await tapText(page, '強さ');
    assert.match(await page.locator('.shade:last-child .body').textContent(), /所持金 9/, 'プレイ中の状態も変わらない');
    await page.context().close();
  });

  check('コピーボタンでクリップボードに入る', async () => {
    const page = await open(undefined, () => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied = t; } } });
    });
    await inject(page, makeState());
    await menu(page, 'セーブの書き出し');
    await tapText(page, 'コピー');
    await page.waitForFunction(() => window.__copied);
    assert.ok(importCode(await page.evaluate(() => window.__copied)).state);
    await page.context().close();
  });

  check('カギなしでは灯台に入れない → 森 → 宝箱 → 番人 → カギ', async () => {
    const page = await open();
    let s = strong({ map: 'plain', x: 16, y: 2 });
    await inject(page, s);
    await walk(page, ['up']);
    assert.match(await page.locator('.message').textContent(), /灯のカギ/);
    await talk(page);
    s = await saveGame(page);
    assert.equal(s.map, 'plain');
    await walk(page, route(s, find('plain', 'F')));
    s = await savedState(page);
    assert.equal(s.map, 'forest');
    await shot(page, 'forest');
    await walk(page, route(s, [15, 11]));
    await talk(page);
    s = await saveGame(page);
    assert.equal(s.items.drop, 2);
    await walk(page, route(s, find('forest', 'B')));
    await talk(page);
    await tapText(page, /^戦う$/);
    await rand(page, 0.5);
    await settle(page);
    await shot(page, 'golem');
    await command(page, 'run');
    await settle(page);
    assert.ok(await visible(page, '#screen-battle'), '番人からは逃げられない');
    await attackUntilEnd(page);
    await talk(page);
    await page.locator('#screen-field').waitFor();
    if (await visible(page, '.shade.talk')) await talk(page);
    s = await savedState(page);
    assert.ok(s.flags.golem);
    await page.context().close();
  });

  check('カギを持って森を出る → 灯台 → 泉 → ボス → エンディング', async () => {
    const page = await open();
    // 番人を倒した直後と同じ位置・状態から始める
    let s = strong({ map: 'forest', x: 14, y: 1, flags: { ...quest, golem: true } });
    await inject(page, s);
    await walk(page, route(s, find('forest', 'X')));
    s = await savedState(page);
    await walk(page, route(s, find('plain', 'K')));
    await talk(page);
    s = await savedState(page);
    assert.equal(s.map, 'tower');
    await walk(page, route(s, find('tower', 'Q')));
    await talk(page);
    s = await savedState(page);
    for (const m of s.party) assert.equal(m.hp, P.stats(m).maxHp);
    await shot(page, 'tower');
    await walk(page, route(s, find('tower', 'N')));
    await talk(page);
    await tapText(page, /^戦う$/);
    await rand(page, 0.5);
    await settle(page);
    await shot(page, 'boss');
    await attackUntilEnd(page);
    await talk(page);
    await page.locator('#screen-ending').waitFor();
    await shot(page, 'ending');
    s = await savedState(page);
    assert.ok(s.flags.boss);
    assert.match(await page.locator('#ending-story').textContent(), /第1章 完.*第2章/s);
    await page.locator('#btn-ending').tap();
    await page.locator('#screen-field').waitFor();
    assert.equal(await page.locator('#place-name').textContent(), 'ホタリの町');
    assert.equal(await page.locator('#objective').textContent(), 'ホタリの町長に 話を聞こう');
    // タイトルへ戻っても、同じところから続けられる
    await page.reload();
    await page.locator('#btn-continue').tap();
    assert.equal(await page.locator('#objective').textContent(), 'ホタリの町長に 話を聞こう');
    await page.context().close();
  });

  check('十字ボタンの長押しで歩き続け、離すと止まる', async () => {
    const page = await open();
    await inject(page, makeState({ map: 'plain', x: 2, y: 13 }));
    const box = await page.locator('#pad [data-dir=right]').boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await page.waitForTimeout(900);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(300);
    const a = await saveGame(page);
    assert.ok(a.x >= 5, `x=${a.x}`);
    await page.waitForTimeout(300);
    assert.equal((await saveGame(page)).x, a.x);
    await page.context().close();
  });

  check('小型機と大型機で、はみ出しや重なりがない', async () => {
    for (const viewport of [{ width: 320, height: 568 }, { width: 375, height: 667 }, { width: 375, height: 548 }, { width: 430, height: 932 }]) {
      const page = await open(viewport);
      const size = `${viewport.width}x${viewport.height}`;
      const layout = async (where) => {
        const bad = await page.evaluate(() => {
          const out = [];
          const items = [...document.querySelectorAll('.screen:not([hidden]) button')].map((b) => [b, b.getBoundingClientRect()]).filter(([, r]) => r.width);
          for (const [b, r] of items) {
            if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) out.push(`はみ出し ${b.textContent}`);
            if (r.height < 44 || r.width < 44) out.push(`小さい ${b.textContent}`);
            for (const [c, q] of items) if (b !== c && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.push(`重なり ${b.textContent}`);
          }
          if (document.documentElement.scrollWidth > innerWidth) out.push('横スクロール');
          return out;
        });
        assert.deepEqual(bad, [], `${size} ${where}`);
        await shot(page, `${size}-${where}`);
      };
      await layout('title');
      await page.locator('#btn-new').tap();
      await page.locator('#btn-start').scrollIntoViewIfNeeded();
      await shot(page, `${size}-create`);
      const s = makeState({ ...at, exp: 1100 });
      await inject(page, s);
      await layout('field');
      await menu(page);
      const last = await page.locator('.panel > button').boundingBox();
      assert.ok(last.y + last.height <= viewport.height, 'メニューが画面内');
      await shot(page, `${size}-menu`);
      await tapText(page, 'とじる');
      await meet(page);
      await layout('battle');
      // 最大の4人対4体でも収まり、敵も味方も押せる
      await page.evaluate(async (state) => { (await import('./js/battle.js')).runBattle(state, ['pick', 'lamp', 'haze', 'slag']); }, partyOfFour({ ...s, map: 'mine' }));
      await settle(page);
      assert.equal(await page.locator('.member').count(), 4);
      await layout('battle4');
      await command(page, 'attack');
      await layout('target4');
      await page.locator('#btn-cancel').tap();
      await page.evaluate(async (state) => { (await import('./js/battle.js')).runBattle(state, ['furnace']); }, s);
      await settle(page);
      await layout('boss');
      const full = Object.assign(partyOfFour(makeState({ exp: 6000 })), { map: 'miotsu', x: 7, y: 5 });
      await inject(page, full);
      await layout('field4');
      await menu(page);
      const end = await page.locator('.panel > button').boundingBox();
      assert.ok(end.y + end.height <= viewport.height, '4人のメニューが画面内');
      await shot(page, `${size}-menu4`);
      await page.context().close();
    }
  });

  check('音: 最初のタップで始まり、止まったら次のタップで再開し、画面ごとに曲が変わる', async () => {
    // 作られた AudioContext を記録する
    const page = await open(undefined, () => {
      const Real = window.AudioContext;
      window.__ctx = [];
      window.AudioContext = class extends Real { constructor() { super(); window.__ctx.push(this); } };
    });
    const state = () => page.evaluate(async () => (await import('./js/audio.js')).audioState());
    const until = (v) => page.waitForFunction(async (x) => (await import('./js/audio.js')).audioState().playing === x, v);
    assert.deepEqual(await state(), { state: 'none', wanted: 'title', playing: null, lastSe: null }, 'タップ前は何も作らない');
    assert.equal(await page.evaluate(() => window.__ctx.length), 0);
    await page.locator('.logo').tap();
    await until('title');
    await page.waitForFunction(() => window.__ctx[0].state === 'running' && window.__ctx[0].currentTime > 0.1);
    // 別アプリへ移って止められた状態を作り、次のタップで戻ることを確かめる
    await page.evaluate(() => window.__ctx[0].suspend());
    assert.equal((await state()).state, 'suspended');
    await page.locator('.logo').tap();
    await page.waitForFunction(() => window.__ctx.at(-1).state === 'running');
    const t = await page.evaluate(() => window.__ctx.at(-1).currentTime);
    await page.waitForFunction((x) => window.__ctx.at(-1).currentTime > x + 0.2, t);
    assert.equal(await page.evaluate(() => window.__ctx.length), 1, '作り直しは起きない');
    await page.locator('#btn-new').tap();
    assert.equal((await state()).lastSe, 'ok');
    await page.locator('#btn-create-back').tap();
    assert.equal((await state()).lastSe, 'cancel');
    for (const [patch, song] of [[{}, 'town'], [at, 'field'], [{ map: 'forest', x: 3, y: 11 }, 'dungeon'], [{ map: 'tower', x: 6, y: 9, flags: { ...quest, golem: true } }, 'dungeon'],
      ...Object.entries(PLACES).map(([map, [x, y]]) => [{ map, x, y }, MAPS[map].song])]) {
      const s = makeState();
      if (PLACES[patch.map]) advance(s, 'cart');
      await inject(page, Object.assign(s, patch));
      await until(song);
    }
    for (const [foes, song] of [[['puru'], 'battle'], [['golem'], 'boss'], [['nox'], 'lastboss'], [['crab'], 'boss'], [['uta'], 'keeper'], [['furnace'], 'keeper']]) {
      await page.evaluate(async ([s, f]) => { (await import('./js/battle.js')).runBattle(s, f); }, [makeState(), foes]);
      await until(song);
    }
    await page.context().close();
  });

  check('音: 音楽と効果音を別々に消せて、再読み込みしても残り、セーブは変わらない', async () => {
    const page = await open();
    const s = makeState();
    await inject(page, s);
    const raw = await saved(page);
    const state = () => page.evaluate(async () => (await import('./js/audio.js')).audioState());
    const config = () => page.evaluate(() => JSON.parse(localStorage.getItem('training-rpg:settings')));
    assert.equal((await state()).playing, 'town');
    await menu(page, '音の設定');
    await tapText(page, '音楽');
    await shot(page, 'sound');
    assert.deepEqual(await config(), { music: false, se: true, fast: false });
    assert.equal((await state()).playing, null);
    await tapText(page, 'もどる');
    assert.equal((await state()).lastSe, 'cancel', '効果音は鳴る');
    await page.reload();
    await page.locator('#btn-continue').tap();
    assert.equal((await state()).playing, null);
    assert.equal((await state()).lastSe, 'ok');
    // 効果音だけを消す
    await menu(page, '音の設定');
    await tapText(page, '音楽'); await tapText(page, '効果音');
    assert.deepEqual(await config(), { music: true, se: false, fast: false });
    assert.equal((await state()).playing, 'town');
    const last = (await state()).lastSe;
    await tapText(page, 'もどる');
    assert.equal((await state()).lastSe, last, '消した後は鳴らない');
    assert.equal(await saved(page), raw);
    assert.ok(!raw.includes('music'));
    await page.context().close();
  });

  for (const [kind, ids] of [...[0, 1, 2, 3].map((k) => ['song', Object.keys(SONGS).filter((_, i) => i % 4 === k)]), ['se', Object.keys(SE)]]) {
    check(`音: 波形が無音でも音割れでもない（${kind} ${ids[0]}ほか${ids.length}種）`, async () => {
      const page = await open();
      page.setDefaultTimeout(60000);
      const r = await page.evaluate(async ([k, list]) => {
        const { render } = await import('./js/audio.js');
        return Promise.all(list.map(async (id) => [id, await render(k, id)]));
      }, [kind, ids]);
      // 曲と派手な効果音が重なっても割れないこと
      if (kind === 'song') r.push(['重なり', await page.evaluate(async (id) => (await import('./js/audio.js')).render('song', id, ['crit', 'down', 'levelup', 'bolt', 'hit']), ['battle', 'lastboss', 'keeper', 'valley'].find((x) => ids.includes(x)) ?? 'boss')]);
      if (process.env.LEVELS) console.log(r.map(([id, v]) => `${id} 最大${v.peak.toFixed(2)} 平均${v.rms.toFixed(3)}`).join('\n'));
      for (const [id, { peak, rms }] of r) {
        assert.ok(peak > 0.05 && rms > 0.0015, `${id} が小さすぎる ${peak} ${rms}`);
        assert.ok(peak < 0.98, `${id} が割れる ${peak}`);
      }
      await page.context().close();
    });
  }

  check('見た目: 味方の姿が、待機・攻撃・被ダメージ・戦闘不能で変わる', async () => {
    const page = await open();
    const s = partyOfFour(makeState({ map: 'tower', x: 6, y: 9, exp: 300 }));
    s.party[3].hp = 0; s.party[2].hp = 1;
    await inject(page, makeState());
    await page.evaluate(async (state) => {
      window.__poses = new Set();
      new MutationObserver((list) => { for (const m of list) if (m.target.dataset.pose) window.__poses.add(m.target.dataset.pose); })
        .observe(document.querySelector('#allies'), { attributes: true, attributeFilter: ['data-pose'], subtree: true });
      (await import('./js/battle.js')).runBattle(state, ['armor', 'wisp']);
    }, s);
    await rand(page, 0.5);
    assert.equal(await page.locator('.member').nth(3).getAttribute('data-pose'), 'down');
    for (let i = 0; i < 5; i++) { await settle(page); await command(page, 'attack'); await pickFirst(page); await page.waitForTimeout(700); if (i === 0) await shot(page, 'poses'); }
    assert.deepEqual(await page.evaluate(() => [...window.__poses].sort()), ['attack', 'down', 'hurt', 'idle']);
    const pixels = await page.evaluate(async () => {
      const { battleSprite } = await import('./js/sprites.js');
      return ['idle', 'attack', 'hurt', 'down'].map((p) => battleSprite({ id: 'hero', job: 'mage' }, p).toDataURL());
    });
    assert.equal(new Set(pixels).size, 4);
    await page.context().close();
  });

  check('見た目: ダンジョンは主人公の周囲だけ明るく、出口と宝箱の位置はわずかに見える', async () => {
    const page = await open();
    const light = (map, x, y) => page.evaluate(([w, h, px, py]) => {
      const c = document.querySelector('#map');
      const view = { x: Math.max(0, Math.min(w - 11, px - 5)) };
      const ctx = c.getContext('2d');
      const mean = (cx, cy) => { const d = ctx.getImageData(Math.max(0, cx - 60), Math.max(0, cy - 60), 120, 120).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] + d[i + 1] + d[i + 2]; return n / (d.length / 4) / 3; };
      const rows = c.height / 48;
      const low = h === 13 ? 0.5 : 1.5;
      const vy = h <= rows ? (h - rows) / 2 : Math.max(-low, Math.min(h - rows, py - (rows - 1) / 2));
      return { near: mean((px - view.x + 0.5) * 48, (py - vy + 0.5) * 48), far: mean(c.width - 70, 70) };
    }, [MAPS[map].rows[0].length, MAPS[map].rows.length, x, y]);
    await inject(page, makeState({ map: 'forest', x: 5, y: 11 }));
    await page.waitForTimeout(100);
    const dark = await light('forest', 5, 11);
    assert.ok(dark.near > dark.far * 2, JSON.stringify(dark));
    assert.ok(dark.far > 3, `真っ暗ではない ${JSON.stringify(dark)}`);
    await shot(page, 'dungeon');
    await inject(page, makeState({ map: 'tower', x: 6, y: 9, flags: { ...quest, golem: true } }));
    await page.waitForTimeout(100);
    await shot(page, 'tower-walls');
    // 毎フレームの描画が重すぎないこと
    const ms = await page.evaluate(async () => {
      const t = performance.now();
      for (let i = 0; i < 30; i++) await new Promise(requestAnimationFrame);
      return (performance.now() - t) / 30;
    });
    assert.ok(ms < 60, `1コマ ${ms.toFixed(1)}ms`);
    await page.context().close();
  });

  // ---- 後ろを歩く仲間 ----
  // 4人の確認では、進み具合は第1章のまま4人をそろえ、直接フィールドに出す
  async function party(size, patch) {
    const page = await open(undefined, () => {
      // マップに描かれた人の位置を記録する（人の絵だけが16×22）
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      window.__drawn = [];
      CanvasRenderingContext2D.prototype.drawImage = function (art, ...a) {
        if (this.canvas.id === 'map' && art.width === 16 && art.height === 22) window.__drawn.push([a[0], a[1]]);
        return draw.call(this, art, ...a);
      };
    });
    const s = makeState(patch);
    if (size === 4) { partyOfFour(s); s.flags = { ...makeState().flags, ...patch.flags }; }
    if (size === 2) await inject(page, s); else await enter(page, s);
    return page;
  }
  const enter = (page, s) => page.evaluate(async (state) => { (await import('./js/field.js')).enterField(state, {}); }, s);
  const now = (page) => page.evaluate(async () => {
    const { currentState, currentFollowers } = await import('./js/field.js');
    const frame = () => new Promise(requestAnimationFrame);
    await frame(); window.__drawn = []; await frame();
    const { x, y, map, flags, chests, party: p } = currentState();
    return { x, y, map, flags, chests, size: p.length, list: currentFollowers(), drawn: window.__drawn.slice(0, p.length) };
  });
  // 全員が別々の通れるマスにいて、その数だけ描かれている
  async function together(page, where, straight = false) {
    const v = await now(page);
    const all = [v, ...v.list];
    assert.equal(all.length, v.size, `${where} 人数`);
    assert.equal(new Set(all.map((p) => `${p.x},${p.y}`)).size, v.size, `${where} 重なり`);
    for (const f of v.list) { const ch = tileAt(v.flags, v.map, f.x, f.y); assert.ok(isWalkable(ch) && !isExit(v.map, ch), `${where} 立てない場所 ${f.x},${f.y}`); }
    assert.equal(new Set(v.drawn.map(String)).size, v.size, `${where} 描かれた位置`);
    // 画面上の位置の差が、マスの差と一致する（変な場所に描かれていない）
    const [hx, hy] = v.drawn.find(([x, y]) => all.slice(1).every((f) => v.drawn.some(([a, b]) => a - x === (f.x - v.x) * 48 && b - y === (f.y - v.y) * 48))) ?? [];
    assert.ok(hx !== undefined && hy !== undefined, `${where} 表示の位置がずれている`);
    if (straight) all.forEach((p, i) => assert.ok(!i || Math.abs(p.x - all[i - 1].x) + Math.abs(p.y - all[i - 1].y) === 1, `${where} 一列`));
    return v;
  }
  for (const size of [2, 4]) {
    check(`仲間${size}人の列: 移動・曲がり角・引き返し・マップ移動・押し戻し`, async () => {
      const page = await party(size, { x: 7, y: 5 });
      await together(page, '開始', true);
      // 町の人のすぐ横を通っても、歩数どおりに進む
      const path = ['left', 'left', 'down', 'down', 'right', 'down', 'right', 'down', 'down'];
      const trail = [];
      for (const [i, d] of path.entries()) {
        const { x, y } = await now(page);
        trail.unshift(`${x},${y}`);
        await walk(page, [d]);
        const v = await together(page, `町 ${i + 1}歩目`);
        assert.deepEqual([v.x - x, v.y - y], DIRS[d], '主人公は必ず進む');
        if (i >= size) assert.deepEqual(v.list.map((f) => `${f.x},${f.y}`), trail.slice(0, size - 1), '通った道をなぞる');
        if (i === 4) await shot(page, `follow${size}-town-corner`);
      }
      await shot(page, `follow${size}-town`);
      for (const d of ['up', 'up', 'down', 'down', 'up']) {
        const { x, y } = await now(page);
        await walk(page, [d]);
        const v = await together(page, `引き返し ${d}`);
        assert.deepEqual([v.x - x, v.y - y], DIRS[d], '仲間がいても止まらない');
      }
      // 町 → 草原 → 閉じた灯台で押し戻される → 森
      await walk(page, route(await now(page), find('town', 'E')));
      assert.equal((await together(page, '草原へ', true)).map, 'plain');
      await rand(page, 0.99);
      await walk(page, route(await now(page), find('plain', 'K')));
      await talk(page);
      assert.equal((await together(page, '押し戻し', true)).map, 'plain');
      await walk(page, route(await now(page), find('plain', 'F')));
      assert.equal((await together(page, '森へ', true)).map, 'forest');
      await walk(page, [...Array(8).fill('right'), 'up', 'up']);
      await together(page, '森の通路', true);
      await shot(page, `follow${size}-forest`);
      await page.context().close();
    });

    check(`仲間${size}人の列: 再開・戦闘後・全滅後・戦闘不能`, async () => {
      const tower = { map: 'tower', x: 6, y: 9, exp: 300, flags: { ...quest, golem: true } };
      const page = await party(size, tower);
      await walk(page, ['left', 'left', 'left', 'left', 'left', 'up', 'up']);
      const before = await together(page, '灯台の通路', true);
      // 再開: 2人は保存して読み直し、4人は同じ状態から入り直す
      if (size === 2) {
        const s = await saveGame(page);
        assert.deepEqual(Object.keys(s).sort(), Object.keys(makeState()).sort(), 'セーブの項目は増えない');
        await page.reload();
        await page.locator('#btn-continue').tap();
      } else await enter(page, await page.evaluate(async () => structuredClone((await import('./js/field.js')).currentState())));
      const again = await together(page, '再開', true);
      assert.deepEqual([again.x, again.y], [before.x, before.y]);
      // 逃げても勝っても、並びはそのまま
      await meet(page, 0, 'up');
      const fought = await now(page).catch(() => null);
      await command(page, 'run'); await settle(page);
      await page.locator('#screen-field').waitFor();
      assert.deepEqual((await together(page, '逃走後')).list.map((f) => [f.x, f.y]), fought.list.map((f) => [f.x, f.y]));
      await meet(page, 0, 'up');
      await command(page, 'auto');
      await page.locator('.shade.talk').waitFor({ timeout: 30000 });
      await talk(page);
      await page.locator('#screen-field').waitFor();
      await together(page, '勝利後');
      // 仲間が戦闘不能でも、ついてくる
      await page.evaluate(async () => { const s = (await import('./js/field.js')).currentState(); s.party.forEach((m, i) => { m.hp = i ? 0 : 1; }); });
      await rand(page, 0.99);
      await walk(page, ['up', 'down']);
      await together(page, '戦闘不能');
      await meet(page, 0, 'up');
      // おまかせは前の戦闘から続いている
      await page.locator('.shade.talk').waitFor({ timeout: 30000 });
      await talk(page);
      await page.locator('#screen-field').waitFor();
      assert.equal((await together(page, '全滅後', true)).map, 'town');
      await page.context().close();
    });
  }
  check('仲間の列: 1人では出ず、ブラムの加入でついてくる', async () => {
    const page = await open();
    const s = makeState({ quest: false, x: 7, y: 10 });
    await inject(page, s);
    const list = () => page.evaluate(async () => (await import('./js/field.js')).currentFollowers());
    assert.deepEqual(await list(), []);
    // 依頼の前に町を出ようとして押し戻される
    await walk(page, route(s, find('town', 'E')));
    await talk(page);
    await walk(page, route(await saveGame(page), find('town', 'M')));
    await talk(page);
    const [bram] = await list();
    const v = await saveGame(page);
    assert.equal(Math.abs(bram.x - v.x) + Math.abs(bram.y - v.y), 1, 'すぐ隣に加わる');
    await shot(page, 'follow-join');
    await page.context().close();
  });

  check('段階1のセーブから、そのまま続きを遊べる', async () => {
    const page = await open();
    for (const { save: old, code } of stage1Saves.filter((o) => o.job === 'priest')) {
      await inject(page, old);
      assert.ok(!await visible(page, '.shade.talk'), '引き継ぎの案内は出ない');
      const now = await saveGame(page);
      assert.deepEqual({ ...now, time: 0 }, { ...validate(old), time: 0 });
      assert.deepEqual(importCode(code).state, validate(old));
    }
    await page.context().close();
  });

  check('manifestとアイコンが読み込める', async () => {
    const page = await open();
    const r = await page.evaluate(async () => {
      const link = document.querySelector('link[rel=manifest]').href;
      const m = await (await fetch(link)).json();
      const icons = [...m.icons.map((i) => ({ src: new URL(i.src, link).href, sizes: i.sizes })),
        { src: document.querySelector('link[rel=apple-touch-icon]').href, sizes: '180x180' }];
      for (const i of icons) { const img = new Image(); img.src = i.src; await img.decode(); i.real = `${img.naturalWidth}x${img.naturalHeight}`; }
      return { start: new URL(m.start_url, link).href, scope: new URL(m.scope, link).href, display: m.display, theme: m.theme_color, meta: document.querySelector('meta[name=theme-color]').content, icons };
    });
    assert.equal(r.start, URL_BASE);
    assert.equal(r.scope, URL_BASE);
    assert.equal(r.display, 'standalone');
    assert.equal(r.theme, r.meta);
    for (const i of r.icons) assert.equal(i.real, i.sizes);
    await page.context().close();
  });

  // ---- 第2・3章 ----
  // ボスのいるマスまで歩いて戦い、勝った後の会話を読み終えるまで
  async function beat(page, ch, name) {
    const s = await savedState(page);
    await walk(page, route(s, find(s.map, ch)));
    await talk(page);
    await tapText(page, /^戦う$/);
    await rand(page, 0.5);
    await settle(page);
    await shot(page, name);
    await attackUntilEnd(page);
    assert.doesNotMatch(await page.locator('.message').textContent(), /目の前が 霧に/, '勝てた');
    await talk(page);
    for (let i = 0; i < 20 && !await visible(page, '#screen-field') && !await visible(page, '#screen-ending'); i++) { if (await visible(page, '.shade.talk')) await talk(page); await page.waitForTimeout(100); }
    while (await visible(page, '.shade.talk')) { await talk(page); await page.waitForTimeout(250); }
  }
  // 続けて流れる会話を、途切れるまで読む
  async function talkAll(page) { do { await talk(page); await page.waitForTimeout(300); } while (await visible(page, '.shade.talk')); }
  const goTo = async (page, ch) => { const s = await savedState(page); await walk(page, route(s, find(s.map, ch))); };
  const place = (page) => page.locator('#place-name').textContent();

  check('第2章の始まり: 第1章クリア済みのセーブ → 町長 → 南の道 → 浜 → ミオツ → ユズリ加入', async () => {
    const page = await open();
    const old = stage1Saves.find((o) => o.stage === 'clear') ?? stage1Saves.find((o) => o.save.flags.boss);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, JSON.stringify(old.save)]);
    await page.reload();
    await page.locator('#btn-continue').tap();
    assert.equal(await page.locator('#objective').textContent(), 'ホタリの町長に 話を聞こう');
    let s = await saveGame(page);
    assert.equal(P.heroOf(s).exp, P.heroOf(old.save).exp);
    if (s.map !== 'town') { await inject(page, Object.assign(s, { map: 'town', x: 7, y: 5 })); }
    await goTo(page, 'M');
    await talkAll(page);
    s = await savedState(page);
    assert.ok(s.flags.road && s.items.salve >= 3);
    await goTo(page, 'E');
    await goTo(page, 'G');
    s = await savedState(page);
    assert.equal(s.map, 'coast');
    await shot(page, 'coast');
    // ユズリに会うまでは、大ガニに挑めない
    await inject(page, Object.assign(structuredClone(s), { x: 14, y: 12 }));
    await walk(page, ['right']);
    assert.match(await page.locator('.message').textContent(), /桟橋を ふさいでいる/);
    await talk(page);
    await inject(page, s);
    await goTo(page, 'T');
    assert.equal(await place(page), '港町ミオツ');
    await shot(page, 'miotsu');
    await goTo(page, '9');
    await talkAll(page);
    s = await savedState(page);
    assert.deepEqual(s.party.map((m) => m.id), ['hero', 'bram', 'yuzuri']);
    assert.equal(await page.locator('#field-status .row').count(), 3);
    await walk(page, ['up', 'up']);
    await shot(page, 'yuzuri-joined');
    assert.equal(await page.evaluate(async () => (await import('./js/field.js')).currentFollowers().length), 2);
    // 店の品ぞろえは町ごとに違う
    await saveGame(page);
    await goTo(page, 'W');
    assert.match(await page.locator('.shade:last-child').textContent(), /いかりや/);
    await tapText(page, '武器');
    const list = await page.locator('.shade:last-child .options').textContent();
    assert.match(list, /白貝の杖.*ユズリ：攻撃/s);
    assert.doesNotMatch(list, /樫の杖/);
    await shot(page, 'shop2');
    await page.context().close();
  });

  check('第2章の終わり: 大ガニ → 礼拝堂 → 泉 → ウタカタ → 章の区切り → 狩り手に転職', async () => {
    const page = await open();
    await inject(page, veteran('yuzuri', 'coast', [14, 12]));
    await saveGame(page);
    await beat(page, 'B', 'crab');
    let s = await savedState(page);
    assert.ok(s.flags.crab);
    await goTo(page, 'H');
    s = await savedState(page);
    assert.equal(s.map, 'chapel');
    await shot(page, 'chapel');
    await goTo(page, 'Q');
    await talk(page);
    await shot(page, 'chapel-altar');
    await beat(page, 'N', 'uta');
    await page.locator('#screen-ending').waitFor();
    await shot(page, 'ending2');
    assert.match(await page.locator('#ending-story').textContent(), /第2章 完/);
    await page.locator('#btn-ending').tap();
    await page.locator('#screen-field').waitFor();
    assert.equal(await place(page), '港町ミオツ');
    s = await saveGame(page);
    assert.ok(s.flags.uta && P.heroOf(s).jobs.ranger);
    await shot(page, 'miotsu-clear');
    await menu(page, '職業');
    await shot(page, 'jobs4');
    await tapText(page, '狩り手'); await tapText(page, /^職業を変える$/); await tapText(page, /^整える$/);
    await tapText(page, '付け替え特技'); await tapText(page, '強打');
    await tapText(page, 'もどる');
    await tapText(page, /^セーブ$/); await tapText(page, 'とじる');
    s = await savedState(page);
    assert.equal(P.heroOf(s).job, 'ranger'); assert.equal(P.heroOf(s).equip.weapon, 'l2');
    assert.equal(P.heroOf(s).jobs.ranger.sub, 'smash');
    // 潮が引いた砂浜の先で、宝箱を開ける
    await walk(page, route(s, find('miotsu', 'C')));
    assert.match(await page.locator('.message').textContent(), /火種の指輪/);
    await talk(page);
    const own = s.gear.c5 ?? 0;
    s = await saveGame(page);
    assert.equal(s.gear.c5, own + 1);
    // 南の道が開いている
    await inject(page, Object.assign(s, { map: 'coast', x: 6, y: 16 }));
    await walk(page, ['down']);
    if (await place(page) !== '煤けの谷') await walk(page, ['right', 'down']);
    assert.equal(await place(page), '煤けの谷');
    await page.context().close();
  });

  check('第3章の始まり: シノ加入 → カマドリ → 宿', async () => {
    const page = await open();
    await inject(page, veteran('uta', 'valley', [7, 16]));
    await saveGame(page);
    await goTo(page, '1');
    await shot(page, 'shino');
    await talkAll(page);
    let s = await savedState(page);
    assert.deepEqual(s.party.map((m) => m.id), ['hero', 'bram', 'yuzuri', 'shino']);
    await walk(page, ['up', 'up', 'up', 'up']);
    await shot(page, 'valley');
    await saveGame(page);
    await goTo(page, 'T');
    assert.equal(await place(page), '鉱山の町カマドリ');
    await walk(page, ['up', 'up', 'up', 'up']);
    await shot(page, 'kamadori');
    await saveGame(page);
    await goTo(page, 'I');
    await tapText(page, '泊まる'); await talk(page);
    s = await saveGame(page);
    assert.equal(s.inn, 'kamadori');
    await page.context().close();
  });

  check('第3章の終わり: 鉱車 → 廃坑 → 泉 → オキビ → 章の区切り → 遊び続ける', async () => {
    const page = await open();
    let s = veteran('shino', 'valley', [19, 4]);
    s.inn = 'kamadori';
    await inject(page, s);
    await beat(page, 'B', 'cart');
    await shot(page, 'mine-gate');
    await goTo(page, 'D');
    s = await savedState(page);
    assert.equal(s.map, 'mine');
    await walk(page, ['up', 'up', 'up', 'up', 'up']);
    await shot(page, 'mine');
    await saveGame(page);
    await goTo(page, 'Q');
    await talk(page);
    await beat(page, 'N', 'furnace');
    await page.locator('#screen-ending').waitFor();
    await shot(page, 'ending3');
    assert.match(await page.locator('#ending-story').textContent(), /第3章 完.*次の更新/s);
    await page.locator('#btn-ending').tap();
    await page.locator('#screen-field').waitFor();
    assert.equal(await place(page), '鉱山の町カマドリ');
    assert.equal(await page.locator('#objective').textContent(), '第3章 完　つづきは次の更新で');
    s = await saveGame(page);
    assert.ok(s.flags.furnace);
    await walk(page, ['up']);
    // 来た道を戻って、最初の町長とも話せる
    await inject(page, Object.assign(s, { map: 'town', x: 7, y: 5 }));
    await goTo(page, 'M');
    assert.match(await page.locator('.message').textContent(), /港も 谷も/);
    await page.context().close();
  });

  check('4人の戦闘: 全体の術・弱体・全体回復・物理無効・おまかせの停止・全滅でカマドリへ', async () => {
    const page = await open();
    const s = veteran('cart', 'mine', [9, 14], 6000);
    s.inn = 'kamadori';
    await inject(page, s);
    await rand(page, 0.5);
    const start = (foes, patch = {}) => page.evaluate(async ([f, change]) => {
      const { currentState } = await import('./js/field.js');
      const state = structuredClone(currentState());
      state.party.forEach((m) => Object.assign(m, change));
      window.__s = state;
      window.__result = null;
      (await import('./js/battle.js')).runBattle(state, f).then((r) => { window.__result = r; });
    }, [foes, patch]);
    await start(['slag', 'lamp', 'pick', 'haze']);
    await settle(page);
    await shot(page, 'battle4');
    // それぞれの番に、その人の特技を使う
    const used = new Set();
    for (let i = 0; i < 8 && used.size < 3; i++) {
      await command(page, 'skill');
      const options = await page.locator('.shade:last-child .options').textContent();
      const want = options.includes('力ぬきの霧') ? (used.has('力ぬきの霧') ? '霜走り' : '力ぬきの霧') : options.includes('満ち潮') ? '波よけ' : 'みがまえる';
      if (want === '力ぬきの霧') await shot(page, 'shino-skills');
      await tapText(page, want);
      if (want !== 'みがまえる') used.add(want);
      await page.waitForTimeout(250);
      if (want === '霜走り') await shot(page, 'rime');
      await settle(page);
    }
    assert.ok(used.has('力ぬきの霧') && used.has('霜走り') && used.has('波よけ'), [...used].join());
    // 物理無効だけが残ると、効かないと分かった時点でおまかせが止まる
    await inject(page, s);
    await start(['haze', 'haze']);
    await settle(page);
    await command(page, 'auto');
    await page.waitForFunction(() => /別の手/.test(document.querySelector('#battle-log').textContent), null, { timeout: 30000 });
    assert.ok(await page.locator('#commands [data-cmd=attack]').isEnabled());
    await shot(page, 'immune');
    await command(page, 'item'); await tapText(page, '灯り粉'); await pickFirst(page);
    await page.locator('.pop small', { hasText: '弱点！' }).first().waitFor();
    // 全滅すると、最後に泊まったカマドリへ戻る
    const low = structuredClone(s);
    low.party.forEach((m) => { m.hp = 1; });
    low.gold = 100;
    await inject(page, low);
    await meet(page, 0, 'up');
    for (let i = 0; i < 60 && !await visible(page, '.shade.talk'); i++) { await command(page, 'skill'); await tapText(page, 'みがまえる'); await settle(page); }
    await talk(page);
    await page.locator('#screen-field').waitFor();
    const now4 = await savedState(page);
    assert.deepEqual([now4.map, now4.gold], ['kamadori', 50]);
    assert.ok(now4.party.every((m) => m.hp === P.stats(m).maxHp));
    await page.context().close();
  });

  check('4人のメニュー: 強さ・特技・装備・道具・図鑑', async () => {
    const page = await open();
    const s = veteran('shino', 'kamadori', [7, 5], 6000);
    s.party[1].hp = 5; s.party[2].hp = 9;
    s.dex = Object.fromEntries(Object.keys(ENEMIES).map((id) => [id, { kills: 1, known: ['phys', 'magic', 'light', 'dull'] }]));
    await inject(page, s);
    await menu(page); await shot(page, 'menu4');
    await tapText(page, '強さ'); await shot(page, 'status4');
    assert.match(await page.locator('.shade:last-child').textContent(), /ブラム.*ユズリ.*シノ/s);
    await tapText(page, 'もどる');
    await tapText(page, /^特技$/); await tapText(page, 'ユズリ');
    await shot(page, 'yuzuri-skills');
    await tapText(page, '満ち潮');
    await page.waitForTimeout(200);
    const hp = await page.evaluate(async () => (await import('./js/field.js')).currentState().party.map((m) => m.hp));
    assert.ok(hp[1] > 5 && hp[2] > 9, `全員が回復 ${hp}`);
    await page.reload(); await page.locator('#btn-continue').tap();
    await menu(page, /^装備$/); await tapText(page, 'シノ'); await tapText(page, '武器');
    const gear = await page.locator('.shade:last-child .options').textContent();
    assert.match(gear, /^霧読みの札/, '着けられる物が先に並ぶ');
    assert.match(gear, /シノは 装備できない/);
    await shot(page, 'equip4');
    for (let i = 0; i < 3; i++) await tapText(page, 'もどる');
    await tapText(page, '敵の図鑑'); await shot(page, 'dex4');
    await tapText(page, '煤けむり');
    assert.match(await page.locator('.dex').textContent(), /攻め低下/);
    await shot(page, 'dex-haze');
    await page.context().close();
  });

  // 待ち時間が大半なので6つ同時に動かす。長い通し確認を先に始める
  const long = (name) => /カギ|第[23]章|小型機|音: 最初|4人/.test(name);
  checks.sort(([a], [b]) => long(b) - long(a));
  await Promise.all(Array.from({ length: 6 }, worker));
  assert.deepEqual(failed, [], '失敗した確認がある');
  assert.ok(passed > 0, '該当する確認がない');
  assert.deepEqual(errors, [], 'ブラウザのエラーがない');
  console.log(`${passed}件すべて成功。ブラウザのエラー0件`);
} catch (e) {
  console.error(e);
  console.error('ブラウザのエラー:', errors);
  for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: join(process.env.SHOTS ?? '/tmp', 'failed.png') });
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
