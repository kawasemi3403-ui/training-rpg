// 起動と、タイトル・キャラクター作成・エンディングの画面。
import { DEFAULT_NAME, JOBS, NAME_MAX, START_JOBS } from './data/jobs.js';
import * as P from './party.js';
import { load } from './save.js';
import { isValidName } from './check.js';
import { currentState, enterField } from './field.js';
import { importMenu, oldNews, saveNow, soundMenu } from './menus.js';
import { $, confirm, el, isOverlayOpen, say, showScreen } from './ui.js';
import { jobSprite, vistaSprite } from './sprites.js';
import { initAudio, playMusic } from './audio.js';
import { CHAPTERS } from './story.js';

const hooks = { title: showTitle, ending: showEnding };
let job = 'sword';

function showTitle() {
  const { status, migrated, old } = load();
  $('btn-continue').disabled = status !== 'ok' && !old;
  $('btn-continue').textContent = old ? '前の版の控えから再開' : 'つづきから';
  $('title-note').textContent = old ? 'セーブデータを読み取れませんでした。前の版の控えから再開するか、保管した文字列を読み込めます。' : {
    ok: migrated ? '前の版のセーブを引き継いで始められます。' : '', none: '',
    corrupt: 'セーブデータを読み取れませんでした。保管した文字列があれば読み込めます。',
    unavailable: 'この環境ではセーブできません。プライベートブラウズを解除してください。',
  }[status];
  playMusic('title');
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
  const state = P.newState(name, job);
  await say([
    '辺境の町 ホタリ。',
    '大灯台の火に 守られてきたこの町は、\nある夜、深い霧に つつまれた。',
    `旅の途中の ${name}は、\n灯の消えかけた町に たどり着く。`,
  ]);
  enterField(state, hooks);
  saveNow(state, true);
}

// 前の版から引き継いだときは、変わったことを知らせてから始める
async function resumeOld(state) {
  enterField(state, hooks);
  saveNow(state, true);
  await say(oldNews(state));
}

// 章の区切り。続きへ進むか、タイトルへ戻る
function showEnding(s, chapter) {
  const c = CHAPTERS[chapter];
  const ctx = $('ending-art').getContext('2d');
  ctx.drawImage(vistaSprite(chapter), 0, 0);
  $('ending-title').textContent = c.title;
  $('ending-story').replaceChildren(...c.lines.map((t) => el('p', { textContent: t })), el('p', { className: 'note', textContent: `${c.name}。${c.next}` }));
  $('btn-ending').onclick = () => enterField(s, hooks);
  const min = Math.floor(s.time / 60);
  const rows = [['旅人', `${s.name}（${P.roleName(P.heroOf(s))}）`], ['レベル', P.heroOf(s).lv], ['勝った戦い', `${s.battles}回`], ['旅の時間', `${min}分${s.time % 60}秒`]];
  $('ending-stats').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
  playMusic('ending');
  showScreen('ending');
}

for (const id of START_JOBS) {
  const j = JOBS[id];
  const art = jobSprite(id);
  const c = el('canvas', { className: 'pixel', width: art.width, height: art.height });
  c.getContext('2d').drawImage(art, 0, 0);
  const b = el('button', { type: 'button' }, c, el('span', {}, j.name, el('small', { textContent: j.desc })));
  b.dataset.job = id;
  b.addEventListener('click', () => selectJob(id));
  $('job-list').append(b);
}
$('title-art').getContext('2d').drawImage(vistaSprite(0), 0, 0);

$('btn-new').addEventListener('click', newGame);
$('btn-continue').addEventListener('click', () => {
  const r = load();
  if (r.old || r.migrated) resumeOld(r.old ?? r.state);
  else if (r.status === 'ok') enterField(r.state, hooks);
  else showTitle();
});
$('btn-title-import').addEventListener('click', async () => {
  const state = await importMenu();
  if (state) enterField(state, hooks);
});
$('btn-sound').addEventListener('click', soundMenu);
$('btn-start').addEventListener('click', start);
$('btn-create-back').addEventListener('click', showTitle);
$('btn-ending-title').addEventListener('click', showTitle);

setInterval(() => {
  const s = currentState();
  if (s && !document.hidden) s.time++;
}, 1000);

initAudio();
showTitle();
