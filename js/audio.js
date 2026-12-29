// 音を鳴らす。曲と効果音のデータは music.js。
// iPhoneのSafariは、画面に触れるまで音を出せない。そのため最初のタップで用意し、
// 別アプリから戻って止まっていたら、次のタップで再開する。
import { SE, SONGS, compile } from './music.js';
import { setSetting, settings } from './settings.js';

const AHEAD = 0.3;       // 何秒先まで予約するか
const TICK_MS = 80;
const FADE = 0.25;

let ctx = null;
let bus = null;          // {music, se, noise, waves}
let wanted = null;       // いま流れているべき曲
let playing = null;      // {id, song, gain, start, next}
const compiled = {};
const resumeAt = {};     // 戦闘から戻ったとき、続きから流すための位置

// ---- 出口と楽器 ----
function pulse(c, duty) {
  const real = new Float32Array(24);
  const imag = new Float32Array(24);
  for (let k = 1; k < 24; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(Math.PI * k * duty);
  return c.createPeriodicWave(real, imag);
}
// c は AudioContext か、テスト用の OfflineAudioContext
export function buildBus(c) {
  const out = c.createDynamicsCompressor();
  out.threshold.value = -9; out.knee.value = 6; out.ratio.value = 14; out.attack.value = 0.002;
  const master = c.createGain();
  master.gain.value = 0.8; // 曲と効果音が重なっても割れないための余裕
  out.connect(master); master.connect(c.destination);
  const music = c.createGain();
  const se = c.createGain();
  music.gain.value = 0.5; se.gain.value = 2.2; // 効果音が曲に埋もれないようにする
  music.connect(out); se.connect(out);
  // 曲だけに薄いこだまをかける
  const echo = c.createDelay(1);
  const back = c.createGain();
  const wet = c.createGain();
  echo.delayTime.value = 0.27; back.gain.value = 0.3; wet.gain.value = 0.22;
  music.connect(echo); echo.connect(back); back.connect(echo); echo.connect(wet); wet.connect(out);
  const noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const data = noise.getChannelData(0);
  let seed = 9;
  for (let i = 0; i < data.length; i++) { seed = (seed * 16807) % 2147483647; data[i] = (seed / 2147483647) * 2 - 1; }
  return { music, se, noise, waves: { lead: pulse(c, 0.25), organ: pulse(c, 0.5) } };
}

// attack: 立ち上がり / keep: 伸ばしている間の音量 / decay: 弾いた音が消えるまでの秒数
const INST = {
  lead: { wave: 'lead', attack: 0.012, keep: 0.7, release: 0.06, vibrato: true },
  flute: { type: 'triangle', attack: 0.05, keep: 0.85, release: 0.12, vibrato: true },
  string: { type: 'sawtooth', attack: 0.14, keep: 0.9, release: 0.3, lp: 1300, detune: 7 },
  organ: { wave: 'organ', attack: 0.03, keep: 0.9, release: 0.1, detune: 5 },
  bass: { type: 'triangle', attack: 0.008, keep: 0.75, release: 0.05 },
  harp: { type: 'triangle', attack: 0.004, decay: 0.7 },
  bell: { type: 'sine', attack: 0.004, decay: 1.9, partial: 3.01 },
};
const DRUM = {
  k: [['sine', 130, 42, 0.16, 1.7]], s: [['noise', 1100, 0, 0.13, 0.8], ['triangle', 210, 120, 0.08, 0.6]],
  h: [['noise', 6500, 0, 0.04, 0.3]], t: [['sine', 190, 80, 0.18, 1.2]], c: [['noise', 4200, 0, 0.7, 0.6]],
};

function osc(c, spec, f, detune = 0) {
  const o = c.createOscillator();
  if (spec.wave) o.setPeriodicWave(bus.waves[spec.wave]); else o.type = spec.type;
  o.frequency.value = f; o.detune.value = detune;
  return o;
}
function noiseSource(c, b, { lp, hp }) {
  const src = c.createBufferSource();
  src.buffer = b.noise; src.loop = true;
  if (!lp && !hp) return [src, src];
  const filter = c.createBiquadFilter();
  filter.type = lp ? 'lowpass' : 'highpass'; filter.frequency.value = lp ?? hp;
  src.connect(filter);
  return [src, filter];
}

function playNote(c, b, dest, e, at) {
  const g = c.createGain();
  g.connect(dest);
  if (DRUM[e.inst]) {
    for (const [w, f0, f1, d, v] of DRUM[e.inst]) {
      const env = c.createGain();
      env.gain.setValueAtTime(e.v * v, at);
      env.gain.exponentialRampToValueAtTime(0.0008, at + d);
      env.connect(g);
      const [src, last] = w === 'noise' ? noiseSource(c, b, { hp: f0 }) : [c.createOscillator()].flatMap((o) => { o.type = w; return [o, o]; });
      if (w !== 'noise') { src.frequency.setValueAtTime(f0, at); src.frequency.exponentialRampToValueAtTime(f1, at + d); }
      last.connect(env); src.start(at); src.stop(at + d + 0.02);
    }
    return;
  }
  const spec = INST[e.inst];
  const end = spec.decay ? at + spec.decay : at + e.d * 0.94 + spec.release;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(e.v, at + spec.attack);
  if (spec.decay) g.gain.exponentialRampToValueAtTime(0.0008, end);
  else {
    const off = Math.max(at + spec.attack + 0.01, at + e.d * 0.94);
    g.gain.linearRampToValueAtTime(e.v * spec.keep, off);
    g.gain.linearRampToValueAtTime(0.0001, end);
  }
  let into = g;
  if (spec.lp) { into = c.createBiquadFilter(); into.type = 'lowpass'; into.frequency.value = spec.lp; into.connect(g); }
  const voices = spec.detune ? [osc(c, spec, e.f, spec.detune), osc(c, spec, e.f, -spec.detune)] : [osc(c, spec, e.f)];
  if (spec.partial) {
    const p = osc(c, spec, e.f * spec.partial);
    const q = c.createGain(); q.gain.value = 0.18;
    p.connect(q); q.connect(g); p.start(at); p.stop(at + spec.decay * 0.5);
  }
  if (spec.vibrato && e.d > 0.45) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 5.2;
    depth.gain.setValueAtTime(0, at + 0.2); depth.gain.linearRampToValueAtTime(9, at + 0.5);
    lfo.connect(depth);
    for (const o of voices) depth.connect(o.detune);
    lfo.start(at); lfo.stop(end);
  }
  for (const o of voices) { o.connect(into); o.start(at); o.stop(end); }
}

