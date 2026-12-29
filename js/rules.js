// 画面に依存しないゲームの計算。乱数は引数で受け取るのでテストしやすい。
import {
  ARMORS, COMMON_SKILLS, ENEMIES, EXP_TABLE, GOLD_MAX, ITEMS, ITEM_MAX, JOBS, SKILLS, WEAPONS,
} from './data.js';
import { MAPS } from './maps.js';

export function newState(name, job) {
  const [x, y] = MAPS.town.start;
  const s = {
    v: 1, name, job, lv: 1, exp: 0, hp: 1, mp: 0, gold: 30, poison: false,
    weapon: 'w0', armor: 'a0', gear: ['w0', 'a0'],
    items: { herb: 2, drop: 0, antidote: 0 },
    map: 'town', x, y,
    flags: { quest: false, golem: false, boss: false }, chests: [],
    battles: 0, time: 0,
  };
  fullHeal(s);
  return s;
}

export function stats(s, weapon = s.weapon, armor = s.armor) {
  const { base, growth } = JOBS[s.job];
  const at = (k) => Math.floor(base[k] + growth[k] * (s.lv - 1));
  return {
    maxHp: at('hp'), maxMp: at('mp'),
    atk: at('atk') + WEAPONS[weapon].atk, def: at('def') + ARMORS[armor].def,
  };
}

export function fullHeal(s) {
  const st = stats(s);
  s.hp = st.maxHp; s.mp = st.maxMp; s.poison = false;
}

export function levelForExp(exp) {
  let lv = 1;
  while (lv < EXP_TABLE.length && exp >= EXP_TABLE[lv]) lv++;
  return lv;
}
export const expToNext = (s) => (s.lv >= EXP_TABLE.length ? null : EXP_TABLE[s.lv] - s.exp);

export function addGold(s, n) { s.gold = Math.min(GOLD_MAX, s.gold + n); }
export function addItem(s, id, n) { s.items[id] = Math.min(ITEM_MAX, s.items[id] + n); }

// 経験値を加え、上がったレベルごとの成長内容を返す
export function gainExp(s, exp) {
  s.exp = Math.min(EXP_TABLE.at(-1), s.exp + exp);
  const ups = [];
  while (s.lv < levelForExp(s.exp)) {
    const before = stats(s);
    s.lv++;
    const after = stats(s);
    const diff = {};
    for (const k of Object.keys(after)) diff[k] = after[k] - before[k];
    s.hp += diff.maxHp; s.mp += diff.maxMp;
    ups.push({ lv: s.lv, diff, skills: JOBS[s.job].skills.filter(([l]) => l === s.lv).map(([, id]) => id) });
  }
  return ups;
}

export const skillsOf = (s) =>
  [...JOBS[s.job].skills.filter(([l]) => l <= s.lv).map(([, id]) => id), ...COMMON_SKILLS];

// ---- 町 ----
export const innPrice = (s) => 4 + s.lv * 2;
export function stayInn(s) {
  if (s.gold < innPrice(s)) return false;
  s.gold -= innPrice(s);
  fullHeal(s);
  return true;
}
export function buyItem(s, id) {
  if (s.gold < ITEMS[id].price || s.items[id] >= ITEM_MAX) return false;
  s.gold -= ITEMS[id].price;
  s.items[id]++;
  return true;
}
export function buyGear(s, id) {
  const g = WEAPONS[id] || ARMORS[id];
  if (s.gear.includes(id) || s.gold < g.price) return false;
  s.gold -= g.price;
  s.gear.push(id);
  return true;
}
export function equip(s, id) {
  if (!s.gear.includes(id)) return false;
  if (WEAPONS[id]) s.weapon = id; else s.armor = id;
  return true;
}

