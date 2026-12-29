// テスト用の状態づくり。
import { readFileSync } from 'node:fs';
import { JP_TABLE } from '../js/data/jobs.js';
import * as P from '../js/party.js';

export const mid = () => 0.5;
export const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const oldSaves = JSON.parse(readFileSync(new URL('./fixtures/v1-saves.json', import.meta.url), 'utf8'));
export const stage1Saves = JSON.parse(readFileSync(new URL('./fixtures/v2-saves.json', import.meta.url), 'utf8'));

// 依頼を受けてブラムが加わった状態。hero は主人公だけへの変更
export function makeState({ job = 'sword', exp = 0, quest = true, name = 'テスト', hero = {}, ...patch } = {}) {
  const s = P.newState(name, job);
  P.gainExp(P.heroOf(s), exp);
  if (quest) { s.flags.quest = true; P.join(s, 'bram'); }
  P.fullHeal(s);
  Object.assign(P.heroOf(s), hero);
  return Object.assign(s, patch);
}
export const master = (m, job, lv = 8) => { m.jobs[job].jp = JP_TABLE[lv - 1]; };
// 仲間が1人しかいない段階でも4人の計算を確かめるため、同じ仲間を複製する
export function partyOfFour(s) {
  while (s.party.length < 4) s.party.push(structuredClone(s.party[1]));
  return s;
}