function playLayers(c, b, layers, at) {
  for (const { w, f: [f0, f1], t, d, v, lp, hp } of layers) {
    const g = c.createGain();
    g.connect(b.se);
    g.gain.setValueAtTime(v, at + t);
    g.gain.exponentialRampToValueAtTime(0.0008, at + t + d);
    let src;
    if (w === 'noise') { let last; [src, last] = noiseSource(c, b, { lp, hp }); last.connect(g); }
    else {
      src = c.createOscillator(); src.type = w;
      src.frequency.setValueAtTime(f0, at + t); src.frequency.exponentialRampToValueAtTime(f1, at + t + d);
      src.connect(g);
    }
    src.start(at + t); src.stop(at + t + d + 0.02);
  }
}

// ---- 曲の進行 ----
const songOf = (id) => (compiled[id] ??= compile(SONGS[id]));

function stopSong() {
  if (!playing) return;
  const { gain, id, song, start } = playing;
  if (!song.once) resumeAt[id] = (ctx.currentTime - start) % song.length;
  const now = ctx.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + FADE);
  setTimeout(() => gain.disconnect(), (FADE + 0.4) * 1000);
  playing = null;
}
function startSong(id, from = 0) {
  const song = songOf(id);
  const gain = ctx.createGain();
  gain.connect(bus.music);
  const start = ctx.currentTime + 0.06 - from;
  playing = { id, song, gain, start, next: Math.max(0, song.events.findIndex((e) => e.t >= from)) };
  tick();
}
// 流すべき曲と、実際に流れている曲を合わせる
function sync(from = 0) {
  if (!ctx) return;
  if (playing && (playing.id !== wanted || !settings.music)) stopSong();
  if (!playing && wanted && settings.music) startSong(wanted, from);
}
function tick() {
  if (!ctx || !playing || ctx.state !== 'running') return;
  const { song, gain } = playing;
  const now = ctx.currentTime;
  for (;;) {
    if (playing.next >= song.events.length) {
      if (song.once) { if (now > playing.start + song.length + 2) { wanted = null; stopSong(); } return; }
      playing.next = 0; playing.start += song.length;
    }
    const e = song.events[playing.next];
    const at = playing.start + e.t;
    if (at > now + AHEAD) return;
    // 処理が止まっていた間の音は、まとめて鳴らさず飛ばす
    if (at > now - 0.03) playNote(ctx, bus, gain, e, Math.max(at, now));
    playing.next++;
  }
}

