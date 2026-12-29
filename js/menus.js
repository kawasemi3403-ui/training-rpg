// 店、移動中のメニュー、セーブ文字列の画面。
import { ARMORS, ITEMS, JOBS, SKILLS, WEAPONS } from './data.js';
import { MAPS } from './maps.js';
import * as R from './rules.js';
import { exportCode, importCode, load, save } from './save.js';
import { confirm, el, menu, say, toast } from './ui.js';

const gearOf = (id) => WEAPONS[id] ?? ARMORS[id];
const signed = (n) => (n > 0 ? `+${n}` : n === 0 ? '±0' : String(n));
function gearNote(s, id) {
  const isWeapon = !!WEAPONS[id];
  const now = R.stats(s);
  const next = isWeapon ? R.stats(s, id) : R.stats(s, s.weapon, id);
  const k = isWeapon ? 'atk' : 'def';
  return `${isWeapon ? '攻撃力' : '防御力'} ${now[k]} → ${next[k]}（${signed(next[k] - now[k])}）`;
}

export function saveNow(s, quiet = false) {
  const ok = save(s);
  if (!ok) toast('セーブできませんでした。書き出しで保管してください。');
  else if (!quiet) toast('セーブしました');
  return ok;
}

export async function inn(s, onChange) {
  const price = R.innPrice(s);
  const ok = await confirm('宿屋「ほしあかり」', `ひと晩 ${price}ルクスです。休んでいかれますか？\n所持金 ${s.gold}ルクス`, '泊まる', 'やめる');
  if (!ok) return;
  if (!R.stayInn(s)) { await say('ルクスが 足りないようです。', '宿の主人'); return; }
  onChange();
  await say('ぐっすり眠って、体力と魔力が 全回復した。');
  saveNow(s);
}

export async function gearShop(s, onChange) {
  for (;;) {
    const id = await menu('装備屋「つちおと」', [...Object.keys(WEAPONS), ...Object.keys(ARMORS)]
      .filter((k) => gearOf(k).price > 0)
      .map((k) => {
        const own = s.gear.includes(k);
        const on = s.weapon === k || s.armor === k;
        return { label: `${gearOf(k).name}　${on ? '装備中' : own ? '購入ずみ' : `${gearOf(k).price}ルクス`}`, note: gearNote(s, k), value: k, disabled: own || s.gold < gearOf(k).price };
      }), { body: `所持金 ${s.gold}ルクス` });
    if (!id) return;
    if (!await confirm(gearOf(id).name, `${gearOf(id).price}ルクスで 買いますか？\n${gearNote(s, id)}`, '買う', 'やめる')) continue;
    R.buyGear(s, id);
    onChange();
    if (await confirm(gearOf(id).name, 'すぐに 装備しますか？', '装備する', 'あとで')) { R.equip(s, id); toast('装備しました'); }
  }
}

export async function itemShop(s, onChange) {
  for (;;) {
    const id = await menu('道具屋「こもれび」', Object.entries(ITEMS).map(([k, it]) => ({
      label: `${it.name}　${it.price}ルクス`, note: `${it.desc}　所持 ${s.items[k]}`, value: k, disabled: s.gold < it.price || s.items[k] >= 99,
    })), { body: `所持金 ${s.gold}ルクス` });
    if (!id) return;
    if (R.buyItem(s, id)) { onChange(); toast(`${ITEMS[id].name}を 買いました`); }
  }
}

async function statusMenu(s) {
  const st = R.stats(s);
  const next = R.expToNext(s);
  await menu('強さ', [], { body: [
    `${s.name}（${JOBS[s.job].name}）　レベル ${s.lv}`,
    `HP ${s.hp}/${st.maxHp}　MP ${s.mp}/${st.maxMp}`,
    `攻撃力 ${st.atk}　防御力 ${st.def}`,
    `経験値 ${s.exp}　${next === null ? '最高レベル' : `次まで ${next}`}`,
    `所持金 ${s.gold}ルクス`,
    `武器 ${WEAPONS[s.weapon].name}`, `防具 ${ARMORS[s.armor].name}`,
    s.poison ? '状態 毒' : '',
  ].join('\n').trim() });
}

async function itemMenu(s, onChange) {
  for (;;) {
    const own = Object.keys(ITEMS).filter((k) => s.items[k] > 0);
    const id = await menu('道具', own.map((k) => ({
      label: `${ITEMS[k].name}　×${s.items[k]}`, note: R.itemProblem(s, k) ?? ITEMS[k].desc, value: k, disabled: !!R.itemProblem(s, k),
    })), { body: own.length ? `HP ${s.hp}/${R.stats(s).maxHp}　MP ${s.mp}/${R.stats(s).maxMp}` : '何も もっていない。' });
    if (!id) return;
    toast(R.useItem(s, id));
    onChange();
  }
}

