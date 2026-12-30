// 戦闘の計算。画面に依存せず、乱数は引数で受け取る。
//
// 使い方: createBattle → nextActor が返した番の人に対して、味方なら act、敵なら foeAct を呼ぶ。
// どちらも {events}（表示用の経過）を返す。act は使えない行動なら {error} を返し、番を消費しない。
import { ENEMIES } from './data/enemies.js';
import { ELEMENTS, KINDS, SKILLS, STATUSES } from './data/skills.js';
import { GEAR } from './data/gear.js';
import { ITEMS } from './data/items.js';
import {
  addGold, castSupport, gainExp, gainJp, heroOf, itemProblem, nameOf, skillProblem, skillsOf, stats, useItem,
} from './party.js';

const vary = (n, rng) => n * (0.9 + rng() * 0.2);
// 倍率をかける前の物理ダメージ
export const physBase = (atk, def) => Math.max(1, atk - def / 2);
export const CRIT_RATE = 0.05;
export const FOE_MAX = 4;

// ---- 相性 ----
const factor = (foeId, key) => (key ? ENEMIES[foeId].aff[key] ?? 1 : 1);
export const affinity = (foeId, kind, el) => factor(foeId, kind) * factor(foeId, el);
export function affinityLabel(m) {
  if (m === 0) return '効かない';
  if (m <= 0.25) return 'ほとんど効かない';
  if (m < 1) return '耐性';
  return m > 1 ? '弱点！' : '';
}
// 無効なら0、それ以外は最低1
export const finalDamage = (raw, mult) => (mult === 0 ? 0 : Math.max(1, Math.round(raw * mult)));

function learn(s, foeId, keys) {
  const e = s.dex[foeId];
  for (const k of keys) if (k && !e.known.includes(k)) e.known.push(k);
}
// その行動の種別と属性。攻撃でなければ null
export function attackType(m, action) {
  if (action.type === 'attack') return { kind: 'phys', el: GEAR[m.equip.weapon]?.el };
  if (action.type === 'item') return ITEMS[action.id].damage ? ITEMS[action.id] : null;
  const sk = SKILLS[action.id];
  if (sk?.type === 'magic') return { kind: 'magic', el: sk.el };
  return sk?.type === 'phys' ? { kind: 'phys', el: sk.el ?? GEAR[m.equip.weapon]?.el } : null;
}
// 図鑑で判明している範囲だけで相性の表示を返す。未判明なら '？'
export function knownLabel(s, foeId, { kind, el }) {
  const known = s.dex[foeId]?.known ?? [];
  if (known.includes(kind) && factor(foeId, kind) === 0) return '効かない';
  if (!known.includes(kind) || (el && !known.includes(el))) return '？';
  return affinityLabel(affinity(foeId, kind, el)) || 'ふつう';
}

// ---- 進行 ----
export function createBattle(s, foeIds) {
  const count = {};
  for (const id of foeIds) count[id] = (count[id] ?? 0) + 1;
  const used = {};
  const foes = foeIds.map((id) => {
    const e = ENEMIES[id];
    used[id] = (used[id] ?? 0) + 1;
    s.dex[id] ??= { kills: 0, known: [] };
    return {
      id, name: e.name + (count[id] > 1 ? 'ＡＢＣＤ'[used[id] - 1] : ''),
      hp: e.hp, maxHp: e.hp, atk: e.atk, def: e.def, mag: e.mag, spd: e.spd,
      poison: false, frozen: false, crushed: false, dulled: false, charging: false, enraged: false, turn: 0,
    };
  });
  return {
    foes, boss: foeIds.some((id) => ENEMIES[id].boss),
    guards: s.party.map(() => ({ brace: false, cover: null, taunt: 0 })),
    wall: 0, round: 0, runTries: 0, queue: [], result: null,
  };
}
const alive = (list) => list.filter((u) => u.hp > 0);
export const livingFoes = (b) => alive(b.foes);

// 次に動く人を返す。{side: 'ally' | 'foe', i}
export function nextActor(s, b, rng) {
  while (!b.result) {
    if (!b.queue.length) {
      b.round++;
      if (b.round > 1 && b.wall > 0) b.wall--;
      const all = [
        ...s.party.map((m, i) => ({ side: 'ally', i, spd: stats(m).spd })),
        ...b.foes.map((f, i) => ({ side: 'foe', i, spd: f.spd })),
      ];
      for (const u of all) u.order = u.spd * (0.85 + rng() * 0.3);
      b.queue = all.sort((x, y) => y.order - x.order).map(({ side, i }) => ({ side, i }));
    }
    const u = b.queue.shift();
    if ((u.side === 'ally' ? s.party : b.foes)[u.i].hp > 0) return u;
  }
  return null;
}

