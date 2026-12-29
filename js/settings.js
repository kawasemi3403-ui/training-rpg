// 端末ごとの設定（音、戦闘の速さ）。セーブデータとは別の場所に保存し、書き出しにも含めない。
export const SETTINGS_KEY = 'training-rpg:settings';
const DEFAULTS = { music: true, se: true, fast: false };

function read() {
  try {
    const raw = JSON.parse(globalThis.localStorage.getItem(SETTINGS_KEY));
    // 知っている項目の、正しい型の値だけを使う
    return Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, typeof raw?.[k] === 'boolean' ? raw[k] : v]));
  } catch { return { ...DEFAULTS }; }
}
export const settings = read();

export function setSetting(key, value) {
  settings[key] = value;
  try { globalThis.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* この場だけ切り替える */ }
}
