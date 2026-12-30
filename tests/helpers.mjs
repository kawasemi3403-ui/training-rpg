// テスト用の状態づくり。
import { readFileSync } from 'node:fs';
import { COMPANIONS, JOBS, JP_TABLE } from '../js/data/jobs.js';
import { FLAGS } from '../js/maps.js';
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
// 物語をその印まで進めた状態にする（仲間と職業も、進み具合に合わせて加わる）
export function advance(s, flag) {
  for (const k of FLAGS.slice(0, FLAGS.indexOf(flag) + 1)) s.flags[k] = true;
  for (const [id, c] of Object.entries(COMPANIONS)) if (s.flags[c.flag] && !s.party.some((m) => m.id === id)) P.join(s, id);
  for (const [id, j] of Object.entries(JOBS)) if (j.flag && s.flags[j.flag]) P.unlockJob(s, id);
  P.fullHeal(s);
  return s;
}
export const partyOfFour = (s) => advance(s, 'shino');
