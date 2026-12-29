// 起動と、タイトル・キャラクター作成・エンディングの画面。
import { DEFAULT_NAME, JOBS, NAME_MAX } from './data.js';
import * as R from './rules.js';
import { isValidName, load } from './save.js';
import { currentState, enterField } from './field.js';
import { importMenu, saveNow } from './menus.js';
import { $, confirm, el, isOverlayOpen, say, showScreen } from './ui.js';
import { heroSprite, paint } from './sprites.js';

const hooks = { title: showTitle, ending: showEnding };
let job = 'sword';

function showTitle() {
  const { status } = load();
  $('btn-continue').disabled = status !== 'ok';
  $('title-note').textContent = {
    ok: '', none: '',
    corrupt: 'セーブデータを読み取れませんでした。保管した文字列があれば読み込めます。',
    unavailable: 'この環境ではセーブできません。プライベートブラウズを解除してください。',
  }[status];
  showScreen('title');
}

async function newGame() {
  const { status } = load();
  if ((status === 'ok' || status === 'corrupt') && !await confirm('はじめから', '旅に出ると、いまのセーブデータは 上書きされます。\nよろしいですか？', 'はじめる', 'やめる')) return;
  $('name-input').value = DEFAULT_NAME;
  selectJob('sword');
  showScreen('create');
}

function selectJob(id) {
  job = id;
  for (const b of $('job-list').children) b.setAttribute('aria-pressed', String(b.dataset.job === id));
}

async function start() {
  if (isOverlayOpen()) return;
  $('name-input').blur();
  const name = [...$('name-input').value.trim()].slice(0, NAME_MAX).join('').trim() || DEFAULT_NAME;
  if (!isValidName(name)) { await say('この名前は 使えません。\n別の名前を 入力してください。'); return; }
  const state = R.newState(name, job);
  await say([
    '辺境の町 ホタリ。',
    '大灯台の火に 守られてきたこの町は、\nある夜、深い霧に つつまれた。',
    `旅の途中の ${name}は、\n灯の消えかけた町に たどり着く。`,
  ]);
  enterField(state, hooks);
  saveNow(state, true);
}

function showEnding(s) {
  const min = Math.floor(s.time / 60);
  const rows = [['旅人', `${s.name}（${JOBS[s.job].name}）`], ['レベル', s.lv], ['勝った戦い', `${s.battles}回`], ['旅の時間', `${min}分${s.time % 60}秒`]];
  $('ending-stats').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
  showScreen('ending');
}

for (const [id, j] of Object.entries(JOBS)) {
  const c = el('canvas', { className: 'pixel', width: 16, height: 16 });
  c.getContext('2d').drawImage(heroSprite(id), 0, 0);
  const b = el('button', { type: 'button' }, c, el('span', {}, j.name, el('small', { textContent: j.desc })));
  b.dataset.job = id;
  b.addEventListener('click', () => selectJob(id));
  $('job-list').append(b);
}
for (const id of ['title-art', 'ending-art']) paint($(id).getContext('2d'), 'lantern', 0, 0, 4);

$('btn-new').addEventListener('click', newGame);
$('btn-continue').addEventListener('click', () => {
  const r = load();
  if (r.status === 'ok') enterField(r.state, hooks); else showTitle();
});
$('btn-title-import').addEventListener('click', async () => {
  const state = await importMenu();
  if (state) enterField(state, hooks);
});
$('btn-start').addEventListener('click', start);
$('btn-create-back').addEventListener('click', showTitle);
$('btn-ending').addEventListener('click', showTitle);

setInterval(() => {
  const s = currentState();
  if (s && !document.hidden) s.time++;
}, 1000);

showTitle();
