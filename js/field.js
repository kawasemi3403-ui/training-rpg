// マップの表示、移動、会話、エンカウント。
import { CHESTS, ITEMS } from './data/items.js';
import { ENEMIES } from './data/enemies.js';
import { MAPS, chestId, isExit, isWalkable, tileAt } from './maps.js';
import * as P from './party.js';
import { runBattle } from './battle.js';
import { gearShop, inn, itemShop, mainMenu, saveNow } from './menus.js';
import { $, confirm, drawParty, say, showScreen } from './ui.js';
import { groundTile, objectTile, walkSprite } from './sprites.js';
import { drawFog, drawGlows, drawNight } from './light.js';
import { playMusic, playSe } from './audio.js';
import * as F from './followers.js';

const SCALE = 3;
const T = 16 * SCALE;
const COLS = 11;
const STEP_MS = 150;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

let s = null;          // ゲームの状態
let hooks = {};        // main.js から渡される画面切り替え
let busy = false;      // 会話や戦闘の間は移動を止める
let active = false;
let dir = 'down';
let held = null;       // 押し続けている方向
let queued = null;     // 短いタップでも必ず1歩進めるための予約
let move = null;
let followers = [];    // 後ろを歩く仲間（表示だけ）
let lined = [];        // 1歩前の並び。押し戻されたときに使う
let steps = 0;         // 前回の戦闘からの歩数
let rows = 11;

// マップごとの曲と、上端の余白（マス）。番人やボスは背が高いので、そのぶん上まで見せる
const SONG = { town: 'town', plain: 'field', forest: 'dungeon', tower: 'dungeon' };
const HEADROOM = { forest: 0.5, tower: 1.5 };
const mapMusic = (keep = false) => playMusic(SONG[s.map], { keep });

export const currentState = () => (active ? s : null);
export const currentFollowers = () => followers;

function objective() {
  const f = s.flags;
  if (!f.quest) return '町長に 話を聞こう';
  if (!f.golem) return P.heroOf(s).lv < 4 ? '草原で力をつけ、東の森へ' : '森の番人から カギを得よう';
  if (!f.boss) return '北東の灯台で 火を取り戻そう';
  return '第1章 完　つづきは次の更新で';
}
export function refresh() {
  followers = F.fit(followers, s, dir);
  drawParty($('field-status'), s);
  $('gold').textContent = `${s.gold}ルクス`;
  $('place-name').textContent = MAPS[s.map].name;
  $('objective').textContent = objective();
}

function resize() {
  const box = $('map-box');
  if (!box.clientWidth) return;
  const size = box.clientWidth / COLS;
  rows = Math.max(5, Math.min(15, Math.floor(box.clientHeight / size)));
  const c = $('map');
  c.width = COLS * T; c.height = rows * T;
  c.style.width = `${size * COLS}px`; c.style.height = `${size * rows}px`;
}