// ---- 道具と回復（移動中・戦闘中共通）。使えない理由があれば文字列を返す ----
export function itemProblem(s, id) {
  const it = ITEMS[id];
  const st = stats(s);
  if (s.items[id] < 1) return 'もっていない。';
  if (it.heal && s.hp >= st.maxHp) return 'HPは 減っていない。';
  if (it.mp && s.mp >= st.maxMp) return 'MPは 減っていない。';
  if (it.cure && !s.poison) return '毒には かかっていない。';
  return null;
}
export function useItem(s, id) {
  const it = ITEMS[id];
  const st = stats(s);
  s.items[id]--;
  if (it.heal) {
    const n = Math.min(it.heal, st.maxHp - s.hp); s.hp += n;
    return `HPが ${n} 回復した。`;
  }
  if (it.mp) {
    const n = Math.min(it.mp, st.maxMp - s.mp); s.mp += n;
    return `MPが ${n} 回復した。`;
  }
  s.poison = false;
  return '毒が 消えた。';
}
export function skillProblem(s, id) {
  const sk = SKILLS[id];
  if (s.mp < sk.mp) return 'MPが 足りない。';
  if (sk.type === 'heal' && s.hp >= stats(s).maxHp) return 'HPは 減っていない。';
  return null;
}
export function castHeal(s, id) {
  const sk = SKILLS[id];
  s.mp -= sk.mp;
  const n = Math.min(Math.floor(sk.power + sk.perLv * s.lv), stats(s).maxHp - s.hp);
  s.hp += n;
  return n;
}

// ---- 移動 ----
export const SAFE_STEPS = 5;
export const encounterChance = (steps) =>
  (steps <= SAFE_STEPS ? 0 : Math.min(0.25, 0.025 * (steps - SAFE_STEPS)));
export function pickEnemy(mapId, rng) {
  const table = MAPS[mapId].enemies;
  let r = rng() * table.reduce((a, [, w]) => a + w, 0);
  for (const [id, w] of table) if ((r -= w) < 0) return id;
  return table.at(-1)[0];
}
export function defeat(s) {
  s.gold = Math.floor(s.gold / 2);
  fullHeal(s);
  s.map = 'town';
  [s.x, s.y] = MAPS.town.respawn;
}

// ---- 戦闘 ----
const vary = (n, rng) => Math.max(1, Math.round(n * (0.9 + rng() * 0.2)));
export const physDamage = (atk, def, rng) => vary(Math.max(1, atk - def / 2), rng);
export const CRIT_RATE = 0.05;

export function createBattle(enemyId) {
  const e = ENEMIES[enemyId];
  return {
    id: enemyId, name: e.name, hp: e.hp, maxHp: e.hp, atk: e.atk, def: e.def,
    turn: 0, runTries: 0, prayer: 0, crushed: false, charging: false, enraged: false, result: null,
  };
}

// 1ターン進める。{error} か {events} を返す。events は表示用の経過。
export function takeTurn(s, b, action, rng) {
  if (b.result) return { error: '戦闘は 終わっている。' };
  if (action.type === 'skill') {
    if (!skillsOf(s).includes(action.id)) return { error: '使えない特技だ。' };
    const p = skillProblem(s, action.id);
    if (p) return { error: p };
  }
  if (action.type === 'item') {
    const p = itemProblem(s, action.id);
    if (p) return { error: p };
  }
  const events = [];
  const log = (text, fx = null) => events.push({ text, fx, hp: s.hp, mp: s.mp, ehp: b.hp, poison: s.poison });
  b.turn++;
  let brace = false;
  let frozen = false;
  const st = stats(s);

  const hitEnemy = (n, fx) => { b.hp = Math.max(0, b.hp - n); log(`${b.name}に ${n} のダメージ！`, fx); };
  const strike = (rate) => {
    if (rng() < CRIT_RATE) {
      log('渾身の一撃！');
      hitEnemy(vary(st.atk * rate * 1.5, rng), 'enemy');
    } else hitEnemy(physDamage(st.atk * rate, b.def, rng), 'enemy');
  };

  if (action.type === 'attack') {
    log(`${s.name}の 攻撃！`);
    strike(1);
  } else if (action.type === 'item') {
    log(`${s.name}は ${ITEMS[action.id].name}を 使った。`);
    log(useItem(s, action.id), 'heal');
  } else if (action.type === 'run') {
    if (ENEMIES[b.id].boss) log('すきがない！ 逃げられない！');
    else {
      log(`${s.name}は 逃げだした！`);
      if (rng() < 0.6 + 0.2 * b.runTries) {
        b.result = 'run';
        log('うまく 逃げきった。');
        return { events };
      }
      b.runTries++;
      log('しかし まわりこまれた！');
    }
  } else {
    const sk = SKILLS[action.id];
    log(sk.type === 'guard' ? `${s.name}は 身がまえた。` : `${s.name}は ${sk.name}を 使った！`);
    if (sk.type === 'heal') log(`HPが ${castHeal(s, action.id)} 回復した。`, 'heal');
    else {
      s.mp -= sk.mp;
      if (sk.type === 'guard') brace = true;
      if (sk.type === 'prayer') { b.prayer = sk.turns; log('やわらかな光が 体を包む。', 'heal'); }
      if (sk.type === 'phys') {
        for (let i = 0; i < sk.hits && b.hp > 0; i++) strike(sk.rate);
        if (sk.crush && !b.crushed && b.hp > 0) {
          b.crushed = true; b.def = Math.floor(b.def * 0.5);
          log(`${b.name}の 守りが 下がった！`);
        }
      }
      if (sk.type === 'magic') {
        hitEnemy(vary(sk.power + sk.perLv * s.lv + WEAPONS[s.weapon].atk * 0.7, rng), 'magic');
        if (sk.freeze && b.hp > 0 && rng() < sk.freeze) {
          frozen = true; log(`${b.name}は 凍えて 動けない！`);
        }
      }
    }
  }

  if (b.hp <= 0) {
    b.result = 'win';
    log(`${b.name}を しずめた！`, 'defeat');
    return { events };
  }

  const hurt = (n) => {
    if (brace || b.prayer > 0) n = Math.max(1, Math.floor(n * 0.5));
    s.hp = Math.max(0, s.hp - n);
    log(`${s.name}は ${n} のダメージを 受けた！`, 'player');
  };
  if (!frozen) enemyTurn(s, b, st, rng, log, hurt);
  if (b.prayer > 0) b.prayer--;

  if (s.hp > 0 && s.poison) {
    const n = Math.min(s.hp - 1, Math.max(1, Math.floor(st.maxHp / 14)));
    if (n > 0) { s.hp -= n; log(`毒で ${n} のダメージ。`, 'player'); }
  }
  if (s.hp <= 0) {
    b.result = 'lose';
    log(`${s.name}は 力つきた……`);
  }
  return { events };
}