// 曲を切り替える。同じ曲ならそのまま続ける。keep なら前に止めた所から流す
export function playMusic(id, { keep = false } = {}) {
  if (wanted === id) return;
  wanted = id;
  sync(keep ? resumeAt[id] ?? 0 : 0);
}
export function playSe(id) {
  if (!ctx || !settings.se || !SE[id] || document.hidden) return;
  // 止まっている間の音をためない（再開の直後に鳴る分だけは通す）
  if (ctx.state !== 'running' && performance.now() - wokeAt > 300) return;
  lastSe = id;
  playLayers(ctx, bus, SE[id], ctx.currentTime + 0.005);
}
let lastSe = null;

export function setAudio(key, on) {
  setSetting(key, on);
  if (key === 'music') sync();
}
// 状態の確認用（テストと、設定画面の案内に使う）
export const audioState = () => ({ state: ctx?.state ?? 'none', wanted, playing: playing?.id ?? null, lastSe });

// ---- iPhone対応 ----
let probing = false;
let wokeAt = -1000;
function wake() {
  wokeAt = performance.now();
  if (!ctx) {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return;
    try { ctx = new Context(); bus = buildBus(ctx); } catch { ctx = null; return; }
    ctx.addEventListener?.('statechange', tick);
    playing = null;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  sync();
  // 復帰後に「動いている」と言いながら時計が止まることがある。その場合は作り直しに備える
  if (probing) return;
  probing = true;
  const target = ctx;
  const before = target.currentTime;
  setTimeout(() => {
    probing = false;
    if (target !== ctx || document.hidden || target.state !== 'running' || target.currentTime > before) return;
    ctx = null; bus = null; playing = null;
    target.close?.().catch(() => {});
  }, 600);
}

export function initAudio() {
  for (const type of ['touchend', 'pointerup', 'click', 'keydown']) document.addEventListener(type, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {}); // 許されなければ、次のタップで再開する
  });
  // ボタンの音はここでまとめて付ける。data-se で個別に変えられる（none なら無音）
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('button');
    if (!b || b.disabled || b.closest('#pad')) return;
    const se = b.dataset.se ?? (b.classList.contains('quiet') ? 'cancel' : 'ok');
    if (se !== 'none') playSe(se);
  }, { capture: true });
  setInterval(tick, TICK_MS);
}

// 曲や効果音を音声データにする（テスト用。画面のどこからも呼ばない）
export async function render(kind, id, over = []) {
  const song = kind === 'song' ? songOf(id) : null;
  const seconds = song ? song.length : 2;
  const c = new OfflineAudioContext(1, Math.ceil(seconds * 22050), 22050);
  const keep = bus;
  bus = buildBus(c);
  try {
    if (song) { for (const e of song.events) if (e.t < seconds) playNote(c, bus, bus.music, e, e.t); over.forEach((x, i) => playLayers(c, bus, SE[x], 2 + i)); }
    else playLayers(c, bus, SE[id], 0);
  } finally { bus = keep; }
  const data = (await c.startRendering()).getChannelData(0);
  let peak = 0;
  let sum = 0;
  for (const v of data) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  return { peak, rms: Math.sqrt(sum / data.length) };
}
