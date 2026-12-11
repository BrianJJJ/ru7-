'use client';
import { useMemo, useState } from 'react';
import type { FutTicker } from '@/lib/api';
import { base, fmtPct, fmtPrice, fmtUsd, num, rankOf } from '@/lib/format';
import { RankBadge } from './SystemWindow';

const MIN_VOL = 5_000_000; // 過濾流動性太低的雜訊幣

/** Gate 偵測：24h 漲跌幅異常的合約，依強度給 E~S 等級 */
export function GateScanner({ tickers }: { tickers: FutTicker[] }) {
  const [side, setSide] = useState<'up' | 'down'>('up');
  const rows = useMemo(() => {
    const list = tickers.filter((t) => !t.ut && num(t.quoteVolume) >= MIN_VOL);
    list.sort((a, b) => (side === 'up' ? 1 : -1) * (num(b.priceChangePercent) - num(a.priceChangePercent)));
    return list.slice(0, 12);
  }, [tickers, side]);

  return (
    <>
      <div className="tabs">
        <button className={side === 'up' ? 'on' : ''} onClick={() => setSide('up')}>▲ 紅門（強勢）</button>
        <button className={side === 'down' ? 'on' : ''} onClick={() => setSide('down')}>▼ 黑門（弱勢）</button>
      </div>
      <table className="grid-table">
        <thead><tr><th>RANK</th><th>目標</th><th className="r">價格</th><th className="r">24h</th><th className="r">成交額</th></tr></thead>
        <tbody>
          {rows.map((t) => {
            const chg = num(t.priceChangePercent);
            return (
              <tr key={t.symbol}>
                <td><RankBadge rank={rankOf(chg)} /></td>
                <td className="sym">{base(t.symbol)}</td>
                <td className="r mono">{fmtPrice(num(t.lastPrice))}</td>
                <td className={`r mono ${chg >= 0 ? 'up' : 'down'}`}>{fmtPct(chg)}</td>
                <td className="r mono muted">{fmtUsd(num(t.quoteVolume))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="muted small">僅列 24h 成交額 ≥ $5M 的加密永續，已排除代幣化股票／商品。</div>
    </>
  );
}
