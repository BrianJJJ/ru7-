'use client';
import { useMemo } from 'react';
import type { FundingRow, FutTicker } from '@/lib/api';
import { base, num } from '@/lib/format';

/** 資金費率極值：過熱的多頭／空頭擁擠方向，是反向獵殺的線索 */
export function FundingBoard({ funding, tickers }: { funding: FundingRow[]; tickers: FutTicker[] }) {
  const { hot, cold } = useMemo(() => {
    const liquid = new Set(tickers.filter((t) => num(t.quoteVolume) >= 10_000_000).map((t) => t.symbol));
    const list = funding.filter((f) => !f.ut && liquid.has(f.symbol)).map((f) => ({ s: f.symbol, r: num(f.lastFundingRate) * 100 }));
    list.sort((a, b) => b.r - a.r);
    return { hot: list.slice(0, 6), cold: list.slice(-6).reverse() };
  }, [funding, tickers]);

  const Row = ({ s, r }: { s: string; r: number }) => (
    <li><span className="sym">{base(s)}</span><span className={`mono ${r >= 0 ? 'up' : 'down'}`}>{r >= 0 ? '+' : ''}{r.toFixed(4)}%</span></li>
  );
  return (
    <div className="funding">
      <div>
        <h3 className="col-h up">多頭擁擠 · 空方獵物</h3>
        <ul>{hot.map((x) => <Row key={x.s} {...x} />)}</ul>
      </div>
      <div>
        <h3 className="col-h down">空頭擁擠 · 軋空候選</h3>
        <ul>{cold.map((x) => <Row key={x.s} {...x} />)}</ul>
      </div>
    </div>
  );
}