// 表示用の経過。その時点の全員の状態を一緒に記録する。
// fx: 動き / el: 属性 / crit: 会心 / revive: 復活 / se: 効果音の指定（どれも演出だけに使う）
function recorder(s, b) {
  const events = [];
  const log = (text, extra = {}) => events.push({
    text, ...extra,
    party: s.party.map(({ hp, mp, poison }) => ({ hp, mp, poison })),
    foes: b.foes.map(({ hp, poison, frozen }) => ({ hp, poison, frozen })),
  });
  return { events, log };
}
const pickTarget = (list, i) => (list[i]?.hp > 0 ? list[i] : alive(list)[0]);

// 使えない理由。使えるなら null
export function actionProblem(s, b, i, action) {
  const m = s.party[i];
  const t = Number.isInteger(action.target) ? s.party[action.target] : null;
  if (action.type === 'attack' || action.type === 'run') return null;
  if (action.type === 'skill') {
    if (!skillsOf(m).includes(action.id)) return '使えない特技だ。';
    if (action.id === 'cover' && t === m) return '自分は かばえない。';
    const own = ['ally', 'fallen'].includes(SKILLS[action.id].target);
    return skillProblem(s, m, action.id, own ? t : null);
  }
  const own = ['ally', 'fallen'].includes(ITEMS[action.id].target);
  return itemProblem(s, action.id, own ? t : null);
}

