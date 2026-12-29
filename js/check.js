// セーブの検査で使う小さな判定。
import { NAME_MAX } from './data/jobs.js';

export const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
export const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
export const isUniqueList = (a, allowed) =>
  Array.isArray(a) && new Set(a).size === a.length && a.every((k) => allowed.includes(k));

export const nameLength = (name) => [...name].length;
export const isValidName = (name) =>
  typeof name === 'string' && name.trim() === name && !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(name)
  && isInt(nameLength(name), 1, NAME_MAX);