function draw(now) {
  const map = MAPS[s.map];
  const w = map.rows[0].length;
  const h = map.rows.length;
  const t = move ? Math.min(1, (now - move.t0) / STEP_MS) : 1;
  // from から to へ歩いている途中の位置と絵
  const walker = (m, from, to, d) => ({
    x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t,
    art: walkSprite(m, d, t < 0.6 && (from.x !== to.x || from.y !== to.y) ? 1 : 0),
  });
  const hero = walker(P.heroOf(s), move ?? s, s, dir);
  const { x: px, y: py } = hero;
  // 列の後ろの人から順に重ね、主人公をいちばん手前にする
  const walkers = [...followers.map((f) => walker(s.party[f.who], f.from, f, f.dir)).reverse(), hero];
  const camera = (p, view, size, low = 0) => (size <= view ? (size - view) / 2 : Math.max(-low, Math.min(size - view, p - (view - 1) / 2)));
  const cx = camera(px, COLS, w);
  const cy = camera(py, rows, h, HEADROOM[s.map]);
  const ctx = $('map').getContext('2d');
  ctx.imageSmoothingEnabled = false;
  // マップの外は、木か壁が続いているように見せる
  const at = (x, y) => tileAt(s.flags, s.map, x, y) ?? (map.floor === '_' ? '%' : '#');
  const place = (art, x, y) => ctx.drawImage(art, Math.round((x + 0.5 - cx) * T - art.width / 2), Math.round((y + 1 - cy) * T) - art.height);
  const left = Math.floor(cx) - 1;
  const top = Math.floor(cy);
  for (let y = top; y < cy + rows; y++) for (let x = left; x <= cx + COLS; x++) {
    ctx.drawImage(groundTile(at(x, y), map, x, y, SCALE), Math.round((x - cx) * T), Math.round((y - cy) * T));
  }
  // 立っている物は、奥（上）から順に重ねる。背の高い物のために下の行も見る
  const lights = [];
  for (let y = top; y < cy + rows + 2; y++) {
    for (let x = left; x <= cx + COLS; x++) {
      const ch = at(x, y);
      const opened = ch === 'C' && s.chests.includes(chestId(s.map, x, y));
      const art = objectTile(ch, map, x, y, { opened, bright: s.flags.boss }, SCALE);
      if (art) place(art, x, y);
      if (ch !== 'C' || !opened) lights.push([ch, x - cx, y - cy]);
    }
    for (const p of walkers.filter((k) => Math.ceil(k.y) === y).sort((a, b) => a.y - b.y)) {
      const [hx, hy] = [Math.round((p.x - cx) * T), Math.round((p.y - cy) * T)];
      ctx.fillStyle = '#05070e66';
      ctx.fillRect(hx + 9, hy + T - 6, T - 18, 6);
      ctx.drawImage(p.art, hx, hy + T - p.art.height * SCALE - 2, p.art.width * SCALE, p.art.height * SCALE);
    }
  }
  // 火が戻ると、町と草原の霧は晴れる
  if (map.dark || !s.flags.boss) drawFog(ctx, cx, cy, now, SCALE, map.dark ? 0.5 : 0.2);
  if (map.dark) drawNight(ctx, px - cx, py - cy, lights, SCALE);
  drawGlows(ctx, lights, SCALE, now);
}

function loop(now) {
  if (!active) return;
  if (!$('screen-field').hidden) {
    if (move && now - move.t0 >= STEP_MS) { move = null; if (!busy) arrive(); }
    if (!move && !busy) {
      const next = queued ?? held;
      queued = null;
      if (next) step(next, now);
    }
    draw(now);
  }
  requestAnimationFrame(loop);
}

function step(next, now) {
  dir = next;
  const [dx, dy] = DIRS[next];
  const ch = tileAt(s.flags, s.map, s.x + dx, s.y + dy);
  if (isWalkable(ch)) {
    move = { x: s.x, y: s.y, t0: now };
    s.x += dx; s.y += dy;
    lined = followers;
    followers = F.follow(followers, move, { x: s.x, y: s.y });
  } else run(() => touch(ch, s.x + dx, s.y + dy));
}

// イベントの間は操作を止める。終わったら表示を更新する
async function run(event) {
  if (busy) return;
  busy = true;
  try { await event(); } finally {
    busy = false;
    if (active) refresh();
  }
}

function stopInput() {
  held = null; queued = null;
  for (const b of $('pad').children) b.classList.remove('on');
}

function arrive() {
  const map = MAPS[s.map];
  const ch = tileAt(s.flags, s.map, s.x, s.y);
  if (isExit(s.map, ch)) { run(() => leave(map.exits[ch], ch)); return; }
  if ((s.x + s.y) % 4 === 0 && P.walkPoison(s)) refresh();
  if (!map.foes) return;
  steps++;
  if (Math.random() < P.encounterChance(steps)) {
    run(() => fight(P.pickFoes(s.map, () => Math.random())));
  }
}