// 味方の行動。action: {type: attack | skill | item | run, id, target: 対象の番号}
export function act(s, b, i, action, rng) {
  if (b.result) return { error: '戦闘は 終わっている。' };
  const m = s.party[i];
  const problem = actionProblem(s, b, i, action);
  if (problem) return { error: problem };
  const { events, log } = recorder(s, b);
  const name = nameOf(s, m);
  const guard = b.guards[i];
  guard.brace = false; guard.cover = null;
  if (guard.taunt > 0) guard.taunt--;
  const st = stats(m);

  const damage = (f, raw, type, crit = false) => {
    const mult = affinity(f.id, type.kind, type.el);
    const n = finalDamage(raw, mult);
    const tag = affinityLabel(mult);
    learn(s, f.id, [type.kind, type.el]);
    f.hp = Math.max(0, f.hp - n);
    log(n ? `${f.name}に ${n} のダメージ！${tag && `（${tag}）`}` : `${f.name}には 効かない！`,
      { fx: type.kind === 'magic' ? 'magic' : 'hit', side: 'foe', i: b.foes.indexOf(f), n, tag, el: type.el, crit });
    if (f.hp <= 0) log(`${f.name}を しずめた！`, { fx: 'defeat', side: 'foe', i: b.foes.indexOf(f) });
  };
  const strike = (f, rate, type) => {
    if (rng() < CRIT_RATE) { log('渾身の一撃！'); damage(f, vary(st.atk * rate * 1.5, rng), type, true); }
    else damage(f, vary(physBase(st.atk * rate, f.def), rng), type);
  };
  const afflict = (f, [key, chance]) => {
    if (f.hp <= 0) return;
    const mult = factor(f.id, key);
    learn(s, f.id, [key]);
    if (mult === 0) { log(`${f.name}に ${STATUSES[key]}は 効かない。`); return; }
    if ((key === 'poison' && f.poison) || (key === 'crush' && f.crushed) || (key === 'dull' && f.dulled) || rng() >= chance * mult) return;
    if (key === 'poison') { f.poison = true; log(`${f.name}は 毒に おかされた！`, { se: 'poison' }); }
    if (key === 'freeze') { f.frozen = true; log(`${f.name}は 動きを 止められた！`, { se: 'ice' }); }
    if (key === 'crush') { f.crushed = true; f.def = Math.floor(f.def / 2); log(`${f.name}の 守りが 下がった！`, { se: 'crit' }); }
    if (key === 'dull') { f.dulled = true; f.atk = Math.floor(f.atk * 0.8); f.mag = Math.floor(f.mag * 0.8); log(`${f.name}の 攻めが 弱まった！`, { se: 'dark' }); }
  };
  const foesFor = (target) => (target === 'enemies' ? livingFoes(b) : [pickTarget(b.foes, action.target)]);
  const support = (results, revive) => {
    for (const r of results) log(r.text, { fx: 'heal', side: 'ally', i: s.party.indexOf(r.m), n: r.n, revive });
  };

  if (action.type === 'attack') {
    log(`${name}の 攻撃！`, { fx: 'act', side: 'ally', i });
    strike(pickTarget(b.foes, action.target), 1, attackType(m, action));
  } else if (action.type === 'run') {
    if (b.boss) log('すきがない！ 逃げられない！', { se: 'bad' });
    else {
      log(`${name}たちは 逃げだした！`, { se: 'run' });
      if (rng() < 0.6 + 0.2 * b.runTries) { b.result = 'run'; log('うまく 逃げきった。'); return { events }; }
      b.runTries++;
      log('しかし まわりこまれた！', { se: 'bad' });
    }
  } else if (action.type === 'item') {
    const it = ITEMS[action.id];
    log(`${name}は ${it.name}を 使った。`, { fx: 'act', side: 'ally', i });
    if (it.damage) {
      s.items[action.id]--;
      for (const f of foesFor(it.target)) damage(f, vary(it.damage, rng), it);
    } else support(useItem(s, action.id, s.party[action.target]), it.target === 'fallen');
  } else {
    const sk = SKILLS[action.id];
    log(`${name}は ${sk.type === 'guard' ? '身がまえた。' : `${sk.name}を 使った！`}`, { fx: 'act', side: 'ally', i, se: sk.type === 'guard' ? 'guard' : undefined });
    if (['heal', 'cure', 'revive'].includes(sk.type)) support(castSupport(s, m, action.id, s.party[action.target]), sk.type === 'revive');
    else {
      m.mp -= sk.mp;
      if (sk.type === 'guard') guard.brace = true;
      if (sk.type === 'wall') { b.wall = sk.turns; log('やわらかな光が みんなを包む。', { fx: 'heal', side: 'ally', i }); }
      if (sk.type === 'cover') { guard.cover = action.target; log(`${name}は ${nameOf(s, s.party[action.target])}の 前に立った。`, { se: 'guard' }); }
      if (sk.type === 'taunt') { guard.brace = true; guard.taunt = sk.turns; log('敵の目が 引きつけられた！', { se: 'guard' }); }
      if (sk.type === 'scan') {
        const f = pickTarget(b.foes, action.target);
        learn(s, f.id, [...Object.keys(KINDS), ...Object.keys(ELEMENTS), ...Object.keys(STATUSES)]);
        log(`${f.name}　HP ${f.hp}/${f.maxHp}`, { se: 'light' });
        log(describeAffinity(f.id));
      }
      if (sk.type === 'hex') {
        const before = events.length;
        for (const f of foesFor(sk.target)) afflict(f, sk.status);
        if (events.length === before) log('しかし うまく かからなかった。', { se: 'bad' });
      }
      if (sk.type === 'phys' || sk.type === 'magic') {
        const type = attackType(m, action);
        for (const f of foesFor(sk.target)) {
          for (let n = 0; n < (sk.hits ?? 1) && f.hp > 0; n++) {
            if (sk.type === 'phys') strike(f, sk.rate, type);
            else damage(f, vary(sk.power + sk.rate * st.mag, rng), type);
          }
          if (sk.status) afflict(f, sk.status);
        }
      }
    }
  }

  if (!livingFoes(b).length) b.result = 'win';
  else if (m.poison && m.hp > 1) {
    const n = Math.min(m.hp - 1, Math.max(1, Math.floor(st.maxHp / 14)));
    m.hp -= n;
    log(`${name}は 毒で ${n} のダメージ。`, { fx: 'hurt', side: 'ally', i, n, se: 'poison' });
  }
  return { events };
}

// 弱点と耐性の一覧（すべて判明しているときの表示）
export function describeAffinity(foeId) {
  const { aff } = ENEMIES[foeId];
  const names = { ...KINDS, ...ELEMENTS, ...STATUSES };
  const list = (label, test) => {
    const hit = Object.keys(aff).filter((k) => test(aff[k])).map((k) => names[k]);
    return hit.length ? `${label}：${hit.join('・')}` : '';
  };
  return [list('弱点', (v) => v > 1), list('耐性', (v) => v > 0 && v < 1), list('無効', (v) => v === 0)].filter(Boolean).join('　') || 'とくに 弱点も耐性もない。';
}

