export const num = (s: string | number) => (typeof s === 'number' ? s : parseFloat(s));

export function fmtPrice(p: number): string {
  if (!isFinite(p)) return '—';
  if (p >= 1000) return p.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (p >= 1) return p.toFixed(3);
  return p.toPrecision(4);
}

export function fmtUsd(v: number): string {
  if (!isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

export const fmtPct = (v: number, digits = 2) => `${v > 0 ? '+' : ''}${v.toFixed(digits)}%`;
export const base = (symbol: string) => symbol.replace(/USDT$/, '');

/** 依漲跌幅給獵人等級：|Δ| 越大越高階 */
export function rankOf(changePct: number): 'S' | 'A' | 'B' | 'C' | 'D' | 'E' {
  const a = Math.abs(changePct);
  if (a >= 30) return 'S';
  if (a >= 15) return 'A';
  if (a >= 8) return 'B';
  if (a >= 4) return 'C';
  if (a >= 1.5) return 'D';
  return 'E';
}