function enemyTurn(s, b, st, rng, log, hurt) {
  const { ai } = ENEMIES[b.id];
  const attack = (rate = 1) => hurt(physDamage(b.atk * rate, st.def, rng));

  if (b.charging) {
    b.charging = false;
    log(ai === 'nox' ? `${b.name}の 大霧くらい！` : `${b.name}の 渾身の体当たり！`);
    attack(1.6);
    return;
  }
  const charge = (text) => { b.charging = true; log(text); log('大きな攻撃が 来そうだ……！'); };

  if (ai === 'charge' && rng() < 0.28) return charge(`${b.name}は 力をためている。`);
  if (ai === 'golem' && b.turn % 4 === 3) return charge(`${b.name}は 腕を ふりあげた。`);
  if (ai === 'nox') {
    if (!b.enraged && b.hp <= b.maxHp / 2) {
      b.enraged = true;
      return log(`${b.name}の 霧が 濃くなった！ 動きが 激しくなる！`);
    }
    if (b.turn % (b.enraged ? 3 : 4) === 2) return charge(`${b.name}は 霧を 吸いこみはじめた。`);
    const r = rng();
    if (r < 0.25) {
      log(`${b.name}は 冷たい霧を はいた！`);
      return hurt(vary(18, rng));
    }
    if (b.enraged && r < 0.4) {
      log(`${b.name}は 生気を 吸いとる！`);
      const before = s.hp;
      attack(0.9);
      b.hp = Math.min(b.maxHp, b.hp + before - s.hp);
      return log(`${b.name}の 傷が ふさがった。`);
    }
  }
  if (ai === 'double' && rng() < 0.35) {
    log(`${b.name}は すばやく 2回おそってきた！`);
    attack(0.8);
    if (s.hp > 0) attack(0.8);
    return;
  }
  if (ai === 'poison' && !s.poison && rng() < 0.3) {
    log(`${b.name}は 胞子を まきちらした！`);
    attack(0.7);
    if (s.hp > 0) { s.poison = true; log(`${s.name}は 毒に おかされた！`); }
    return;
  }
  log(`${b.name}の 攻撃！`);
  attack();
}

// 勝利の報酬を反映する
export function claimVictory(s, b) {
  const e = ENEMIES[b.id];
  s.battles++;
  addGold(s, e.gold);
  return { exp: e.exp, gold: e.gold, ups: gainExp(s, e.exp) };
}
