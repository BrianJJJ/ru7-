export const num = (s: string | number | null | undefined) => (typeof s === 'number' ? s : parseFloat(String(s ?? 'NaN')));
export const base = (symbol: string) => symbol.replace(/USDT$/, '');

export function fmtPrice(p: number): string {
  if (!isFinite(p)) return '—';
  if (p >= 1000) return p.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (p >= 1) return p.toFixed(3);
  return p.toPrecision(4);
}

export function fmtUsd(v: number, sign = false): string {
  if (!isFinite(v)) return '—';
  const a = Math.abs(v);
  const s = v < 0 ? '-' : sign ? '+' : '';
  if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${s}$${(a / 1e3).toFixed(1)}K`;
  return `${s}$${a.toFixed(0)}`;
}

export const fmtPct = (v: number, digits = 2) => `${v > 0 ? '+' : ''}${v.toFixed(digits)}%`;

/** HH:MM:SS（台北時間） */
export const hms = (t: number | Date = Date.now()) =>
  new Date(t).toLocaleTimeString('zh-TW', { hour12: false, timeZone: 'Asia/Taipei' });

const BARS = '▁▂▃▄▅▆▇█';
/** ASCII 走勢 ▁▂▃▄▅▆▇█ */
export function spark(values: number[], width = 16): string {
  const v = values.filter((x) => isFinite(x));
  if (v.length < 2) return '';
  const step = Math.max(1, Math.floor(v.length / width));
  const s = v.filter((_, i) => i % step === 0 || i === v.length - 1).slice(-width);
  const lo = Math.min(...s), hi = Math.max(...s);
  return s.map((x) => BARS[hi === lo ? 3 : Math.round(((x - lo) / (hi - lo)) * 7)]).join('');
}

export const shortAddr = (a: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '');

/** 後端部分訊息是簡體，常用字轉繁體 */
const S2T: Record<string, string> = { 动: '動', 买: '買', 卖: '賣', 仓: '倉', 额: '額', 净: '淨', 偏: '偏', 资: '資', 金: '金', 费: '費', 涨: '漲', 跌: '跌', 爆: '爆', 单: '單', 链: '鏈', 稳: '穩', 币: '幣', 资金: '資金' };
export const toTW = (s: string) => s.replace(/[动买卖仓额净资费涨单链稳币]/g, (c) => S2T[c] ?? c);
