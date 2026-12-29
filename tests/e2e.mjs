// iPhone相当のブラウザで、タップだけの通し確認をする: node tests/e2e.mjs
// Playwright が必要。画像は SHOTS=フォルダ を付けたときだけ保存する。
import assert from 'node:assert/strict';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENEMIES, JOBS } from '../js/data.js';
import { MAPS, isExit, isWalkable, tileAt } from '../js/maps.js';
import * as R from '../js/rules.js';
import { SAVE_KEY, importCode, validate } from '../js/save.js';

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
function hero(patch = {}, exp = 0, job = 'sword') {
  const s = R.newState('テスト', job);
  R.gainExp(s, exp);
  Object.assign(s, patch);
  return s;
}
const quest = { quest: true, golem: false, boss: false };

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
  for (let i = 0; i < 200; i++) {
    if (await visible(page, '.shade.talk') || !await visible(page, '#screen-battle')
      || await page.locator('#commands button').first().isEnabled()) return;
    await page.locator('#battle-log').tap({ timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(20);
  }
  throw new Error('戦闘が進まない');
}
async function attackUntilEnd(page, heal = false) {
  while (await visible(page, '#screen-battle') && !await visible(page, '.shade.talk')) {
    await settle(page);
    if (await visible(page, '.shade.talk') || !await visible(page, '#screen-battle')) break;
    // 大技の予告には守り、体力が減ったら回復する
    const hp = Number((await page.locator('#battle-status').textContent()).match(/HP(\d+)\//)[1]);
    if (/大きな攻撃/.test(await page.locator('#battle-log').textContent())) {
      await command(page, 'skill'); await tapText(page, 'みがまえる');
    } else if (heal && hp < 50) {
      await command(page, 'item'); await tapText(page, 'ほたる草');
    } else await command(page, 'attack');
    await page.waitForTimeout(40);
  }
}
async function meet(page, dir = 'right') {
  await rand(page, 0);
  const back = { right: 'left', left: 'right' };
  for (let i = 0; i < 10 && !await visible(page, '#screen-battle'); i++) {
    await page.locator(`#pad [data-dir=${dir}]`).tap({ timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(210);
    dir = back[dir];
  }
  assert.ok(await visible(page, '#screen-battle'), 'エンカウントする');
  await settle(page);
  await rand(page, 0.5);
}

const only = process.argv[2];
let passed = 0;
const checks = [];
// 各確認は別々のブラウザ環境で動くので、いくつかを同時に進める
const check = (name, fn) => { if (!only || name.includes(only)) checks.push([name, fn]); };
async function worker() {
  while (checks.length) {
    const [name, fn] = checks.shift();
    const t = Date.now();
    await fn(); passed++;
    console.log(`ok - ${name}（${((Date.now() - t) / 1000).toFixed(1)}秒）`);
  }
}

try {
  check('3職業で開始し、町長に会うまで外へ出られない', async () => {
    for (const [job, { name }] of Object.entries(JOBS)) {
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
      assert.equal(s.job, job);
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
        await walk(page, route(after, find('town', 'E')));
        assert.equal(await page.locator('#place-name').textContent(), 'そよぎ草原');
        assert.equal((await savedState(page)).map, 'plain');
        await shot(page, 'field');
      }
      await page.context().close();
    }
  });

  check('戦闘: たたかう・特技・アイテム・勝利・レベルアップ', async () => {
    const page = await open();
    const s = hero({ flags: { ...quest }, map: 'plain', x: 5, y: 13 }, 13);
    s.hp = 20;
    await inject(page, s);
    await meet(page);
    await shot(page, 'battle');
    await command(page, 'skill');
    await shot(page, 'skill');
    await tapText(page, 'みがまえる');
    await settle(page);
    await command(page, 'item');
    await tapText(page, 'ほたる草');
    await settle(page);
    await command(page, 'skill');
    await tapText(page, '強打');
    await settle(page);
    await attackUntilEnd(page);
    let text = '';
    while (await visible(page, '.shade.talk')) {
      text += await page.locator('.message').textContent();
      await page.waitForTimeout(140); await page.locator('.shade.talk').tap(); await page.waitForTimeout(30);
    }
    assert.match(text, /経験値 5/);
    assert.match(text, /レベル 2/);
    await page.locator('#screen-field').waitFor();
    const now = await saveGame(page);
    assert.equal(now.lv, 2);
    assert.equal(now.items.herb, s.items.herb - 1);
    assert.equal(now.gold, s.gold + ENEMIES.puru.gold);
    assert.equal(now.battles, 1);
    assert.ok(now.mp < R.stats(now).maxMp);
    await page.context().close();
  });

  check('戦闘: にげる・敗北して町へ', async () => {
    const page = await open();
    await inject(page, hero({ flags: { ...quest }, map: 'plain', x: 5, y: 13, hp: 1, gold: 101 }));
    await meet(page);
    await command(page, 'run');
    await page.locator('#screen-field').waitFor();
    await meet(page);
    await attackUntilEnd(page);
    await talk(page);
    await page.locator('#screen-field').waitFor();
    const now = await savedState(page);
    assert.equal(now.map, 'town');
    assert.equal(now.gold, 50);
    assert.equal(now.hp, R.stats(now).maxHp);
    await page.context().close();
  });

  check('宿屋・装備屋・道具屋', async () => {
    const page = await open();
    const s = hero({ gold: 200, hp: 3, poison: true });
    await inject(page, s);
    await walk(page, route(s, find('town', 'I')));
    await tapText(page, '泊まる');
    await talk(page);
    let now = await saveGame(page);
    assert.equal(now.hp, R.stats(now).maxHp);
    assert.equal(now.poison, false);
    assert.equal(now.gold, 200 - R.innPrice(s));
    await walk(page, route(now, find('town', 'W')));
    await shot(page, 'shop');
    assert.ok(await page.locator('.options button', { hasText: '灯火の長柄' }).isDisabled());
    for (const item of ['青銅の長柄', '革の胴着']) {
      await tapText(page, item); await tapText(page, /^買う$/); await tapText(page, /^装備する$/);
    }
    await tapText(page, 'もどる');
    now = await saveGame(page);
    assert.equal(now.weapon, 'w1');
    assert.equal(now.armor, 'a1');
    assert.equal(R.stats(now).atk, R.stats(s).atk + 4);
    assert.equal(R.stats(now).def, R.stats(s).def + 4);
    await walk(page, route(now, find('town', 'S')));
    await tapText(page, 'ほたる草');
    await tapText(page, 'もどる');
    assert.equal((await saveGame(page)).items.herb, now.items.herb + 1);
    await menu(page, '装備');
    await tapText(page, '小枝の棒');
    await tapText(page, 'もどる');
    await tapText(page, '強さ');
    assert.match(await page.locator('.shade:last-child .body').textContent(), /小枝の棒/);
    await page.context().close();
  });

  check('セーブ → 再読み込み → つづきから。はじめからは上書き確認', async () => {
    const page = await open();
    const s = hero({ gold: 123, flags: { ...quest }, map: 'plain', x: 5, y: 13 }, 100);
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
    const s = hero({ gold: 321, flags: { ...quest }, map: 'plain', x: 5, y: 13 }, 100);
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
    const other = hero({ gold: 9 });
    await inject(page, other);
    const raw = await saved(page);
    await menu(page, 'セーブの読み込み');
    for (const bad of ['', 'abc', code.slice(0, -3), code.replace(/.$/, (c) => (c === '0' ? '1' : '0')), code.replace('TRPG1', 'TRPG9')]) {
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
    await inject(page, hero());
    await menu(page, 'セーブの書き出し');
    await tapText(page, 'コピー');
    await page.waitForFunction(() => window.__copied);
    assert.ok(importCode(await page.evaluate(() => window.__copied)).state);
    await page.context().close();
  });

  check('カギなしでは灯台に入れない → 森 → 宝箱 → 番人 → カギ', async () => {
    const page = await open();
    let s = hero({ flags: { ...quest }, map: 'plain', x: 16, y: 2, gear: ['w0', 'a0', 'w3', 'a3'], weapon: 'w3', armor: 'a3', items: { herb: 20, drop: 0, antidote: 0 } }, 1100);
    R.fullHeal(s);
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
    let s = hero({ flags: { ...quest, golem: true }, map: 'forest', x: 14, y: 1, gear: ['w0', 'a0', 'w3', 'a3'], weapon: 'w3', armor: 'a3', items: { herb: 20, drop: 0, antidote: 0 } }, 1100);
    R.fullHeal(s);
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
    assert.equal(s.hp, R.stats(s).maxHp);
    await shot(page, 'tower');
    await walk(page, route(s, find('tower', 'N')));
    await talk(page);
    await tapText(page, /^戦う$/);
    await rand(page, 0.5);
    await settle(page);
    await shot(page, 'boss');
    await attackUntilEnd(page, true);
    await talk(page);
    await page.locator('#screen-ending').waitFor();
    await shot(page, 'ending');
    s = await savedState(page);
    assert.ok(s.flags.boss);
    await page.locator('#btn-ending').tap();
    await page.locator('#btn-continue').tap();
    assert.equal(await page.locator('#objective').textContent(), '町に 平和がもどった');
    await page.context().close();
  });

  check('十字ボタンの長押しで歩き続け、離すと止まる', async () => {
    const page = await open();
    await inject(page, hero({ flags: { ...quest }, map: 'plain', x: 2, y: 13 }));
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
      const s = hero({ flags: { ...quest }, map: 'plain', x: 5, y: 13 }, 1100);
      R.fullHeal(s);
      await inject(page, s);
      await layout('field');
      await menu(page);
      const last = await page.locator('.panel > button').boundingBox();
      assert.ok(last.y + last.height <= viewport.height, 'メニューが画面内');
      await shot(page, `${size}-menu`);
      await tapText(page, 'とじる');
      await meet(page);
      await layout('battle');
      await page.context().close();
    }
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

  await Promise.all([worker(), worker(), worker()]);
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