// ---- 敵の行動 ----
export function foeAct(s, b, i, rng) {
  const f = b.foes[i];
  const { ai } = ENEMIES[f.id];
  const { events, log } = recorder(s, b);
  f.turn++;

  const hurt = (m, n, el) => {
    const at = s.party.indexOf(m);
    let dmg = n;
    if (b.guards[at].brace) dmg *= 0.5;
    if (b.wall > 0) dmg *= 0.6;
    dmg = Math.max(1, Math.round(dmg));
    m.hp = Math.max(0, m.hp - dmg);
    log(`${nameOf(s, m)}は ${dmg} のダメージを 受けた！`, { fx: 'hurt', side: 'ally', i: at, n: dmg, el });
    if (m.hp <= 0) {
      m.poison = false;
      Object.assign(b.guards[at], { brace: false, cover: null, taunt: 0 });
      log(`${nameOf(s, m)}は 力つきた……`, { fx: 'fall', side: 'ally', i: at });
    }
    return dmg;
  };
  // 狙う相手を選ぶ。引きつけ、かばうの順に見る
  const aim = () => {
    const living = alive(s.party);
    const bait = living.find((m) => b.guards[s.party.indexOf(m)].taunt > 0);
    let m = bait ?? living[Math.min(living.length - 1, Math.floor(rng() * living.length))];
    const shield = living.find((k) => k !== m && b.guards[s.party.indexOf(k)].cover === s.party.indexOf(m));
    if (shield) { log(`${nameOf(s, shield)}が かばった！`, { se: 'guard' }); m = shield; b.guards[s.party.indexOf(m)].covered = true; }
    return m;
  };
  const phys = (rate = 1, m = aim()) => {
    const g = b.guards[s.party.indexOf(m)];
    const cut = g.covered ? 0.7 : 1; // かばって受けると少し軽くなる
    g.covered = false;
    return hurt(m, vary(physBase(f.atk * rate, stats(m).def), rng) * cut);
  };
  const magic = (m, rate, el) => hurt(m, vary(f.mag * rate, rng), el);
  const sicken = (m) => { if (m.hp > 0 && !m.poison) { m.poison = true; log(`${nameOf(s, m)}は 毒に おかされた！`, { se: 'poison' }); } };
  // データで書かれた行動（enemies.js の moves）
  const perform = (mv) => {
    if (mv.kind === 'charge') { f.release = mv.release; charge(`${f.name}${mv.text}`); return; }
    log(`${f.name}${mv.text}`, { fx: 'act', side: 'foe', i, se: mv.se });
    if (mv.kind === 'heal') {
      const t = livingFoes(b).reduce((a, c) => (c.hp / c.maxHp < a.hp / a.maxHp ? c : a));
      const n = Math.min(t.maxHp - t.hp, Math.floor(t.maxHp * mv.rate));
      t.hp += n;
      log(`${t.name}の 傷が ${n} ふさがった。`, { fx: 'heal', side: 'foe', i: b.foes.indexOf(t), n });
      return;
    }
    for (const m of mv.all ? alive(s.party) : [null]) for (let h = 0; h < (mv.hits ?? 1) && alive(s.party).length; h++) {
      const target = m ?? aim();
      if (mv.kind === 'magic') magic(target, mv.rate, mv.el); else phys(mv.rate, target);
      if (mv.poison && rng() < mv.poison) sicken(target);
    }
  };
  const charge = (text) => { f.charging = true; log(text, { se: 'charge' }); log('大きな攻撃が 来そうだ……！'); };

  const turn = () => {
    if (f.frozen) { f.frozen = false; log(`${f.name}は 動けない！`); return; }
    if (f.charging) {
      f.charging = false;
      if (f.release) { perform(f.release); return; }
      log(ai === 'nox' ? `${f.name}の 大霧くらい！` : `${f.name}の 渾身の体当たり！`, { fx: 'act', side: 'foe', i });
      phys(1.6);
      return;
    }
    if (ai === 'moves') {
      const { moves, rage } = ENEMIES[f.id];
      if (rage && !f.enraged && f.hp <= f.maxHp * rage.at) {
        f.enraged = true;
        // それまでに受けた弱体もはね返す
        const base = ENEMIES[f.id];
        Object.assign(f, { atk: Math.floor(base.atk * rage.up), mag: Math.floor(base.mag * rage.up), def: base.def, dulled: false, crushed: false });
        log(`${f.name}${rage.text}`, { se: 'charge' });
        return;
      }
      let r = rng();
      for (const mv of moves) {
        if (mv.rage && !f.enraged) continue;
        if (mv.every) { if (f.turn % mv.every !== mv.at % mv.every) continue; perform(mv); return; }
        // 傷ついた仲間がいなければ、回復は選ばない
        if (mv.kind === 'heal' && !livingFoes(b).some((t) => t.hp < t.maxHp * 0.7)) continue;
        if ((r -= mv.p) < 0) { perform(mv); return; }
      }
    }
    if (ai === 'charge' && rng() < 0.28) { charge(`${f.name}は 力をためている。`); return; }
    if (ai === 'golem') {
      if (f.turn % 4 === 3) { charge(`${f.name}は 腕を ふりあげた。`); return; }
      if (f.turn % 4 === 2) {
        log(`${f.name}は 地面を ゆらした！`, { fx: 'act', side: 'foe', i });
        for (const m of alive(s.party)) phys(0.7, m);
        return;
      }
    }
    if (ai === 'nox') {
      if (!f.enraged && f.hp <= f.maxHp / 2) {
        f.enraged = true;
        log(`${f.name}の 霧が 濃くなった！ 動きが 激しくなる！`, { se: 'dark' });
        return;
      }
      if (f.turn % (f.enraged ? 3 : 4) === 2) { charge(`${f.name}は 霧を 吸いこみはじめた。`); return; }
      const r = rng();
      if (r < 0.35) {
        log(`${f.name}は 冷たい霧を はいた！`, { fx: 'act', side: 'foe', i });
        for (const m of alive(s.party)) magic(m, 0.9, 'dark');
        return;
      }
      if (f.enraged && r < 0.5) {
        log(`${f.name}は 生気を 吸いとる！`, { fx: 'act', side: 'foe', i });
        f.hp = Math.min(f.maxHp, f.hp + phys(0.9));
        log(`${f.name}の 傷が ふさがった。`, { se: 'heal' });
        return;
      }
    }
    if (ai === 'double' && rng() < 0.35) {
      log(`${f.name}は すばやく 2回おそってきた！`, { fx: 'act', side: 'foe', i });
      phys(0.75);
      if (alive(s.party).length) phys(0.75);
      return;
    }
    if (ai === 'poison' && rng() < 0.3) {
      log(`${f.name}は 胞子を まきちらした！`, { fx: 'act', side: 'foe', i });
      const m = aim();
      phys(0.7, m);
      if (m.hp > 0 && !m.poison) { m.poison = true; log(`${nameOf(s, m)}は 毒に おかされた！`, { se: 'poison' }); }
      return;
    }
    if ((ai === 'chill' || ai === 'flame') && rng() < 0.45) {
      log(`${f.name}は ${ai === 'chill' ? '冷たい雫を とばした！' : '火の粉を あびせた！'}`, { fx: 'act', side: 'foe', i });
      magic(aim(), 0.9, ai === 'chill' ? 'ice' : 'fire');
      return;
    }
    log(`${f.name}の 攻撃！`, { fx: 'act', side: 'foe', i });
    phys();
  };
  turn();

  if (!alive(s.party).length) b.result = 'lose';
  else if (f.poison) {
    const n = Math.max(1, Math.floor(f.maxHp * (ENEMIES[f.id].boss ? 0.02 : 0.1)));
    f.hp = Math.max(0, f.hp - n);
    log(`${f.name}は 毒で ${n} のダメージ。`, { fx: 'magic', side: 'foe', i, n, se: 'poison' });
    if (f.hp <= 0) log(`${f.name}を しずめた！`, { fx: 'defeat', side: 'foe', i });
    if (!livingFoes(b).length) b.result = 'win';
  }
  return { events };
}

