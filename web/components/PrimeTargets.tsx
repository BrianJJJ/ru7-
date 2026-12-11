'use client';
import type { FutTicker } from '@/lib/api';
import { base, fmtPct, fmtPrice, fmtUsd, num } from '@/lib/format';

const PRIMES = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'TONUSDT'];

/** 主要目標：BTC / ETH / SOL / TON 的 HUD 讀數 */
export function PrimeTargets({ tickers }: { tickers: FutTicker[] }) {
  const map = new Map(tickers.map((t) => [t.symbol, t]));
  return (
    <div className="prime-grid">
      {PRIMES.map((s) => {
        const t = map.get(s);
        if (!t) return <div key={s} className="prime-card dim">{base(s)} · NO SIGNAL</div>;
        const chg = num(t.priceChangePercent);
        const hi = num(t.highPrice), lo = num(t.lowPrice), last = num(t.lastPrice);
        const pos = hi > lo ? ((last - lo) / (hi - lo)) * 100 : 50;
        return (
          <div key={s} className={`prime-card ${chg >= 0 ? 'up' : 'down'}`}>
            <div className="prime-sym">{base(s)}<span>/USDT PERP</span></div>
            <div className="prime-price">{fmtPrice(last)}</div>
            <div className="prime-chg">{fmtPct(chg)}</div>
            <div className="range" title="24h 區間位置">
              <div className="range-track"><div className="range-pin" style={{ left: `${pos}%` }} /></div>
              <div className="range-lbl"><span>L {fmtPrice(lo)}</span><span>H {fmtPrice(hi)}</span></div>
            </div>
            <div className="prime-vol">24h VOL {fmtUsd(num(t.quoteVolume))}</div>
          </div>
        );
      })}
    </div>
  );
}
