'use client';
import type { FutTicker } from '@/lib/api';
import { fmtUsd, num } from '@/lib/format';

/** 市場脈搏：上漲家數比例、總成交額、平均漲跌 */
export function MarketPulse({ tickers }: { tickers: FutTicker[] }) {
  const crypto = tickers.filter((t) => !t.ut);
  const up = crypto.filter((t) => num(t.priceChangePercent) > 0).length;
  const breadth = crypto.length ? (up / crypto.length) * 100 : 0;
  const vol = crypto.reduce((s, t) => s + num(t.quoteVolume), 0);
  const avg = crypto.length ? crypto.reduce((s, t) => s + num(t.priceChangePercent), 0) / crypto.length : 0;
  const stat = (label: string, value: string, cls = '') => (
    <div className="stat"><div className="stat-lbl">{label}</div><div className={`stat-val ${cls}`}>{value}</div></div>
  );
  return (
    <div className="pulse">
      {stat('上漲比例', `${breadth.toFixed(0)}%`, breadth >= 50 ? 'up' : 'down')}
      {stat('平均漲跌', `${avg >= 0 ? '+' : ''}${avg.toFixed(2)}%`, avg >= 0 ? 'up' : 'down')}
      {stat('合約總成交', fmtUsd(vol))}
      {stat('追蹤合約數', String(crypto.length))}
      <div className="breadth-bar"><div style={{ width: `${breadth}%` }} /></div>
    </div>
  );
}