// 勝利の報酬を反映する。経験値は戦闘不能の仲間にも全員同じ量が入る
export function claimVictory(s, b) {
  const sum = (k) => b.foes.reduce((a, f) => a + ENEMIES[f.id][k], 0);
  const exp = sum('exp');
  const gold = sum('gold');
  const jp = sum('jp');
  s.battles++;
  addGold(s, gold);
  for (const f of b.foes) s.dex[f.id].kills = Math.min(9999, s.dex[f.id].kills + 1);
  const ups = s.party.flatMap((m) => gainExp(m, exp).map((u) => ({ ...u, name: nameOf(s, m) })));
  return { exp, gold, jp, ups, jobUps: gainJp(heroOf(s), jp) };
}

// 「おまかせ」の行動。いちばん弱っている敵を通常攻撃する。
// s と i を渡すと、効かないと判明している敵を避ける。効く相手がいなければ null を返す
export function autoAction(b, s = null, i = 0) {
  const type = s && attackType(s.party[i], { type: 'attack' });
  const useless = (f) => type && knownLabel(s, f.id, type) === '効かない';
  const target = b.foes.reduce((best, f, k) => (f.hp > 0 && !useless(f) && (best < 0 || f.hp < b.foes[best].hp) ? k : best), -1);
  return target < 0 ? null : { type: 'attack', target };
}
