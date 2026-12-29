// 戦闘画面。計算は combat.js に任せ、ここでは入力と表示だけを扱う。
import { ENEMIES } from './data/enemies.js';
import { JOBS } from './data/jobs.js';
import { ITEMS } from './data/items.js';
import { SKILLS } from './data/skills.js';
import * as C from './combat.js';
import * as P from './party.js';
import { $, drawParty, el, menu, say, showScreen } from './ui.js';
import { memberSprite, sprite } from './sprites.js';

const LINE_MS = 520;
const FAST_MS = 230;
const SETTINGS_KEY = 'training-rpg:settings';
const rng = () => Math.random();
let skip = null;     // 表示待ちを終わらせる
let onCommand = null; // コマンド待ちのときだけ入る
let auto = false;
let fast = false;
try { fast = JSON.parse(localStorage.getItem(SETTINGS_KEY))?.fast === true; } catch { /* 既定の速さで続ける */ }

function print(text) {
  const log = $('battle-log');
  log.append(el('div', { textContent: text }));
  while (log.childElementCount > 3) log.firstChild.remove();
}
// メッセージ欄をタップすると次の行へ早送りする
function pause() {
  return new Promise((resolve) => {
    const t = setTimeout(done, fast ? FAST_MS : LINE_MS);
    function done() { clearTimeout(t); skip = null; resolve(); }
    skip = done;
  });
}

const button = (cmd) => $('commands').querySelector(`[data-cmd=${cmd}]`);
function setCommands(on) {
  // おまかせと速さは、メッセージの間も切り替えられる
  for (const cmd of ['attack', 'skill', 'item', 'run']) button(cmd).disabled = !on;
}
function showOptions() {
  button('auto').setAttribute('aria-pressed', String(auto));
  button('auto').textContent = auto ? 'おまかせ中' : 'おまかせ';
  button('speed').setAttribute('aria-pressed', String(fast));
  button('speed').textContent = fast ? 'はやさ 高速' : 'はやさ 標準';
}
$('commands').addEventListener('click', (e) => {
  const cmd = e.target.closest('button')?.dataset.cmd;
  if (!cmd) return;
  if (cmd === 'speed') {
    fast = !fast;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ fast })); } catch { /* この場だけ切り替える */ }
    showOptions();
  } else if (cmd === 'auto') {
    auto = !auto;
    showOptions();
    if (auto) onCommand?.('auto');
  } else onCommand?.(cmd);
});
const waitCommand = () => new Promise((resolve) => {
  onCommand = (cmd) => { onCommand = null; resolve(cmd); };
});

// ---- 表示 ----
const unitOf = (side, i) => $(side === 'foe' ? 'foes' : 'allies').children[i];

function setup(s, b) {
  const box = $('foes');
  box.dataset.n = b.foes.length;
  box.toggleAttribute('data-big', b.foes.some((f) => ENEMIES[f.id].big));
  box.replaceChildren(...b.foes.map((f) => {
    const art = sprite(f.id);
    const c = el('canvas', { className: 'pixel', width: art.width, height: art.height });
    c.getContext('2d').drawImage(art, 0, 0);
    return el('button', { type: 'button', className: 'unit foe', disabled: true }, c,
      el('span', { className: 'label', textContent: f.name }), el('span', { className: 'bar' }, el('i')), el('span', { className: 'hint' }));
  }));
  $('allies').replaceChildren(...s.party.map((m) => {
    const c = el('canvas', { className: 'pixel', width: 16, height: 16 });
    c.getContext('2d').drawImage(memberSprite(m, 'left'), 0, 0);
    const node = el('button', { type: 'button', className: 'unit member', disabled: true }, c, el('span', { className: 'hint' }));
    node.setAttribute('aria-label', P.nameOf(s, m));
    return node;
  }));
}
const snapshot = (s, b) => ({ party: s.party, foes: b.foes });

