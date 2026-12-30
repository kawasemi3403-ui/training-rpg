// 店、移動中のメニュー、セーブ文字列の画面。
import { JOBS } from './data/jobs.js';
import { ELEMENTS, KINDS, SKILLS, STATUSES } from './data/skills.js';
import { GEAR, SLOTS, STAT_NAMES } from './data/gear.js';
import { ITEMS, ITEM_MAX } from './data/items.js';
import { ENEMIES } from './data/enemies.js';
import { MAPS } from './maps.js';
import * as P from './party.js';
import { affinityLabel } from './combat.js';
import { exportCode, importCode, load, save } from './save.js';
import { confirm, el, menu, say, toast } from './ui.js';
import { foeSprite } from './sprites.js';
import { playSe, setAudio } from './audio.js';
import { settings } from './settings.js';

const signed = (n) => (n > 0 ? `+${n}` : String(n));
// 能力の変化。変わらない項目は省く
function diffText(before, after, keys = P.STAT_KEYS, gap = '　') {
  const names = { ...STAT_NAMES, maxHp: '最大HP', maxMp: '最大MP' };
  return keys.filter((k) => before[k] !== after[k])
    .map((k) => `${names[k]} ${before[k]}→${after[k]}（${signed(after[k] - before[k])}）`).join(gap) || '能力は 変わらない';
}
const gearText = (id) => Object.entries(GEAR[id].stats).map(([k, v]) => `${STAT_NAMES[k]}${signed(v)}`).join('　') + (GEAR[id].el ? `　${ELEMENTS[GEAR[id].el]}属性` : '');

export function saveNow(s, quiet = false) {
  const ok = save(s);
  if (!ok) { toast('セーブできませんでした。書き出しで保管してください。'); playSe('bad'); } else if (!quiet) { toast('セーブしました'); playSe('save'); }
  return ok;
}
// 前の版から引き継いだときの案内
export const oldNews = (s) => [
  '前の版の セーブを 引き継いだ。\nレベルも 持ち物も そのままだ。\n元のセーブは 控えとして 残してある。',
  ...(s.party.length > 1 ? ['元衛兵の ブラムが 仲間に加わった！'] : []),
  'メニューの「職業」で、いつでも\n職業を 変えられるように なった。',
];

// 人を選ぶ。1人なら選ばずに返す。problem(m) が理由を返す人は選べない
async function pickMember(s, title, { problem = () => null, note = () => '', body = '', always = false } = {}) {
  if (s.party.length === 1 && !always) return s.party[0];
  const i = await menu(title, s.party.map((m, k) => {
    const why = problem(m);
    return { label: `${P.nameOf(s, m)}（${P.roleName(m)}）　Lv${m.lv}`, note: why ?? note(m), value: k, disabled: !!why };
  }), { body });
  return i === null ? null : s.party[i];
}
const vitals = (m) => { const st = P.stats(m); return `HP ${m.hp}/${st.maxHp}　MP ${m.mp}/${st.maxMp}${m.hp <= 0 ? '　戦闘不能' : m.poison ? '　毒' : ''}`; };

// ---- 店 ----
export async function inn(s, onChange) {
  const price = P.innPrice(s);
  const ok = await confirm(`宿屋「${MAPS[s.map].shop.inn}」`, `ひと晩 ${price}ルクスです。休んでいかれますか？\n所持金 ${s.gold}ルクス`, '泊まる', 'やめる');
  if (!ok) return;
  if (!P.stayInn(s)) { await say({ text: 'ルクスが 足りないようです。', se: 'bad' }, '宿の主人'); return; }
  onChange();
  await say({ text: 'ぐっすり眠って、みんなの体力と魔力が\n全回復した。', se: 'rest' });
  saveNow(s);
}

