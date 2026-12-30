// マップの表示、移動、会話、エンカウント。
import { CHESTS, ITEMS } from './data/items.js';
import { GEAR } from './data/gear.js';
import { MAPS, chestId, isExit, isWalkable, tileAt } from './maps.js';
import * as P from './party.js';
import { runBattle } from './battle.js';
import { gearShop, inn, itemShop, mainMenu, saveNow } from './menus.js';
import * as Story from './story.js';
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

const mapMusic = (keep = false) => playMusic(MAPS[s.map].song, { keep });

export const currentState = () => (active ? s : null);
export const currentFollowers = () => followers;

export function refresh() {
  followers = F.fit(followers, s, dir);
  drawParty($('field-status'), s);
  $('gold').textContent = `${s.gold}ルクス`;
  $('place-name').textContent = MAPS[s.map].name;
  $('objective').textContent = Story.objective(s);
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
  const cy = camera(py, rows, h, map.headroom);
  const ctx = $('map').getContext('2d');
  ctx.imageSmoothingEnabled = false;
  // マップの外は、木か壁が続いているように見せる
  const at = (x, y) => tileAt(s.flags, s.map, x, y) ?? (map.floor === '_' ? '%' : map.rows[0][0]);
  const place = (art, x, y) => ctx.drawImage(art, Math.round((x + 0.5 - cx) * T - art.width / 2), Math.round((y + 1 - cy) * T) - art.height);
  const left = Math.floor(cx) - 1;
  const top = Math.floor(cy);
  for (let y = top; y < cy + rows; y++) for (let x = left; x <= cx + COLS; x++) {
    ctx.drawImage(groundTile(at(x, y), map, x, y, SCALE), Math.round((x - cx) * T), Math.round((y - cy) * T));
  }
  // 立っている物は、奥（上）から順に重ねる。背の高い物のために下の行も見る
  const lights = [];
  const bright = !!s.flags[map.clear]; // 火が戻った場所
  for (let y = top; y < cy + rows + 2; y++) {
    for (let x = left; x <= cx + COLS; x++) {
      const ch = at(x, y);
      const opened = ch === 'C' && s.chests.includes(chestId(s.map, x, y));
      const art = objectTile(ch, map, x, y, { opened, bright }, SCALE);
      if (art) place(art, x, y);
      if (ch !== 'C' || !opened) lights.push([map.theme === 'mine' && ch === '~' ? 'lava' : ch, x - cx, y - cy]);
    }
    for (const p of walkers.filter((k) => Math.ceil(k.y) === y).sort((a, b) => a.y - b.y)) {
      const [hx, hy] = [Math.round((p.x - cx) * T), Math.round((p.y - cy) * T)];
      ctx.fillStyle = '#05070e66';
      ctx.fillRect(hx + 9, hy + T - 6, T - 18, 6);
      ctx.drawImage(p.art, hx, hy + T - p.art.height * SCALE - 2, p.art.width * SCALE, p.art.height * SCALE);
    }
  }
  // 火が戻ると、その章の町と野の霧は晴れる
  if (map.dark || !bright) drawFog(ctx, cx, cy, now, SCALE, map.dark ? 0.5 : 0.2);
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
  const problem = Story.exitProblem(s, s.map, ch);
  if (problem) {
    const [dx, dy] = DIRS[dir];
    s.x -= dx; s.y -= dy; followers = lined;
    await say(problem);
    return;
  }
  const notice = Story.exitNotice(s.map, ch);
  if (notice) await say(notice);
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
  if (result === 'win' && MAPS[s.map].bosses && Object.values(MAPS[s.map].bosses).includes(foeIds[0])) {
    const end = await Story.afterBoss(s, foeIds[0], refresh);
    if (end) {
      P.fullHeal(s);
      s.map = end.map;
      [s.x, s.y] = MAPS[s.map].start;
      dir = 'down';
      s.inn = s.map; // 次に倒れたときも、この町に戻る
      saveNow(s, true);
      active = false;
      hooks.ending(s, end.chapter);
      return;
    }
  }
  showScreen('field');
  mapMusic(result !== 'lose');
}

// 通れないマスに触れたとき、または「しらべる」を押したとき
async function touch(ch, x, y, checked = false) {
  const map = MAPS[s.map];
  const person = map.people?.[ch];
  const boss = map.bosses?.[ch];
  if (!ch || !(person || boss || 'IWSLCQ'.includes(ch))) {
    if (checked) { stopInput(); await say('とくに 変わったものはない。'); }
    return undefined;
  }
  stopInput();
  if (person) return Story.talkTo(s, person.id, refresh);
  if (ch === 'I') return inn(s, refresh);
  if (ch === 'W') return gearShop(s, refresh);
  if (ch === 'S') return itemShop(s, refresh);
  if (ch === 'L') return say(Story.lampText(s, s.map));
  if (ch === 'Q') {
    P.fullHeal(s);
    refresh();
    await say({ se: 'heal', text: '澄んだ泉だ。ひと口飲むと、\n体力と魔力が 全回復した。' });
    saveNow(s);
    return undefined;
  }
  if (ch === 'C') return openChest(chestId(s.map, x, y));
  const problem = Story.bossProblem(s, boss);
  if (problem) return say(problem);
  await say(...Story.bossIntro(boss));
  if (await confirm('強敵の気配', '戦いが始まると 逃げられない。\n準備は いいですか？', '戦う', 'まだ')) return fight([boss]);
  return undefined;
}

async function openChest(id) {
  if (s.chests.includes(id)) return say('宝箱は からっぽだ。');
  const c = CHESTS[id];
  s.chests.push(id);
  if (c.gold) P.addGold(s, c.gold); else if (c.gear) P.addGear(s, c.gear); else P.addItem(s, c.item, c.count);
  refresh();
  return say({ se: 'chest', text: `宝箱を 開けた！\n${c.gold ? `${c.gold}ルクス` : c.gear ? `「${GEAR[c.gear].name}」` : `${ITEMS[c.item].name}${c.count}つ`}を 手に入れた。` });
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