function show(s, b, v, active = -1) {
  drawParty($('battle-status'), s, v.party, active);
  v.party.forEach((m, i) => {
    unitOf('ally', i).classList.toggle('down', m.hp <= 0);
    unitOf('ally', i).classList.toggle('on', i === active);
  });
  v.foes.forEach((f, i) => {
    const node = unitOf('foe', i);
    node.querySelector('i').style.width = `${(100 * f.hp) / b.foes[i].maxHp}%`;
    node.querySelector('.label').textContent = b.foes[i].name + (f.poison ? '（毒）' : '') + (f.frozen ? '（停止）' : '');
    if (f.hp > 0) node.classList.remove('dead');
  });
}

function effect({ fx, side, i, n, tag }) {
  if (!fx) return;
  const node = unitOf(side, i);
  for (const c of [...node.classList]) if (c.startsWith('fx-')) node.classList.remove(c);
  void node.offsetWidth; // 同じ演出を続けて再生できるようにする
  node.classList.add(`fx-${fx}`);
  if (fx === 'defeat') setTimeout(() => node.classList.add('dead'), 450);
  if (n === undefined || (fx === 'heal' && !n)) return;
  const pop = el('span', { className: `pop${fx === 'heal' ? ' good' : ''}`, textContent: n === 0 ? '' : String(n) });
  if (tag) pop.append(el('small', { textContent: tag }));
  node.append(pop);
  setTimeout(() => pop.remove(), 750);
}

async function play(s, b, events, active = -1) {
  for (const ev of events) {
    print(ev.text);
    show(s, b, ev, active);
    effect(ev);
    await pause();
  }
}

// ---- 対象を選ぶ ----
// hint(i) は対象の上に出す文字、problem(i) は選べない理由。やめたら null
function pickUnit(side, count, { hint = () => '', problem = () => null }) {
  return new Promise((resolve) => {
    const nodes = Array.from({ length: count }, (_, i) => unitOf(side, i));
    const finish = (value) => {
      for (const node of nodes) { node.disabled = true; node.onclick = null; node.classList.remove('pick'); node.querySelector('.hint').textContent = ''; }
      $('btn-cancel').hidden = true; $('commands').hidden = false;
      resolve(value);
    };
    nodes.forEach((node, i) => {
      const why = problem(i);
      node.disabled = !!why;
      node.classList.toggle('pick', !why);
      node.querySelector('.hint').textContent = why ? '' : hint(i);
      node.onclick = () => finish(i);
    });
    $('commands').hidden = true;
    $('btn-cancel').hidden = false;
    $('btn-cancel').onclick = () => finish(null);
  });
}

// 対象が必要なら選んでもらい、完成した行動を返す。やめたら null
async function withTarget(s, b, i, action, target) {
  if (target === 'enemy') {
    const living = b.foes.map((f, k) => (f.hp > 0 ? k : -1)).filter((k) => k >= 0);
    if (living.length === 1) return { ...action, target: living[0] };
    print('だれに？（敵をタップ）');
    const type = C.attackType(s.party[i], action);
    const at = await pickUnit('foe', b.foes.length, {
      hint: (k) => (type ? C.knownLabel(s, b.foes[k].id, type) : ''), problem: (k) => (b.foes[k].hp > 0 ? null : '倒れている'),
    });
    return at === null ? null : { ...action, target: at };
  }
  if (target === 'ally' || target === 'fallen') {
    print('だれに？（味方をタップ）');
    const at = await pickUnit('ally', s.party.length, { problem: (k) => C.actionProblem(s, b, i, { ...action, target: k }) });
    return at === null ? null : { ...action, target: at };
  }
  return action;
}

// 攻撃なら、いる敵について判明している相性を添える
function battleNote(s, b, i, action, desc) {
  const type = C.attackType(s.party[i], action);
  if (!type) return desc;
  const known = [...new Set(C.livingFoes(b).map((f) => f.id))].map((id) => [id, C.knownLabel(s, id, type)]).filter(([, l]) => l !== '？' && l !== 'ふつう');
  return [desc, ...known.map(([id, l]) => `${ENEMIES[id].name}に ${l}`)].join('\n');
}