// 誰が装備できるかと、付けたときの変化を人ごとに並べる
function shopNote(s, id) {
  const lines = [`${gearText(id)}　装備：${P.gearWho(id)}`];
  for (const m of s.party) {
    if (P.gearProblem(m, id)) {
      const jobs = P.isHero(m) ? P.gearJobs(s, id) : [];
      lines.push(`${P.nameOf(s, m)}：${jobs.length ? `${jobs.map((j) => JOBS[j].name).join('・')}になれば 装備できる` : '装備できない'}`);
    } else if (m.equip[GEAR[id].slot] === id) lines.push(`${P.nameOf(s, m)}：装備中`);
    else lines.push(`${P.nameOf(s, m)}：${diffText(P.stats(m), P.statsWith(m, id))}`);
  }
  return lines.join('\n');
}
export async function gearShop(s, onChange) {
  const { gear: stock, gearName } = MAPS[s.map].shop;
  for (;;) {
    const slot = await menu(`装備屋「${gearName}」`, Object.entries(SLOTS).map(([k, name]) => ({ label: name, value: k })), { body: `所持金 ${s.gold}ルクス` });
    if (!slot) return;
    for (;;) {
      const id = await menu(SLOTS[slot], stock.filter((k) => GEAR[k].slot === slot).map((k) => {
        const why = P.buyGearProblem(s, k);
        const own = P.ownedGear(s, k);
        return { label: `${GEAR[k].name}　${GEAR[k].price}ルクス${own ? `　所持${own}` : ''}`, note: shopNote(s, k) + (why ? `\n※${why}` : ''), value: k, disabled: !!why };
      }), { body: `所持金 ${s.gold}ルクス` });
      if (!id) break;
      if (!await confirm(GEAR[id].name, `${GEAR[id].price}ルクスで 買いますか？\n${shopNote(s, id)}`, '買う', 'やめる')) continue;
      P.buyGear(s, id);
      playSe('buy');
      onChange();
      if (s.party.every((m) => P.gearProblem(m, id))) { toast('持ち物に入れました'); continue; }
      const m = await pickMember(s, 'すぐに 装備しますか？', {
        always: true, problem: (k) => P.gearProblem(k, id), note: (k) => diffText(P.stats(k), P.statsWith(k, id)),
      });
      if (m) { P.equip(s, m, id); onChange(); playSe('equip'); toast('装備しました'); }
    }
  }
}

export async function itemShop(s, onChange) {
  const { items: stock, itemName } = MAPS[s.map].shop;
  for (;;) {
    const id = await menu(`道具屋「${itemName}」`, stock.map((k) => ({
      label: `${ITEMS[k].name}　${ITEMS[k].price}ルクス`, note: `${ITEMS[k].desc}　所持 ${s.items[k]}`, value: k, disabled: s.gold < ITEMS[k].price || s.items[k] >= ITEM_MAX,
    })), { body: `所持金 ${s.gold}ルクス` });
    if (!id) return;
    if (P.buyItem(s, id)) { onChange(); playSe('buy'); toast(`${ITEMS[id].name}を 買いました`); }
  }
}

// ---- メニュー ----
async function statusMenu(s) {
  for (;;) {
    const m = await pickMember(s, '強さ', { note: vitals });
    if (!m) return;
    const st = P.stats(m);
    const next = P.expToNext(m);
    await menu('強さ', [], { body: [
      `${P.nameOf(s, m)}（${P.roleName(m)}）　レベル ${m.lv}`, vitals(m),
      `攻撃 ${st.atk}　防御 ${st.def}　魔力 ${st.mag}　素早さ ${st.spd}`,
      `経験値 ${m.exp}　${next === null ? '最高レベル' : `次まで ${next}`}`,
      ...(P.isHero(m) ? [`職業レベル ${P.jobLevel(m)}　${P.jpToNext(m) === null ? '習得ずみ' : `次まで ${P.jpToNext(m)}`}`] : []),
      ...Object.entries(SLOTS).map(([k, name]) => `${name} ${GEAR[m.equip[k]]?.name ?? 'なし'}`),
      `特技 ${P.skillsOf(m).map((k) => SKILLS[k].name).join('・')}`,
      `所持金 ${s.gold}ルクス`,
    ].join('\n') });
    if (s.party.length === 1) return;
  }
}

async function itemMenu(s, onChange) {
  for (;;) {
    const own = Object.keys(ITEMS).filter((k) => s.items[k] > 0);
    const id = await menu('道具', own.map((k) => {
      const why = ITEMS[k].damage ? `${ITEMS[k].desc}（戦闘用）` : P.itemProblem(s, k);
      return { label: `${ITEMS[k].name}　×${s.items[k]}`, note: why ?? ITEMS[k].desc, value: k, disabled: !!why };
    }), { body: own.length ? '' : '何も もっていない。' });
    if (!id) return;
    const all = ITEMS[id].target === 'allies';
    const m = all ? null : await pickMember(s, `${ITEMS[id].name}を だれに？`, { problem: (k) => P.itemProblem(s, id, k), note: vitals });
    if (!all && !m) continue;
    toast(P.useItem(s, id, m).map((r) => r.text).join('\n'));
    playSe(ITEMS[id].target === 'fallen' ? 'revive' : 'heal');
    onChange();
  }
}

