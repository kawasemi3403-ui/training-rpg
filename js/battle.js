// 戦闘画面。計算は rules.js に任せ、ここでは入力と表示だけを扱う。
import { ENEMIES, ITEMS, SKILLS } from './data.js';
import * as R from './rules.js';
import { $, drawStatus, el, menu, say, showScreen } from './ui.js';
import { sprite } from './sprites.js';

const LINE_MS = 620;
const rng = () => Math.random();
let skip = null;

function print(text) {
  const log = $('battle-log');
  log.append(el('div', { textContent: text }));
  while (log.childElementCount > 3) log.firstChild.remove();
}
// メッセージ欄をタップすると次の行へ早送りする
function pause(ms) {
  return new Promise((resolve) => {
    const t = setTimeout(done, ms);
    function done() { clearTimeout(t); skip = null; resolve(); }
    skip = done;
  });
}
const setCommands = (on) => { for (const b of $('commands').children) b.disabled = !on; };

function effect(fx) {
  if (!fx) return;
  const node = fx === 'player' || fx === 'heal' ? $('battle-status') : $('enemy');
  node.className = node.className.replace(/\s*fx-\w+/g, '');
  void node.offsetWidth; // 同じ演出を続けて再生できるようにする
  node.classList.add(`fx-${fx}`);
}

function show(s, b, v) {
  drawStatus($('battle-status'), s, v);
  $('enemy-bar').style.width = `${(100 * v.ehp) / b.maxHp}%`;
}

const waitCommand = () => new Promise((resolve) => {
  $('commands').onclick = (e) => {
    const cmd = e.target.closest('button')?.dataset.cmd;
    if (cmd) { $('commands').onclick = null; resolve(cmd); }
  };
});

async function chooseAction(s) {
  for (;;) {
    setCommands(true);
    const cmd = await waitCommand();
    setCommands(false);
    if (cmd === 'attack' || cmd === 'run') return { type: cmd };
    if (cmd === 'skill') {
      const id = await menu('特技', R.skillsOf(s).map((k) => ({
        label: `${SKILLS[k].name}　MP ${SKILLS[k].mp}`, note: R.skillProblem(s, k) ?? SKILLS[k].desc,
        value: k, disabled: !!R.skillProblem(s, k),
      })));
      if (id) return { type: 'skill', id };
    } else {
      const own = Object.keys(ITEMS).filter((k) => s.items[k] > 0);
      const id = await menu('アイテム', own.map((k) => ({
        label: `${ITEMS[k].name}　×${s.items[k]}`, note: R.itemProblem(s, k) ?? ITEMS[k].desc,
        value: k, disabled: !!R.itemProblem(s, k),
      })), { body: own.length ? '' : '何も もっていない。' });
      if (id) return { type: 'item', id };
    }
  }
}

// 'win' / 'lose' / 'run' を返す
export async function runBattle(s, enemyId) {
  const b = R.createBattle(enemyId);
  const art = sprite(enemyId);
  const canvas = $('enemy');
  canvas.className = 'pixel';
  canvas.width = art.width; canvas.height = art.height;
  canvas.getContext('2d').drawImage(art, 0, 0);
  canvas.style.maxHeight = ENEMIES[enemyId].big ? '270px' : '190px';
  $('stage').className = s.map;
  $('enemy-name').textContent = b.name;
  $('battle-log').replaceChildren();
  $('battle-log').onclick = () => skip?.();
  show(s, b, { ...s, ehp: b.hp });
  setCommands(false);
  showScreen('battle');
  print(`${b.name}が あらわれた！`);
  await pause(LINE_MS);

  while (!b.result) {
    print('どうする？');
    const action = await chooseAction(s);
    const { events, error } = R.takeTurn(s, b, action, rng);
    if (error) { print(error); continue; }
    for (const ev of events) {
      print(ev.text);
      show(s, b, ev);
      effect(ev.fx);
      await pause(LINE_MS);
    }
  }

  if (b.result === 'win') {
    const r = R.claimVictory(s, b);
    const lines = [];
    if (r.exp || r.gold) lines.push(`経験値 ${r.exp} と\n${r.gold}ルクスを 手に入れた。`);
    for (const up of r.ups) {
      lines.push(`レベル ${up.lv} に なった！\nHP+${up.diff.maxHp}　MP+${up.diff.maxMp}\n攻撃力+${up.diff.atk}　防御力+${up.diff.def}`);
      for (const id of up.skills) lines.push(`特技「${SKILLS[id].name}」を 覚えた！\n${SKILLS[id].desc}。`);
    }
    drawStatus($('battle-status'), s);
    await say(lines);
  } else if (b.result === 'lose') {
    await say(['目の前が 霧に とざされていく……', '気がつくと、宿屋の前に いた。\n持っていたルクスは 半分に なっていた。']);
  }
  return b.result;
}
