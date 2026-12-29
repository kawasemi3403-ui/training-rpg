// 画面切り替え、会話、選択メニューなどの共通部品。
import { stats } from './rules.js';

export const $ = (id) => document.getElementById(id);
export const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function showScreen(name) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== `screen-${name}`;
}
export const isOverlayOpen = () => $('overlay').childElementCount > 0;

let toastTimer;
export function toast(text) {
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 1800);
}

// 会話。タップするたびに次へ進む
export async function say(lines, speaker = '') {
  for (const line of [lines].flat()) {
    await new Promise((resolve) => {
      const box = el('div', { className: 'message' });
      if (speaker) box.append(el('b', { textContent: speaker }));
      box.append(line);
      const shade = el('div', { className: 'shade talk' }, box);
      const opened = performance.now();
      shade.addEventListener('click', () => {
        if (performance.now() - opened < 120) return; // 連打での読み飛ばしを防ぐ
        shade.remove(); resolve();
      });
      $('overlay').append(shade);
    });
  }
}

// 選択メニュー。選んだ value を返し、もどるなら null。
// options: {label, note, value, disabled}
export function menu(title, options, { body = '', back = 'もどる', top = false } = {}) {
  return new Promise((resolve) => {
    const shade = el('div', { className: top ? 'shade top' : 'shade' });
    const close = (value) => { shade.remove(); resolve(value); };
    const panel = el('div', { className: 'panel' }, el('h2', { textContent: title }));
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', title);
    if (body) panel.append(body instanceof Node ? body : el('div', { className: 'body', textContent: body }));
    const list = el('div', { className: 'options' });
    for (const o of options) {
      const b = el('button', { type: 'button', disabled: !!o.disabled }, o.label);
      if (o.note) b.append(el('small', { textContent: o.note }));
      b.addEventListener('click', () => (o.action ? o.action() : close(o.value)));
      list.append(b);
    }
    if (options.length) panel.append(list);
    if (back) {
      const b = el('button', { type: 'button', className: 'quiet', textContent: back });
      b.addEventListener('click', () => close(null));
      panel.append(b);
    }
    shade.append(panel);
    $('overlay').append(shade);
  });
}

export const confirm = async (title, body, yes = 'はい', no = 'いいえ') =>
  (await menu(title, [{ label: yes, value: true }], { body, back: no })) === true;

// 名前・Lv・HP・MP・お金の表示。v で戦闘中の途中経過を上書きできる
export function drawStatus(node, s, v = s) {
  const st = stats(s);
  const cell = (label, value, cls = '') => {
    const d = el('div', { className: cls }, el('span', { textContent: label }), el('span', { textContent: value }));
    return d;
  };
  node.replaceChildren(
    cell(s.name, `Lv ${s.lv}`),
    cell('HP', `${v.hp}/${st.maxHp}`, v.hp <= st.maxHp * 0.3 ? 'low' : ''),
    v.poison ? cell('状態', '毒', 'poison') : cell('ルクス', String(s.gold)),
    cell('MP', `${v.mp}/${st.maxMp}`),
  );
}