async function chooseAction(s, b, i) {
  const m = s.party[i];
  for (;;) {
    if (auto) return C.autoAction(b);
    print(`${P.nameOf(s, m)}は どうする？`);
    setCommands(true);
    const cmd = await waitCommand();
    setCommands(false);
    let action = null;
    if (cmd === 'auto') continue;
    if (cmd === 'run') return { type: 'run' };
    if (cmd === 'attack') action = await withTarget(s, b, i, { type: 'attack' }, 'enemy');
    if (cmd === 'skill') {
      const id = await menu(`${P.nameOf(s, m)}の 特技　MP ${m.mp}`, P.skillsOf(m).map((k) => {
        const a = { type: 'skill', id: k };
        const why = C.actionProblem(s, b, i, a);
        return { label: `${SKILLS[k].name}　MP ${SKILLS[k].mp}`, note: why ?? battleNote(s, b, i, a, SKILLS[k].desc), value: k, disabled: !!why };
      }));
      if (id) action = await withTarget(s, b, i, { type: 'skill', id }, SKILLS[id].target);
    }
    if (cmd === 'item') {
      const own = Object.keys(ITEMS).filter((k) => s.items[k] > 0);
      const id = await menu('アイテム', own.map((k) => {
        const a = { type: 'item', id: k };
        const why = C.actionProblem(s, b, i, a);
        return { label: `${ITEMS[k].name}　×${s.items[k]}`, note: why ?? battleNote(s, b, i, a, ITEMS[k].desc), value: k, disabled: !!why };
      }), { body: own.length ? '' : '何も もっていない。' });
      if (id) action = await withTarget(s, b, i, { type: 'item', id }, ITEMS[id].target);
    }
    if (action) return action;
  }
}

// 'win' / 'lose' / 'run' を返す
export async function runBattle(s, foeIds) {
  const b = C.createBattle(s, foeIds);
  if (b.boss) auto = false; // 強敵では、選ばないまま進まないようにする
  setup(s, b);
  showOptions();
  $('stage').className = s.map;
  $('battle-log').replaceChildren();
  $('battle-log').onclick = () => skip?.();
  $('commands').hidden = false;
  $('btn-cancel').hidden = true;
  show(s, b, snapshot(s, b));
  setCommands(false);
  showScreen('battle');
  print(b.foes.length > 1 ? '敵の群れが あらわれた！' : `${b.foes[0].name}が あらわれた！`);
  await pause();

  for (let u = C.nextActor(s, b, rng); u; u = C.nextActor(s, b, rng)) {
    if (u.side === 'foe') { await play(s, b, C.foeAct(s, b, u.i, rng).events); continue; }
    for (;;) {
      show(s, b, snapshot(s, b), u.i);
      const { events, error } = C.act(s, b, u.i, await chooseAction(s, b, u.i), rng);
      if (error) { print(error); continue; }
      await play(s, b, events, u.i);
      break;
    }
  }

  if (b.result === 'win') {
    const r = C.claimVictory(s, b);
    const lines = [];
    if (r.exp || r.gold) lines.push(`経験値 ${r.exp} と\n${r.gold}ルクスを 手に入れた。`);
    for (const up of r.ups) {
      const { diff } = up;
      const learned = up.skills.map((id) => `\n特技「${SKILLS[id].name}」を 覚えた！`).join('');
      lines.push(`${up.name}は レベル ${up.lv} に なった！\nHP+${diff.maxHp}　MP+${diff.maxMp}　攻撃+${diff.atk}\n防御+${diff.def}　魔力+${diff.mag}　素早さ+${diff.spd}${learned}`);
    }
    for (const up of r.jobUps) {
      lines.push(`${JOBS[up.job].name}の 職業レベルが ${up.lv} に なった！${up.skills.map((id) => `\n特技「${SKILLS[id].name}」を 覚えた！\n${SKILLS[id].desc}。`).join('')}`);
    }
    drawParty($('battle-status'), s);
    await say(lines);
  } else if (b.result === 'lose') {
    await say(['目の前が 霧に とざされていく……', '気がつくと、宿屋の前に いた。\n持っていたルクスは 半分に なっていた。']);
  }
  return b.result;
}