async function skillMenu(s, onChange) {
  for (;;) {
    const id = await menu('特技', R.skillsOf(s).map((k) => ({
      label: `${SKILLS[k].name}　MP ${SKILLS[k].mp}`,
      note: SKILLS[k].field ? R.skillProblem(s, k) ?? SKILLS[k].desc : `${SKILLS[k].desc}（戦闘用）`,
      value: k, disabled: !SKILLS[k].field || !!R.skillProblem(s, k),
    })), { body: `HP ${s.hp}/${R.stats(s).maxHp}　MP ${s.mp}/${R.stats(s).maxMp}` });
    if (!id) return;
    toast(`HPが ${R.castHeal(s, id)} 回復した。`);
    onChange();
  }
}

async function equipMenu(s, onChange) {
  for (;;) {
    const id = await menu('装備', [...s.gear].sort().reverse().map((k) => {
      const on = s.weapon === k || s.armor === k;
      return { label: `${gearOf(k).name}${on ? '　装備中' : ''}`, note: gearNote(s, k), value: k, disabled: on };
    }));
    if (!id) return;
    R.equip(s, id);
    onChange();
  }
}

export async function exportMenu(s) {
  const area = el('textarea', { readOnly: true, value: exportCode(s) });
  area.setAttribute('aria-label', 'セーブ文字列');
  const note = el('p', { className: 'note', textContent: '現在の状態です。コピーして、メモアプリなどに保管してください。' });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(area.value);
      note.textContent = 'コピーしました。メモアプリなどに貼り付けて保管してください。';
    } catch {
      area.focus();
      area.setSelectionRange(0, area.value.length);
      note.textContent = '自動でコピーできませんでした。選択された文字列を長押しして「コピー」を選んでください。';
    }
  };
  await menu('セーブの書き出し', [{ label: 'コピー', action: copy }], { body: el('div', { className: 'stack' }, note, area), top: true });
}

// 検証と確認が済み、保存に成功したときだけ新しい状態を返す
export async function importMenu() {
  const area = el('textarea', { placeholder: 'TRPG1. から始まる文字列', autocomplete: 'off', spellcheck: false });
  area.setAttribute('autocapitalize', 'off');
  area.setAttribute('aria-label', '読み込むセーブ文字列');
  const note = el('p', { className: 'note', textContent: '書き出した文字列を、下の欄に貼り付けてください。' });
  note.setAttribute('role', 'status');
  const body = el('div', { className: 'stack' }, note, area);
  for (;;) {
    const ok = await menu('セーブの読み込み', [{ label: '内容を確認する', value: true }], { body, top: true });
    if (!ok) return null;
    const { state, error } = importCode(area.value);
    if (error) { note.textContent = `${error} いまのセーブは そのままです。`; continue; }
    const current = load();
    const warn = current.status === 'none' ? '' : '\n\nいまのセーブデータは 上書きされます。';
    if (!await confirm('この内容を読み込みますか？', `${state.name}（${JOBS[state.job].name}）　レベル ${state.lv}\n場所 ${MAPS[state.map].name}\n所持金 ${state.gold}ルクス${warn}`, '読み込む', 'やめる')) {
      note.textContent = '読み込みを やめました。いまのセーブは そのままです。';
      continue;
    }
    if (!save(state)) { note.textContent = '保存できなかったため、読み込みを中止しました。'; continue; }
    return state;
  }
}

// {load: 状態} か {title: true} を返すと、呼び出し側が画面を切り替える
export async function mainMenu(s, onChange) {
  for (;;) {
    const pick = await menu('メニュー', [
      { label: '強さ', value: 'status' }, { label: '道具', value: 'item' },
      { label: '特技', value: 'skill' }, { label: '装備', value: 'equip' },
      { label: 'セーブ', value: 'save' },
      { label: 'セーブの書き出し', value: 'export' }, { label: 'セーブの読み込み', value: 'import' },
      { label: 'タイトルへ', value: 'title' },
    ], { back: 'とじる' });
    if (!pick) return null;
    if (pick === 'status') await statusMenu(s);
    if (pick === 'item') await itemMenu(s, onChange);
    if (pick === 'skill') await skillMenu(s, onChange);
    if (pick === 'equip') await equipMenu(s, onChange);
    if (pick === 'save') saveNow(s);
    if (pick === 'export') await exportMenu(s);
    if (pick === 'import') { const state = await importMenu(); if (state) return { load: state }; }
    if (pick === 'title' && await confirm('タイトルへ', 'セーブしていない進み具合は 失われます。', 'タイトルへもどる', 'やめる')) return { title: true };
  }
}