async function skillMenu(s, onChange) {
  for (;;) {
    const m = await pickMember(s, 'だれの 特技？', { note: vitals });
    if (!m) return;
    for (;;) {
      const id = await menu(`${P.nameOf(s, m)}の 特技`, P.skillsOf(m).map((k) => {
        const sk = SKILLS[k];
        const why = !sk.field ? `${sk.desc}（戦闘用）` : m.hp <= 0 ? '戦闘不能だ。' : P.skillProblem(s, m, k);
        return { label: `${sk.name}　MP ${sk.mp}`, note: why ?? sk.desc, value: k, disabled: !!why };
      }), { body: vitals(m) });
      if (!id) break;
      const all = SKILLS[id].target === 'allies';
      const t = all ? null : await pickMember(s, `${SKILLS[id].name}を だれに？`, { problem: (k) => P.skillProblem(s, m, id, k), note: vitals });
      if (!all && !t) continue;
      toast(P.castSupport(s, m, id, t).map((r) => r.text).join('\n'));
      playSe(SKILLS[id].type === 'revive' ? 'revive' : 'heal');
      onChange();
    }
    if (s.party.length === 1) return;
  }
}

async function slotMenu(s, m, slot, onChange) {
  const own = Object.keys(s.gear).filter((k) => GEAR[k].slot === slot)
    .sort((a, b) => !!P.gearProblem(m, a) - !!P.gearProblem(m, b) || P.gearScore(m, b) - P.gearScore(m, a));
  const now = m.equip[slot];
  const id = await menu(`${P.nameOf(s, m)}の ${SLOTS[slot]}`, [
    ...own.map((k) => {
      const why = P.gearProblem(m, k);
      return { label: `${GEAR[k].name}　×${s.gear[k]}`, note: `${why ?? diffText(P.stats(m), P.statsWith(m, k))}\n装備：${P.gearWho(k)}`, value: k, disabled: !!why };
    }),
    ...(now ? [{ label: 'はずす', note: diffText(P.stats(m), P.stats(m, { ...m.equip, [slot]: null })), value: 'off' }] : []),
  ], { body: `いま ${now ? `${GEAR[now].name}（${gearText(now)}）` : 'なし'}${own.length ? '' : '\n付け替えられる物は ありません。'}` });
  if (!id) return;
  if (id === 'off') P.unequip(s, m, slot); else P.equip(s, m, id);
  playSe('equip');
  onChange();
}
async function equipMenu(s, onChange) {
  for (;;) {
    const m = await pickMember(s, 'だれの 装備？', { note: (k) => Object.keys(SLOTS).map((x) => GEAR[k.equip[x]]?.name ?? 'なし').join('・') });
    if (!m) return;
    for (;;) {
      const st = P.stats(m);
      const slot = await menu(`${P.nameOf(s, m)}の 装備`, [
        ...Object.entries(SLOTS).map(([k, name]) => ({ label: `${name}　${GEAR[m.equip[k]]?.name ?? 'なし'}`, value: k })),
        { label: 'おすすめ装備', note: '持っている物から 役割に合う物を選ぶ', value: 'best' },
      ], { body: `攻撃 ${st.atk}　防御 ${st.def}　魔力 ${st.mag}　素早さ ${st.spd}` });
      if (!slot) break;
      if (slot === 'best') { toast(P.equipBest(s, m) ? '装備を 整えました' : 'いまの装備が いちばんです'); playSe('equip'); onChange(); } else await slotMenu(s, m, slot, onChange);
    }
    if (s.party.length === 1) return;
  }
}

