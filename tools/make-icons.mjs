// 灯籠のドット絵からホーム画面用アイコンを作る: node tools/make-icons.mjs（Node.js 22.2以上）
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { Pix } from '../js/sprites/pixel.js';
import { object } from '../js/sprites/tiles.js';

const DOTS = 28;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const art = new Pix(DOTS, DOTS).rect(0, 0, DOTS, DOTS, '#10172a').rect(0, 23, DOTS, 5, '#0b1019')
  .glow(14, 11, 17, '#e07a28', 0.6).blit(object('L', { bright: true }, 0), 6, 2);

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    raw.set(rgb(art.get(Math.floor((x * DOTS) / size), Math.floor((y * DOTS) / size))), y * (size * 3 + 1) + 1 + x * 3);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}
for (const [file, size] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
  writeFileSync(new URL(`../icons/${file}.png`, import.meta.url), png(size));
}