async function leave(exit, ch) {
  stopInput();
  const stepBack = () => { const [dx, dy] = DIRS[dir]; s.x -= dx; s.y -= dy; followers = lined; };
  if (s.map === 'town' && !s.flags.quest) {
    stepBack();
    await say('町の外は 霧が深い。\nまずは 町長に 話を聞こう。');
    return;
  }
  if (ch === 'K' && !s.flags.golem) {
    stepBack();
    await say('古い灯台の扉は 固くとざされている。\n「灯のカギ」が 必要なようだ。');
    return;
  }
  if (ch === 'K') await say({ text: '灯のカギが あたたかく光り、扉が 開いた。', se: 'chest' });
  s.map = exit.to;
  [s.x, s.y] = exit.at;
  followers = F.line(s, dir);
  steps = 0;
  playSe('move');
  mapMusic();
  refresh();
  saveNow(s, true);
}

async function fight(foeIds) {
  stopInput();
  const result = await runBattle(s, foeIds);
  steps = 0;
  if (result === 'lose') {
    P.defeat(s);
    dir = 'down';
    followers = F.line(s, dir);
    saveNow(s, true);
  }
  if (result === 'win' && foeIds[0] === 'golem') {
    s.flags.golem = true;
    await say(['番人コケイワは 静かに くずれ落ちた。', { se: 'chest', text: '「灯のカギ」を 手に入れた！\nこれで 草原の北東にある 灯台へ入れる。' }]);
    saveNow(s);
  }
  if (result === 'win' && foeIds[0] === 'nox') {
    s.flags.boss = true;
    await say(['霧喰いノクスの 体がほどけ、\n奪われた火が あふれ出す。', 'あなたは その火を、\n大灯台に そっと ともした。']);
    P.fullHeal(s);
    s.map = 'town';
    [s.x, s.y] = MAPS.town.start;
    dir = 'down';
    saveNow(s, true);
    active = false;
    hooks.ending(s);
    return;
  }
  showScreen('field');
  mapMusic(result !== 'lose');
}

// 通れないマスに触れたとき、または「しらべる」を押したとき
async function touch(ch, x, y, checked = false) {
  if (!ch || !'IWSMVULCQBN'.includes(ch)) {
    if (checked) { stopInput(); await say('とくに 変わったものはない。'); }
    return;
  }
  stopInput();
  const f = s.flags;
  if (ch === 'I') return inn(s, refresh);
  if (ch === 'W') return gearShop(s, refresh);
  if (ch === 'S') return itemShop(s, refresh);
  if (ch === 'L') return say(f.boss ? '灯籠が あかあかと 燃えている。' : '町の灯籠。火は 消えかけている。');
  if (ch === 'V') {
    return say(f.boss ? '空って、こんなに 青かったんだね！'
      : ['看板の「宿」は宿屋、「装」は装備屋、\n「道」は道具屋だよ。', '装備は 職業や 人によって 使えるものが違う。\n店で だれが使えるか 確かめてね。'], '町の若者');
  }
  if (ch === 'U') {
    return say(f.boss ? '灯守りさん、ありがとう！'
      : ['敵が 力をためたら、特技の\n「みがまえる」で 守るといいわ。\nMPは いらないのよ。', '森の「霧くらげ」には 刃が ほとんど通らないの。\n術か、道具屋の「火打ち玉」を 使ってね。\n灯台の「石うつし」は その逆よ。', '特技の「見きわめる」で 弱点が わかるわ。\nメニューの「職業」で、いつでも 職を変えられるのよ。', '森へは、レベル4くらいに なってから 行くといいわ。'], '旅の経験者');
  }
  if (ch === 'M') return mayor();
  if (ch === 'Q') {
    P.fullHeal(s);
    refresh();
    await say({ se: 'heal', text: '澄んだ泉だ。ひと口飲むと、\n体力と魔力が 全回復した。' });
    saveNow(s);
    return undefined;
  }
  if (ch === 'C') return openChest(chestId(s.map, x, y));
  const id = ch === 'B' ? 'golem' : 'nox';
  await say(id === 'golem'
    ? '「……カギハ、ワタサヌ……」\n苔むした石の番人が 道をふさいでいる。'
    : '「この火は ぬくい……誰にも やらぬ」\n霧の奥で、奪われた火が ゆれている。', ENEMIES[id].name);
  if (await confirm('強敵の気配', '戦いが始まると 逃げられない。\n準備は いいですか？', '戦う', 'まだ')) return fight([id]);
  return undefined;
}