async function subMenu(m) {
  const now = m.jobs[m.job].sub;
  const id = await menu('ほかの職業の特技', [
    ...P.subChoices(m).map(({ job, id: k }) => ({ label: `${SKILLS[k].name}　MP ${SKILLS[k].mp}${k === now ? '　付け替え中' : ''}`, note: `${JOBS[job].name}　${SKILLS[k].desc}`, value: k, disabled: k === now })),
    ...(now ? [{ label: 'はずす', value: 'off' }] : []),
  ], { body: `${JOBS[m.job].name}のときに使う特技を 1つだけ選べます。` });
  if (id) { P.setSub(m, id === 'off' ? null : id); toast(id === 'off' ? '特技を はずしました' : `「${SKILLS[id].name}」を 付けました`); }
}
async function jobMenu(s, onChange) {
  const m = P.heroOf(s);
  for (;;) {
    const { sub } = m.jobs[m.job];
    const job = await menu('職業', [
      ...Object.keys(m.jobs).map((j) => ({
        label: `${JOBS[j].name}　職業Lv${P.jobLevel(m, j)}${j === m.job ? '　いまの職業' : ''}`,
        note: `${JOBS[j].desc}\n${P.jpToNext(m, j) === null ? 'すべての特技を 覚えた' : `次の職業レベルまで 熟練度 ${P.jpToNext(m, j)}`}`, value: j, disabled: j === m.job,
      })),
      { label: `付け替え特技　${sub ? SKILLS[sub].name : 'なし'}`, note: 'ほかの職業で覚えた特技を 1つ使う', value: 'sub' },
    ], { body: 'レベルは 全職業で共通です。' });
    if (!job) return;
    if (job === 'sub') { await subMenu(m); continue; }
    const { m: next, removed } = P.previewJob(s, job);
    const body = [
      diffText(P.stats(m), P.stats(next), ['maxHp', 'maxMp', ...P.STAT_KEYS], '\n'),
      `特技 ${P.skillsOf(next).map((k) => SKILLS[k].name).join('・')}`,
      removed.length ? `外れる装備 ${removed.map((k) => GEAR[k].name).join('・')}` : '外れる装備は ありません',
    ].join('\n');
    if (!await confirm(`${JOBS[job].name}に なりますか？`, body, '職業を変える', 'やめる')) continue;
    P.changeJob(s, job);
    playSe('equip');
    onChange();
    toast(`${JOBS[job].name}に なりました`);
    const trial = structuredClone(s);
    if (P.equipBest(trial, P.heroOf(trial))
      && await confirm('おすすめ装備', `${removed.length ? `${removed.map((k) => GEAR[k].name).join('・')}を はずしました。\n` : ''}持っている物から 装備を整えますか？\n${diffText(P.stats(m), P.stats(P.heroOf(trial)))}`, '整える', 'このまま')) {
      P.equipBest(s, m);
      onChange();
    }
  }
}

// ---- 図鑑 ----
function dexBody(s, id) {
  const { known, kills } = s.dex[id];
  const art = foeSprite(id);
  const c = el('canvas', { className: 'pixel dex-art', width: art.width, height: art.height });
  c.getContext('2d').drawImage(art, 0, 0);
  const row = (k, name, status) => {
    const v = ENEMIES[id].aff[k] ?? 1;
    const text = !known.includes(k) ? '？' : status ? (v === 0 ? '無効' : v < 1 ? 'かかりにくい' : 'かかる') : affinityLabel(v) || 'ふつう';
    return el('div', { className: known.includes(k) && v !== 1 ? (v > 1 ? 'good' : 'bad') : '' }, el('span', { textContent: name }), el('span', { textContent: text }));
  };
  return el('div', { className: 'body' }, c, `しずめた数 ${kills}`,
    el('div', { className: 'dex' }, ...Object.entries({ ...KINDS, ...ELEMENTS }).map(([k, n]) => row(k, n, false)), ...Object.entries(STATUSES).map(([k, n]) => row(k, n, true))),
    el('p', { className: 'note', textContent: '？は、その攻撃を当てるか「見きわめる」で わかります。' }));
}
async function dexMenu(s) {
  for (;;) {
    const seen = Object.keys(ENEMIES).filter((k) => s.dex[k]);
    const id = await menu('敵の図鑑', seen.map((k) => {
      const weak = s.dex[k].known.filter((t) => ENEMIES[k].aff[t] > 1).map((t) => ({ ...KINDS, ...ELEMENTS })[t]);
      return { label: ENEMIES[k].name, note: weak.length ? `弱点 ${weak.join('・')}` : `判明 ${s.dex[k].known.length}/${Object.keys({ ...KINDS, ...ELEMENTS, ...STATUSES }).length}`, value: k };
    }), { body: `出会った敵 ${seen.length}/${Object.keys(ENEMIES).length}` });
    if (!id) return;
    await menu(ENEMIES[id].name, [], { body: dexBody(s, id) });
  }
}

