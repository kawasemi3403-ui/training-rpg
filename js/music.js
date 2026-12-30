// 曲と効果音のデータ。すべてこのゲームのために書いたもので、音声ファイルは使わない。
// 鳴らす処理は audio.js にある。このファイルは画面にも音にも触れない。
//
// notes:  「音名:長さ」を並べる。長さは16分音符の数、- は休み、| は小節の区切り（1小節=16）
// chords: 1小節に1つの和音。pattern は和音の何番目の音を弾くか（1小節を等分する。. は休み）
// drums:  16分音符ごとの打楽器。k=低い太鼓 s=小太鼓 h=金物 t=胴太鼓 c=大きな金物

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const CHORD = { '': [0, 4, 7], m: [0, 3, 7], o: [0, 3, 6] };
const BAR = 16;

const semitone = (name) => NOTE[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0);
export function pitch(token) {
  const m = /^([A-G][#b]?)(\d)$/.exec(token);
  if (!m) throw new Error(`音名が読めない: ${token}`);
  return 440 * 2 ** ((semitone(m[1]) + (Number(m[2]) - 4) * 12 - 9) / 12);
}
function chordTone(chord, index, octave) {
  const [, root, kind] = /^([A-G][#b]?)([mo]?)$/.exec(chord);
  const tones = CHORD[kind];
  const n = semitone(root) + tones[index % 3] + 12 * Math.floor(index / 3) + (octave - 4) * 12;
  return 440 * 2 ** ((n - 9) / 12);
}

export const SONGS = {
  title: {
    bpm: 66,
    tracks: [
      { inst: 'bell', vol: 0.3, notes: `A4:6 C5:2 E5:8 | D5:6 C5:2 A4:8 | F4:4 A4:4 D5:6 C5:2 | B4:12 -:4 |
        C5:6 E5:2 A5:8 | G5:6 E5:2 C5:8 | D5:4 C5:4 B4:4 G#4:4 | A4:12 -:4` },
      { inst: 'string', vol: 0.1, octave: 3, chords: 'Am F Dm E Am C E Am', pattern: '012' , hold: true },
      { inst: 'harp', vol: 0.12, octave: 3, chords: 'Am F Dm E Am C E Am', pattern: '0 2 3 4 5 4 3 2' },
    ],
  },
  town: {
    bpm: 82,
    tracks: [
      { inst: 'flute', vol: 0.24, notes: `C5:4 F5:4 A5:6 G5:2 | G5:4 E5:4 C5:8 | D5:4 F5:4 A5:4 F5:4 | D5:6 C5:2 Bb4:8 |
        A4:4 C5:4 F5:6 E5:2 | D5:4 G5:4 Bb5:4 A5:4 | G5:8 E5:4 F5:4 | G5:12 -:4 |
        F5:6 E5:2 D5:4 A4:4 | C5:6 D5:2 E5:8 | D5:4 F5:4 Bb5:4 A5:4 | A5:6 G5:2 F5:8 |
        G5:4 F5:4 D5:4 Bb4:4 | A4:4 D5:4 F5:8 | E5:4 G5:4 C5:4 D5:4 | E5:12 -:4` },
      { inst: 'harp', vol: 0.15, octave: 3, chords: 'F C Dm Bb F Gm C C Dm Am Bb F Gm Dm C C', pattern: '0 2 3 4 3 2 4 2' },
      { inst: 'bass', vol: 0.2, octave: 2, chords: 'F C Dm Bb F Gm C C Dm Am Bb F Gm Dm C C', pattern: '0 . 2 .' },
    ],
  },
  field: {
    bpm: 104, drums: 'k...h...s...h.h.',
    tracks: [
      { inst: 'lead', vol: 0.13, notes: `D5:6 E5:2 F5:4 A5:4 | G5:3 F5:1 E5:4 D5:8 | D5:4 F5:4 Bb5:6 A5:2 | G5:4 E5:4 C5:8 |
        F5:6 G5:2 A5:4 D5:4 | C5:4 F5:4 A5:8 | Bb5:4 A5:2 G5:2 D5:4 G5:4 | E5:8 C#5:4 A4:4 |
        D5:4 F5:4 Bb5:8 | C5:4 E5:4 G5:8 | A5:6 G5:2 E5:4 C5:4 | D5:12 A4:4 |
        Bb4:4 D5:4 G5:6 F5:2 | F5:4 E5:2 D5:2 A4:8 | C#5:4 E5:4 G5:4 F5:4 | E5:12 -:4` },
      { inst: 'string', vol: 0.075, octave: 3, chords: 'Dm Dm Bb C Dm F Gm A Bb C Am Dm Gm Dm A A', pattern: '012', hold: true },
      { inst: 'harp', vol: 0.09, octave: 4, chords: 'Dm Dm Bb C Dm F Gm A Bb C Am Dm Gm Dm A A', pattern: '. 0 1 2 . 0 1 2' },
      { inst: 'bass', vol: 0.24, octave: 2, chords: 'Dm Dm Bb C Dm F Gm A Bb C Am Dm Gm Dm A A', pattern: '0 . 0 2 . 0 2 0' },
    ],
  },
  dungeon: {
    bpm: 58,
    tracks: [
      { inst: 'bell', vol: 0.2, notes: `E4:8 B4:8 | C5:6 B4:2 A4:8 | G4:8 E4:8 | F4:6 E4:2 D4:8 |
        B4:8 G4:4 E4:4 | C5:4 B4:4 G4:8 | A4:6 G4:2 F4:8 | F#4:8 D#4:4 -:4` },
      { inst: 'string', vol: 0.1, octave: 2, chords: 'Em F Em Dm Em C F B', pattern: '02', hold: true },
      { inst: 'harp', vol: 0.09, octave: 3, chords: 'Em F Em Dm Em C F B', pattern: '. . 2 . 1 . . .' },
      { inst: 'bass', vol: 0.17, octave: 2, chords: 'Em F Em Dm Em C F B', pattern: '0 . . 0' },
    ],
  },
  battle: {
    bpm: 150, drums: 'k.h.s.hkk.h.s.hh',
    tracks: [
      { inst: 'lead', vol: 0.13, notes: `A4:2 A4:2 C5:2 E5:2 D5:3 C5:1 B4:2 C5:2 | A4:4 E4:2 A4:2 C5:4 E5:4 | F5:3 E5:1 D5:2 C5:2 A4:4 C5:4 | B4:3 C5:1 D5:2 G5:2 F5:4 D5:4 |
        E5:2 E5:2 A5:2 E5:2 G5:3 F5:1 E5:2 D5:2 | E5:4 C5:2 A4:2 E5:8 | F5:2 E5:2 D5:2 A4:2 D5:4 F5:4 | E5:2 D5:2 B4:2 G#4:2 E5:8 |
        A5:6 G5:2 F5:4 C5:4 | B5:6 A5:2 G5:4 D5:4 | G5:3 E5:1 C5:4 E5:4 G5:4 | A5:4 E5:4 C5:8 |
        F5:2 G5:2 A5:4 C6:4 A5:4 | B5:4 G5:4 D5:4 G5:4 | G#5:4 B5:4 E5:8 | D5:4 C5:4 B4:4 G#4:4` },
      { inst: 'string', vol: 0.07, octave: 3, chords: 'Am Am F G Am Am Dm E F G C Am F G E E', pattern: '012', hold: true },
      { inst: 'bass', vol: 0.27, octave: 2, chords: 'Am Am F G Am Am Dm E F G C Am F G E E', pattern: '0 0 3 0 0 2 3 2' },
    ],
  },
  boss: {
    bpm: 136, drums: 'k.khs.h.k.k.s.tt',
    tracks: [
      { inst: 'lead', vol: 0.13, notes: `C5:3 Eb5:3 D5:2 C5:2 G4:2 C5:4 | Eb5:3 F5:3 Eb5:2 D5:4 B4:4 | C5:4 Eb5:4 Ab5:6 G5:2 | F5:4 D5:4 B4:8 |
        G5:3 F5:3 Eb5:2 C5:4 Eb5:4 | Ab5:4 G5:2 F5:2 C5:8 | Db5:4 F5:4 Ab5:4 F5:4 | G5:8 D5:4 B4:4 |
        Ab5:6 G5:2 Eb5:8 | Bb5:6 Ab5:2 F5:8 | G5:4 Eb5:4 C5:4 G5:4 | C6:8 Bb5:4 G5:4 |
        Ab5:3 G5:3 F5:2 C5:4 F5:4 | Ab5:3 F5:3 Db5:2 F5:8 | D5:4 F5:4 G5:4 B5:4 | D6:8 B5:4 G5:4` },
      { inst: 'string', vol: 0.085, octave: 3, chords: 'Cm G Ab G Cm Fm Db G Ab Bb Cm Cm Fm Db G G', pattern: '012', hold: true },
      { inst: 'bass', vol: 0.28, octave: 2, chords: 'Cm G Ab G Cm Fm Db G Ab Bb Cm Cm Fm Db G G', pattern: '0 0 . 0 0 . 3 2' },
    ],
  },
  lastboss: {
    bpm: 158, drums: 'k.hks.h.kkh.s.ts',
    tracks: [
      { inst: 'lead', vol: 0.12, notes: `D5:2 F5:2 A5:2 D6:2 C6:2 A5:2 F5:4 | Eb5:2 G5:2 Bb5:4 G5:4 Eb5:4 | D5:2 F5:2 A5:2 F5:2 D6:4 A5:4 | Bb5:6 A5:2 G5:4 Eb5:4 |
        A5:3 G5:1 F5:2 E5:2 D5:4 A4:4 | Bb4:4 D5:4 G5:6 F5:2 | Eb5:4 G5:4 Bb5:4 C6:4 | C#6:8 A5:4 E5:4 |
        D6:8 Bb5:4 F5:4 | C6:8 G5:4 E5:4 | A5:4 F5:2 A5:2 D6:8 | F6:4 E6:2 D6:2 A5:8 |
        G5:4 Bb5:4 D6:4 Bb5:4 | G5:4 Eb5:4 Bb5:8 | A5:4 C#6:4 E6:4 C#6:4 | A5:12 -:4` },
      { inst: 'organ', vol: 0.05, octave: 3, chords: 'Dm Eb Dm Eb Dm Gm Eb A Bb C Dm Dm Gm Eb A A', pattern: '012', hold: true },
      { inst: 'harp', vol: 0.08, octave: 4, chords: 'Dm Eb Dm Eb Dm Gm Eb A Bb C Dm Dm Gm Eb A A', pattern: '0 1 2 3 2 1 0 1 2 3 2 1 0 1 2 1' },
      { inst: 'bass', vol: 0.28, octave: 2, chords: 'Dm Eb Dm Eb Dm Gm Eb A Bb C Dm Dm Gm Eb A A', pattern: '0 0 3 0 2 0 3 2' },
    ],
  },
  ending: {
    bpm: 74,
    tracks: [
      { inst: 'flute', vol: 0.24, notes: `F#5:6 E5:2 D5:8 | E5:4 C#5:4 A4:8 | D5:4 F#5:4 B5:6 A5:2 | G5:6 F#5:2 D5:8 |
        A5:6 F#5:2 D5:4 F#5:4 | G5:4 B5:4 A5:4 G5:4 | E5:8 F#5:4 G5:4 | A5:12 -:4 |
        B5:6 A5:2 F#5:8 | A5:6 G5:2 F#5:4 C#5:4 | D5:4 G5:4 B5:4 A5:4 | F#5:8 D5:8 |
        G5:4 F#5:4 E5:4 B4:4 | A4:4 D5:4 F#5:8 | E5:4 G5:4 F#5:4 C#5:4 | D5:16` },
      { inst: 'string', vol: 0.09, octave: 3, chords: 'D A Bm G D G A A Bm F#m G D Em D A D', pattern: '012', hold: true },
      { inst: 'harp', vol: 0.13, octave: 3, chords: 'D A Bm G D G A A Bm F#m G D Em D A D', pattern: '0 2 3 4 5 4 3 2' },
      { inst: 'bass', vol: 0.18, octave: 2, chords: 'D A Bm G D G A A Bm F#m G D Em D A D', pattern: '0 . . 2' },
    ],
  },
  // ---- 第2章 ----
  harbor: { // 港町。船をゆらすような、くり返しの低音
    bpm: 76,
    tracks: [
      { inst: 'flute', vol: 0.22, notes: `D5:6 Bb4:2 G4:4 Bb4:4 | C5:6 Eb5:2 G4:8 | F4:4 Bb4:4 D5:6 C5:2 | A4:12 -:4 |
        D5:6 F5:2 G5:4 D5:4 | Eb5:4 D5:4 C5:8 | A4:4 C5:4 F#4:4 A4:4 | G4:12 -:4 |
        Bb4:4 D5:4 F5:6 G5:2 | F5:4 C5:4 A4:8 | G4:4 Bb4:4 Eb5:6 D5:2 | D5:12 -:4 |
        C5:4 Eb5:4 G5:6 F5:2 | D5:4 Bb4:4 G4:8 | A4:6 Bb4:2 C5:4 F#4:4 | G4:16` },
      { inst: 'harp', vol: 0.14, octave: 3, chords: 'Gm Cm Bb F Gm Cm D Gm Bb F Eb Bb Cm Gm D Gm', pattern: '0 2 4 2 1 2 4 2' },
      { inst: 'string', vol: 0.06, octave: 3, chords: 'Gm Cm Bb F Gm Cm D Gm Bb F Eb Bb Cm Gm D Gm', pattern: '02', hold: true },
      { inst: 'bass', vol: 0.19, octave: 2, chords: 'Gm Cm Bb F Gm Cm D Gm Bb F Eb Bb Cm Gm D Gm', pattern: '0 . . 2' },
    ],
  },
  coast: { // 浜。重い足どりと、遠い鐘
    bpm: 92, drums: 'k.....h.t...h...',
    tracks: [
      { inst: 'lead', vol: 0.11, notes: `G4:6 A4:2 C5:8 | Bb4:4 G4:4 D5:8 | C5:3 D5:1 Eb5:4 D5:4 Bb4:4 | A4:12 -:4 |
        G4:4 C5:4 Eb5:6 F5:2 | G5:6 F5:2 D5:8 | Eb5:4 C5:4 Ab4:4 C5:4 | D5:12 -:4 |
        G5:6 Eb5:2 C5:8 | F5:6 D5:2 Bb4:8 | Eb5:4 D5:2 C5:2 Ab4:8 | G4:8 B4:8 |
        C5:4 D5:4 Eb5:4 G5:4 | F5:4 Eb5:4 C5:8 | D5:6 C5:2 B4:4 G4:4 | C5:12 -:4` },
      { inst: 'string', vol: 0.08, octave: 3, chords: 'Cm Gm Cm D Cm G Ab G Cm Bb Ab G Cm Fm G Cm', pattern: '012', hold: true },
      { inst: 'harp', vol: 0.08, octave: 4, chords: 'Cm Gm Cm D Cm G Ab G Cm Bb Ab G Cm Fm G Cm', pattern: '. 2 1 . 0 . 1 .' },
      { inst: 'bass', vol: 0.23, octave: 2, chords: 'Cm Gm Cm D Cm G Ab G Cm Bb Ab G Cm Fm G Cm', pattern: '0 . 0 . 2 . 0 .' },
    ],
  },
  chapel: { // 沈んだ礼拝堂。水に沈む歌声
    bpm: 54,
    tracks: [
      { inst: 'flute', vol: 0.15, notes: `F#4:8 A4:4 C#5:4 | D5:6 C#5:2 B4:8 | A4:4 B4:4 G4:8 | F#4:12 -:4 |
        B4:8 D5:4 F#5:4 | E5:6 D5:2 C#5:8 | D5:4 A#4:4 C#5:4 F#4:4 | B4:12 -:4` },
      { inst: 'organ', vol: 0.045, octave: 3, chords: 'F#m Bm G F#m Bm A F# Bm', pattern: '012', hold: true },
      { inst: 'bell', vol: 0.12, octave: 4, chords: 'F#m Bm G F#m Bm A F# Bm', pattern: '. . . 2 . 1 . 0' },
      { inst: 'bass', vol: 0.15, octave: 2, chords: 'F#m Bm G F#m Bm A F# Bm', pattern: '0 .' },
    ],
  },
  // ---- 第3章 ----
  mill: { // 鉱山の町。槌の音に合わせた、かわいた歌
    bpm: 88, drums: 'k...h.t.k...h...',
    tracks: [
      { inst: 'harp', vol: 0.2, notes: `E4:3 G4:1 A4:4 B4:4 A4:4 | G4:4 E4:4 D4:8 | E4:3 G4:1 A4:4 C5:4 B4:4 | A4:12 -:4 |
        B4:3 D5:1 E5:4 D5:4 B4:4 | A4:4 G4:4 E4:8 | F4:4 A4:4 G4:4 D4:4 | E4:12 -:4 |
        C5:4 B4:2 A4:2 G4:8 | D5:4 C5:2 B4:2 A4:8 | B4:4 E5:4 D5:4 G4:4 | A4:12 -:4 |
        C5:4 E5:4 D5:4 C5:4 | B4:4 G4:4 E4:8 | F4:4 G4:4 A4:4 B4:4 | E4:16` },
      { inst: 'string', vol: 0.065, octave: 3, chords: 'Em G Am Am Em Em F Em C D G Am Am Em F Em', pattern: '02', hold: true },
      { inst: 'bass', vol: 0.22, octave: 2, chords: 'Em G Am Am Em Em F Em C D G Am Am Em F Em', pattern: '0 . 2 . 0 0 2 .' },
    ],
  },
  valley: { // 谷。追い立てるような歩み
    bpm: 112, drums: 'k..hs..hk.khs..h',
    tracks: [
      { inst: 'lead', vol: 0.12, notes: `F#5:4 E5:2 D5:2 B4:8 | D5:3 E5:1 F#5:4 A5:8 | G5:4 F#5:2 E5:2 D5:4 B4:4 | C#5:12 F#4:4 |
        B4:4 D5:4 F#5:6 G5:2 | A5:4 F#5:4 D5:8 | E5:4 G5:4 F#5:4 C#5:4 | B4:12 -:4 |
        G5:6 F#5:2 E5:4 B4:4 | F#5:6 E5:2 D5:4 A4:4 | E5:4 F#5:4 G5:4 B5:4 | A#5:8 F#5:8 |
        B5:6 A5:2 F#5:8 | G5:6 F#5:2 D5:8 | E5:4 D5:4 C#5:4 A#4:4 | B4:12 -:4` },
      { inst: 'string', vol: 0.075, octave: 3, chords: 'Bm D G F# Bm D F# Bm Em D Em F# Bm G F# Bm', pattern: '012', hold: true },
      { inst: 'harp', vol: 0.08, octave: 4, chords: 'Bm D G F# Bm D F# Bm Em D Em F# Bm G F# Bm', pattern: '0 . 1 2 . 1 0 .' },
      { inst: 'bass', vol: 0.25, octave: 2, chords: 'Bm D G F# Bm D F# Bm Em D Em F# Bm G F# Bm', pattern: '0 0 . 0 2 . 0 2' },
    ],
  },
  mine: { // 廃坑。遠くで回り続ける機械
    bpm: 64, drums: 'k.......t.....h.',
    tracks: [
      { inst: 'bell', vol: 0.15, notes: `Bb4:8 A4:4 F4:4 | G4:12 -:4 | Bb4:4 Db5:4 C5:8 | A4:8 F4:8 |
        Bb4:4 F5:4 Eb5:8 | Db5:6 C5:2 Ab4:8 | Gb4:4 Bb4:4 A4:8 | Bb4:12 -:4` },
      { inst: 'string', vol: 0.1, octave: 2, chords: 'Bbm Eb Gb F Bbm Db F Bbm', pattern: '02', hold: true },
      { inst: 'organ', vol: 0.03, octave: 3, chords: 'Bbm Eb Gb F Bbm Db F Bbm', pattern: '01', hold: true },
      { inst: 'bass', vol: 0.2, octave: 2, chords: 'Bbm Eb Gb F Bbm Db F Bbm', pattern: '0 . 0 . 0 . 0 2' },
    ],
  },
  keeper: { // 第2・3章の章ボス。灯守りだったものへの、悲しく速い曲
    bpm: 144, drums: 'k.hhs.k.k.hhs.tt',
    tracks: [
      { inst: 'lead', vol: 0.12, notes: `E5:4 B4:2 E5:2 G5:4 F#5:4 | E5:2 D5:2 C5:4 G4:4 C5:4 | A4:4 C5:4 E5:4 A5:4 | F#5:6 D#5:2 B4:8 |
        G5:4 F#5:2 E5:2 B5:6 A5:2 | G5:4 E5:4 C5:4 E5:4 | F#5:4 A5:4 C6:4 A5:4 | B5:12 -:4 |
        C6:6 B5:2 G5:4 E5:4 | D6:6 C6:2 A5:4 F#5:4 | B5:4 G5:4 D5:4 G5:4 | E5:4 G5:4 B5:8 |
        A5:3 B5:1 C6:4 A5:4 E5:4 | G5:3 A5:1 B5:4 G5:4 E5:4 | F#5:4 G5:2 F#5:2 D#5:4 B4:4 | E5:12 -:4` },
      { inst: 'organ', vol: 0.045, octave: 3, chords: 'Em C Am B Em C D B C D G Em Am Em B Em', pattern: '012', hold: true },
      { inst: 'harp', vol: 0.075, octave: 4, chords: 'Em C Am B Em C D B C D G Em Am Em B Em', pattern: '0 1 2 1 3 2 1 2' },
      { inst: 'bass', vol: 0.27, octave: 2, chords: 'Em C Am B Em C D B C D G Em Am Em B Em', pattern: '0 0 2 0 3 0 2 0' },
    ],
  },
  // 1回だけ鳴らす短い曲
  victory: {
    bpm: 126, once: true, drums: 'c...s..tk...s...',
    tracks: [
      { inst: 'lead', vol: 0.14, notes: 'D5:2 G5:2 B5:4 A5:3 G5:1 E5:4 | F5:2 A5:2 C6:4 B5:8' },
      { inst: 'string', vol: 0.09, octave: 3, chords: 'G G', pattern: '012', hold: true },
      { inst: 'bass', vol: 0.24, octave: 2, chords: 'G G', pattern: '0 . 2 0 3 . 2 0' },
    ],
  },
  gameover: {
    bpm: 60, once: true,
    tracks: [
      { inst: 'bell', vol: 0.28, notes: 'A4:4 G#4:4 E4:8 | F4:4 D4:4 A3:8' },
      { inst: 'string', vol: 0.1, octave: 3, chords: 'Am Dm', pattern: '012', hold: true },
    ],
  },
};

// 曲を、時刻順の音の並びに直す。{length: 秒, once, events: [{t, d, inst, f, v}]}
export function compile(song) {
  const step = 60 / song.bpm / 4;
  const events = [];
  let bars = 0;
  for (const tr of song.tracks) {
    if (tr.notes) {
      const list = tr.notes.split('|').map((b) => b.trim().split(/\s+/));
      list.forEach((bar, i) => {
        let at = i * BAR;
        for (const token of bar) {
          const [name, len] = token.split(':');
          if (name !== '-') events.push({ t: at * step, d: Number(len) * step, inst: tr.inst, f: pitch(name), v: tr.vol });
          at += Number(len);
        }
        if (at !== (i + 1) * BAR) throw new Error(`${i + 1}小節目の長さが ${at - i * BAR}`);
      });
      bars = Math.max(bars, list.length);
    } else {
      const chords = tr.chords.split(' ');
      chords.forEach((chord, i) => {
        if (tr.hold) {
          for (const n of tr.pattern) events.push({ t: i * BAR * step, d: BAR * step, inst: tr.inst, f: chordTone(chord, Number(n), tr.octave), v: tr.vol });
          return;
        }
        const hits = tr.pattern.split(' ');
        const len = BAR / hits.length;
        hits.forEach((n, k) => {
          if (n !== '.') events.push({ t: (i * BAR + k * len) * step, d: len * step, inst: tr.inst, f: chordTone(chord, Number(n), tr.octave), v: tr.vol });
        });
      });
      bars = Math.max(bars, chords.length);
    }
  }
  if (song.drums) for (let i = 0; i < bars * BAR; i++) {
    const ch = song.drums[i % song.drums.length];
    if (ch !== '.') events.push({ t: i * step, d: step, inst: ch, f: 0, v: 0.2 });
  }
  events.sort((a, b) => a.t - b.t);
  return { length: bars * BAR * step, once: !!song.once, events };
}

// 効果音。層を重ねて作る。w=波形（noise は雑音） f=[はじめ, おわり]の高さ t=開始 d=長さ v=音量
// lp / hp は雑音の高い側・低い側を削る周波数
const n = (w, f0, f1, t, d, v, extra) => ({ w, f: [f0, f1], t, d, v, ...extra });
export const SE = {
  ok: [n('square', 660, 660, 0, 0.05, 0.12), n('square', 990, 990, 0.045, 0.08, 0.12)],
  cancel: [n('square', 520, 520, 0, 0.05, 0.11), n('square', 350, 340, 0.045, 0.09, 0.11)],
  next: [n('triangle', 780, 700, 0, 0.05, 0.16)],
  bad: [n('square', 180, 160, 0, 0.12, 0.13)],
  hit: [n('noise', 0, 0, 0, 0.13, 0.5, { lp: 2600 }), n('square', 210, 60, 0, 0.12, 0.2)],
  crit: [n('noise', 0, 0, 0, 0.07, 0.5, { hp: 2600 }), n('noise', 0, 0, 0.06, 0.28, 0.6, { lp: 1800 }), n('sawtooth', 900, 60, 0, 0.32, 0.2)],
  immune: [n('square', 1500, 1450, 0, 0.05, 0.1), n('triangle', 2300, 2250, 0.02, 0.18, 0.14)],
  weak: [n('square', 880, 1400, 0, 0.09, 0.1), n('square', 1400, 1900, 0.08, 0.12, 0.1)],
  magic: [n('sine', 420, 1300, 0, 0.3, 0.22), n('triangle', 630, 1900, 0.06, 0.3, 0.12)],
  fire: [n('noise', 0, 0, 0, 0.45, 0.42, { lp: 1100 }), n('sawtooth', 130, 300, 0, 0.3, 0.12)],
  ice: [n('triangle', 2100, 2000, 0, 0.12, 0.17), n('triangle', 2700, 2600, 0.08, 0.14, 0.15), n('noise', 0, 0, 0.12, 0.2, 0.2, { hp: 4200 })],
  bolt: [n('noise', 0, 0, 0, 0.06, 0.5, { hp: 1800 }), n('sawtooth', 1500, 70, 0.03, 0.3, 0.2), n('noise', 0, 0, 0.1, 0.35, 0.4, { lp: 700 })],
  light: [n('sine', 1046, 1046, 0, 0.35, 0.16), n('sine', 1568, 1568, 0.07, 0.35, 0.14), n('sine', 2093, 2093, 0.14, 0.4, 0.12)],
  dark: [n('sawtooth', 220, 55, 0, 0.45, 0.17), n('sine', 110, 46, 0, 0.5, 0.3)],
  heal: [n('sine', 660, 660, 0, 0.16, 0.18), n('sine', 830, 830, 0.09, 0.16, 0.18), n('sine', 990, 990, 0.18, 0.3, 0.18)],
  guard: [n('triangle', 330, 330, 0, 0.12, 0.22), n('noise', 0, 0, 0, 0.05, 0.2, { hp: 3000 })],
  hurt: [n('sawtooth', 320, 90, 0, 0.16, 0.2), n('noise', 0, 0, 0, 0.1, 0.32, { lp: 1400 })],
  down: [n('triangle', 392, 370, 0, 0.18, 0.24), n('triangle', 311, 294, 0.16, 0.2, 0.24), n('triangle', 220, 110, 0.34, 0.5, 0.26)],
  revive: [n('sine', 392, 392, 0, 0.18, 0.18), n('sine', 523, 523, 0.12, 0.18, 0.18), n('sine', 659, 659, 0.24, 0.18, 0.18), n('sine', 1046, 1046, 0.36, 0.5, 0.18)],
  defeat: [n('noise', 0, 0, 0, 0.4, 0.34, { lp: 1600 }), n('square', 300, 40, 0, 0.38, 0.13)],
  charge: [n('sawtooth', 70, 240, 0, 0.6, 0.17), n('sine', 60, 120, 0, 0.6, 0.26)],
  levelup: [n('square', 523, 523, 0, 0.09, 0.11), n('square', 698, 698, 0.09, 0.09, 0.11), n('square', 784, 784, 0.18, 0.09, 0.11), n('square', 1175, 1175, 0.27, 0.32, 0.12), n('triangle', 587, 587, 0.27, 0.32, 0.18)],
  chest: [n('noise', 0, 0, 0, 0.08, 0.3, { lp: 900 }), n('triangle', 587, 587, 0.1, 0.12, 0.2), n('triangle', 740, 740, 0.2, 0.12, 0.2), n('triangle', 1109, 1109, 0.3, 0.35, 0.2)],
  buy: [n('square', 1320, 1320, 0, 0.05, 0.1), n('square', 1760, 1760, 0.05, 0.14, 0.1), n('noise', 0, 0, 0.02, 0.06, 0.12, { hp: 5000 })],
  equip: [n('noise', 0, 0, 0, 0.05, 0.3, { hp: 2200 }), n('triangle', 440, 660, 0.03, 0.12, 0.2)],
  run: [n('noise', 0, 0, 0, 0.06, 0.26, { lp: 1500 }), n('noise', 0, 0, 0.09, 0.06, 0.24, { lp: 1500 }), n('noise', 0, 0, 0.18, 0.06, 0.2, { lp: 1500 }), n('triangle', 500, 900, 0, 0.28, 0.12)],
  encounter: [n('sawtooth', 110, 880, 0, 0.22, 0.15), n('sawtooth', 880, 110, 0.2, 0.26, 0.15), n('noise', 0, 0, 0, 0.42, 0.2, { lp: 1200 })],
  move: [n('noise', 0, 0, 0, 0.09, 0.22, { lp: 700 }), n('noise', 0, 0, 0.14, 0.09, 0.2, { lp: 600 })],
  save: [n('sine', 784, 784, 0, 0.1, 0.18), n('sine', 1175, 1175, 0.09, 0.22, 0.18)],
  rest: [n('sine', 523, 523, 0, 0.3, 0.17), n('sine', 440, 440, 0.25, 0.3, 0.17), n('sine', 349, 349, 0.5, 0.6, 0.18)],
  poison: [n('sine', 260, 180, 0, 0.12, 0.2), n('sine', 220, 150, 0.1, 0.14, 0.2)],
  water: [n('noise', 0, 0, 0, 0.7, 0.42, { lp: 900 }), n('noise', 0, 0, 0.15, 0.5, 0.16, { hp: 2400 }), n('sine', 190, 70, 0, 0.5, 0.2)],
  toll: [n('sine', 196, 194, 0, 1.1, 0.26), n('sine', 467, 463, 0, 0.8, 0.12), n('triangle', 784, 780, 0, 0.35, 0.1)],
  soot: [n('noise', 0, 0, 0, 0.5, 0.34, { lp: 700 }), n('sawtooth', 95, 60, 0.05, 0.4, 0.12)],
  join: [n('triangle', 440, 440, 0, 0.14, 0.2), n('triangle', 587, 587, 0.13, 0.14, 0.2), n('triangle', 659, 659, 0.26, 0.14, 0.2), n('triangle', 880, 880, 0.39, 0.45, 0.22)],
};