async function mayor() {
  const f = s.flags;
  if (f.boss) return say('町に 灯が もどった。\nおまえさんは 町の誇りじゃ。', '町長');
  if (f.golem) return say('それは 灯のカギ！\n草原の橋を渡り、北東の灯台へ 向かうのじゃ。\nレベル7くらいは ほしいところじゃな。', '町長');
  if (f.quest) return say('まずは 草原で力をつけよ。\n東の森の奥にいる 番人が、灯のカギを持っておる。', '町長');
  await say([
    `${s.name}よ、よく来てくれた。`,
    '大灯台の火が「霧喰いノクス」に 奪われ、\n町は 霧に のまれようとしておる。',
    'ノクスは 古い灯台に ひそんでおる。\n扉を開く「灯のカギ」は、東の森の番人が 守っておるのじゃ。',
    'どうか 火を 取り戻してくれ。\nこれは 支度金じゃ。',
  ], '町長');
  f.quest = true;
  P.addGold(s, 50);
  P.addItem(s, 'herb', 3);
  P.addItem(s, 'firepot', 2);
  P.join(s, 'bram');
  refresh();
  await say({ se: 'chest', text: '50ルクスと ほたる草3つ、\n火打ち玉2つを 受け取った。' });
  await say(['……待て。わしも 行く。', 'あの夜、火の番をしていたのは わしだ。\n守れなかった。', '前に立つのは 引き受ける。\nおまえは おまえの やれることを やれ。'], 'ブラム');
  await say({ se: 'join', text: '元衛兵の ブラムが 仲間に加わった！\n特技の「かばう」で 味方を守れる。\n町の出口は 南にある。' });
  saveNow(s);
  return undefined;
}

async function openChest(id) {
  if (s.chests.includes(id)) return say('宝箱は からっぽだ。');
  const c = CHESTS[id];
  s.chests.push(id);
  if (c.gold) P.addGold(s, c.gold); else P.addItem(s, c.item, c.count);
  refresh();
  return say({ se: 'chest', text: `宝箱を 開けた！\n${c.gold ? `${c.gold}ルクス` : `${ITEMS[c.item].name}${c.count}つ`}を 手に入れた。` });
}

function setupInput() {
  const pad = $('pad');
  let pointer = null;
  // パッドの中心からの向きで判定するので、指をすべらせても方向を変えられる
  const aim = (e) => {
    const r = pad.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2;
    const y = e.clientY - r.top - r.height / 2;
    if (Math.hypot(x, y) < 14) return;
    const next = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
    if (next === held) return;
    held = next; queued = next;
    for (const b of pad.children) b.classList.toggle('on', b.dataset.dir === next);
  };
  pad.addEventListener('pointerdown', (e) => {
    if (busy || pointer !== null) return;
    e.preventDefault();
    pointer = e.pointerId;
    pad.setPointerCapture(pointer);
    aim(e);
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === pointer && !busy) aim(e); });
  const release = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null; held = null;
    for (const b of pad.children) b.classList.remove('on');
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, release);
  pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // iOSの長押し選択を防ぐ
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  const reset = () => { pointer = null; stopInput(); };
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);

  $('btn-check').addEventListener('click', () => {
    if (move) return;
    const [dx, dy] = DIRS[dir];
    run(() => touch(tileAt(s.flags, s.map, s.x + dx, s.y + dy), s.x + dx, s.y + dy, true));
  });
  $('btn-menu').addEventListener('click', () => {
    if (move) return;
    run(async () => {
      stopInput();
      const r = await mainMenu(s, refresh);
      if (r?.load) enterField(r.load, hooks);
      if (r?.title) { active = false; hooks.title(); }
    });
  });
  new ResizeObserver(resize).observe($('map-box'));
}

let ready = false;
export function enterField(state, h) {
  if (!ready) { setupInput(); ready = true; }
  s = state; hooks = h;
  dir = 'down'; move = null; steps = 0;
  followers = F.line(s, dir);
  stopInput();
  showScreen('field');
  mapMusic();
  resize();
  refresh();
  if (!active) { active = true; requestAnimationFrame(loop); }
}
