// 主人公の職業と、仲間の能力・特技の習得。
// 職業を増やすときは JOBS に1つ足し、物語の中で party.js の unlockJob を呼ぶ。

export const GAME_TITLE = '灯守りの旅路';
export const DEFAULT_NAME = 'トモリ';
export const NAME_MAX = 6;
export const PARTY_MAX = 4;

// EXP_TABLE[n] = レベル n+1 になるために必要な累計経験値。
// 先頭の10個は旧版（v1）と同じ値。変えると旧セーブのレベルがずれる。
export const EXP_TABLE = [0, 14, 42, 90, 165, 275, 420, 600, 820, 1100];
for (const n of [340, 410, 490, 580, 680, 790, 910, 1040, 1180, 1330, 1490, 1660, 1840, 2030, 2230, 2440, 2660, 2890, 3130, 3380]) {
  EXP_TABLE.push(EXP_TABLE.at(-1) + n);
}
export const LEVEL_MAX = EXP_TABLE.length;
// JP_TABLE[n] = 職業レベル n+1 になるために必要な累計熟練度
export const JP_TABLE = [0, 12, 30, 55, 90, 135, 190, 260];

// base + growth × (レベル-1) を切り捨てた値が能力になる。
// skills は [習得する職業レベル, 特技]。pref は「おすすめ装備」が重んじる能力。
export const JOBS = {
  sword: {
    name: '剣士', desc: '体力と守りにすぐれ、物理攻撃が得意。',
    base: { hp: 32, mp: 6, atk: 9, def: 7, mag: 3, spd: 8 },
    growth: { hp: 7, mp: 2, atk: 2.4, def: 1.9, mag: 0.9, spd: 0.8 },
    skills: [[1, 'smash'], [2, 'sweep'], [3, 'crush'], [4, 'ember'], [6, 'combo'], [8, 'dawn']],
    pref: { atk: 1, mag: 0.1 },
    colors: { h: '#8a4b2a', a: '#c2453d', A: '#8c2c33' }, look: 'sword',
  },
  mage: {
    name: '術士', desc: '打たれ弱いが、弱点を突く術で攻める。',
    base: { hp: 22, mp: 16, atk: 5, def: 4, mag: 9, spd: 7 },
    growth: { hp: 6.3, mp: 5.5, atk: 1.6, def: 1.9, mag: 2.4, spd: 0.8 },
    skills: [[1, 'spark'], [2, 'mist'], [3, 'ice'], [4, 'frost'], [6, 'thunder'], [8, 'storm']],
    pref: { atk: 0.1, mag: 1 },
    colors: { h: '#4a3a8c', a: '#6f5bc9', A: '#493a94' }, look: 'mage',
  },
  priest: {
    name: '祈り手', desc: '傷をいやし、光の術で闇をはらう。',
    base: { hp: 26, mp: 12, atk: 7, def: 5, mag: 7, spd: 6 },
    growth: { hp: 6.3, mp: 4.5, atk: 2.2, def: 1.8, mag: 2, spd: 0.7 },
    skills: [[1, 'heal'], [2, 'purify'], [3, 'light'], [4, 'circle'], [6, 'prayer'], [8, 'recall']],
    pref: { atk: 0.6, mag: 1 },
    colors: { h: '#d9b04c', a: '#e8e6dc', A: '#5aa58f' }, look: 'priest',
  },
};
export const START_JOBS = ['sword', 'mage', 'priest'];
export const JOB_LEVEL_MAX = JP_TABLE.length;

// 仲間は固定の役割。skills は [習得する人物レベル, 特技]
export const COMPANIONS = {
  bram: {
    name: 'ブラム', role: '守り手',
    base: { hp: 36, mp: 6, atk: 8, def: 9, mag: 2, spd: 4 },
    growth: { hp: 7.4, mp: 1.8, atk: 2.1, def: 2.1, mag: 0.6, spd: 0.6 },
    skills: [[1, 'cover'], [3, 'bash'], [6, 'taunt'], [9, 'quake']],
    pref: { atk: 1, mag: 0 },
    equip: { weapon: 'b0', armor: 'ba0', acc: null },
    colors: { h: '#5a5148', a: '#5d7080', A: '#3f4d5c' }, look: 'bram',
  },
};