// ---- セーブ文字列 ----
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
  const area = el('textarea', { placeholder: 'TRPG2. か TRPG1. から始まる文字列', autocomplete: 'off', spellcheck: false });
  area.setAttribute('autocapitalize', 'off');
  area.setAttribute('aria-label', '読み込むセーブ文字列');
  const note = el('p', { className: 'note', textContent: '書き出した文字列を、下の欄に貼り付けてください。前の版の文字列も使えます。' });
  note.setAttribute('role', 'status');
  const body = el('div', { className: 'stack' }, note, area);
  for (;;) {
    const ok = await menu('セーブの読み込み', [{ label: '内容を確認する', value: true }], { body, top: true });
    if (!ok) return null;
    const { state, error, migrated } = importCode(area.value);
    if (error) { note.textContent = `${error} いまのセーブは そのままです。`; continue; }
    const current = load();
    const warn = current.status === 'none' ? '' : '\n\nいまのセーブデータは 上書きされます。';
    const lead = P.heroOf(state);
    const who = `${state.name}（${P.roleName(lead)}）　レベル ${lead.lv}${state.party.length > 1 ? `　仲間 ${state.party.length - 1}人` : ''}`;
    if (!await confirm('この内容を読み込みますか？', `${who}\n場所 ${MAPS[state.map].name}\n所持金 ${state.gold}ルクス${warn}`, '読み込む', 'やめる')) {
      note.textContent = '読み込みを やめました。いまのセーブは そのままです。';
      continue;
    }
    if (!save(state)) { note.textContent = '保存できなかったため、読み込みを中止しました。'; continue; }
    if (migrated) await say(oldNews(state));
    return state;
  }
}

// ---- 設定 ----
// 音の設定は端末ごとに保存し、セーブデータには含めない
export async function soundMenu() {
  for (;;) {
    const row = (key, name) => ({ label: `${name}　${settings[key] ? 'ON' : 'OFF'}`, note: settings[key] ? 'タップで 消す' : 'タップで 鳴らす', value: key });
    const key = await menu('音の設定', [row('music', '音楽'), row('se', '効果音')], {
      body: '音が出ないときは、iPhoneの音量と\n消音モードも 確かめてください。',
    });
    if (!key) return;
    setAudio(key, !settings[key]);
    if (key === 'se') playSe('ok');
  }
}

// {load: 状態} か {title: true} を返すと、呼び出し側が画面を切り替える
export async function mainMenu(s, onChange) {
  for (;;) {
    const pick = await menu('メニュー', [
      { label: '強さ', value: 'status' }, { label: '道具', value: 'item' },
      { label: '特技', value: 'skill' }, { label: '装備', value: 'equip' },
      { label: '職業', value: 'job' }, { label: '敵の図鑑', value: 'dex' },
      { label: 'セーブ', value: 'save' }, { label: '音の設定', value: 'sound' },
      { label: 'セーブの書き出し', value: 'export' }, { label: 'セーブの読み込み', value: 'import' },
      { label: 'タイトルへ', value: 'title' },
    ], { back: 'とじる' });
    if (!pick) return null;
    if (pick === 'status') await statusMenu(s);
    if (pick === 'item') await itemMenu(s, onChange);
    if (pick === 'skill') await skillMenu(s, onChange);
    if (pick === 'equip') await equipMenu(s, onChange);
    if (pick === 'job') await jobMenu(s, onChange);
    if (pick === 'dex') await dexMenu(s);
    if (pick === 'save') saveNow(s);
    if (pick === 'sound') await soundMenu();
    if (pick === 'export') await exportMenu(s);
    if (pick === 'import') { const state = await importMenu(); if (state) return { load: state }; }
    if (pick === 'title' && await confirm('タイトルへ', 'セーブしていない進み具合は 失われます。', 'タイトルへもどる', 'やめる')) return { title: true };
  }
}
