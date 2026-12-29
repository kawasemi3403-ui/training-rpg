// フィールドで主人公の後ろを歩く仲間の並び。表示だけに使い、当たり判定には関わらない。
// 画面に依存せず、セーブにも含めない（再開のたびに並べ直す）。
//
// 並びは [{who: 仲間の番号, x, y, dir, from: 直前にいたマス}]。先頭が主人公のすぐ後ろ。
import { isExit, isWalkable, tileAt } from './maps.js';

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };
const same = (a, b) => a.x === b.x && a.y === b.y;
const isNext = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const facing = (from, to) => Object.keys(DIRS).find((d) => from.x + DIRS[d][0] === to.x && from.y + DIRS[d][1] === to.y);

// start から count マス続く道を探す。まっすぐを優先し、足りなければいちばん長いものを返す
function findPath(s, start, heading, count, taken) {
  const canStand = (p) => {
    const ch = tileAt(s.flags, s.map, p.x, p.y);
    return isWalkable(ch) && !isExit(s.map, ch) && !taken.some((q) => same(p, q));
  };
  let best = [];
  const search = (path, last, go) => {
    if (path.length > best.length) best = path;
    for (const d of [go, ...Object.keys(DIRS).filter((k) => k !== go && k !== BACK[go]), BACK[go]]) {
      if (best.length >= count) return;
      const p = { x: last.x + DIRS[d][0], y: last.y + DIRS[d][1] };
      if (canStand(p) && !path.some((q) => same(p, q))) search([...path, p], p, d);
    }
  };
  search([], start, heading);
  return best;
}
const stand = (who, p, ahead) => ({ who, ...p, dir: facing(p, ahead), from: p });

// 主人公の後ろに全員を並べ直す。dir は主人公の向き
export function line(s, dir) {
  const path = findPath(s, s, BACK[dir], s.party.length - 1, [{ x: s.x, y: s.y }]);
  return path.map((p, i) => stand(i + 1, p, path[i - 1] ?? s));
}

// 仲間の増減に合わせる。新しい仲間は最後尾に加え、場所がなければ全員を並べ直す
export function fit(list, s, dir) {
  const need = s.party.length - 1;
  if (list.length === need) return list;
  if (!list.length || list.length > need) return line(s, dir);
  const tail = list.at(-1);
  const path = findPath(s, tail, BACK[tail.dir], need - list.length, [s, ...list]);
  if (path.length < need - list.length) return line(s, dir);
  return [...list, ...path.map((p, i) => stand(list.length + 1 + i, p, path[i - 1] ?? tail))];
}

// 主人公が from から to へ1マス進んだときの、次の並び
export function follow(list, from, to) {
  const moved = (f, p) => ({ who: f.who, ...p, dir: facing(f, p), from: { x: f.x, y: f.y } });
  const still = (f) => ({ ...f, from: { x: f.x, y: f.y } });
  // 仲間のいるマスへ進むときは入れ替わる。狭い通路で引き返しても、主人公は止まらない
  const met = list.find((f) => same(f, to));
  if (met) return [moved(met, from), ...list.filter((f) => f !== met).map(still)];
  // ふだんは、前の人が空けたマスへ順に進む。引き返した直後で離れていれば、空くまで待つ
  let open = from;
  return list.map((f) => {
    if (!isNext(f, open)) return still(f);
    const next = moved(f, open);
    open = next.from;
    return next;
  });
}
