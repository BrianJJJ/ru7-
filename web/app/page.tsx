'use client';
import { useMemo } from 'react';
import { fetchBinance, fetchCloses, fetchFng, fetchSpotCloses, fetchTicker, type FutTicker } from '@/lib/api';
import { usePoll } from '@/lib/usePoll';
import { base, fmtPct, fmtPrice, fmtUsd, hms, num } from '@/lib/format';
import { TerminalWindow, pollStatus } from '@/components/console/TerminalWindow';
import { MetricTile } from '@/components/console/MetricTile';
import { LogStream, C, R, type LogLine } from '@/components/console/LogStream';
import { Progress } from '@/components/console/Progress';
import { DataTable } from '@/components/console/DataTable';
import { Delta } from '@/components/console/Delta';
import { ErrLine, Loading, PageHead } from '@/components/console/PageHead';
import Link from 'next/link';
import { SymLink } from '@/components/console/SymLink';
import { Spark } from '@/components/console/Spark';

const PRIMES = ['BTC', 'ETH', 'SOL', 'TON'];
const ZH: Record<string, string> = { 'Extreme Fear': '極度恐懼', Fear: '恐懼', Neutral: '中性', Greed: '貪婪', 'Extreme Greed': '極度貪婪' };

export default function Overview() {
  const bn = usePoll(fetchBinance, 15_000);
  const kl = usePoll(() => fetchCloses(PRIMES, '1h', 24), 300_000);
  const fng = usePoll(() => fetchFng(30), 300_000);
  // TON 等不在 Binance USDT-M 合約的主要標的：改抓現貨 ticker 與 K 線
  const spotPrimes = usePoll(async () => {
    const have = new Set((bn.data?.tickers ?? []).map((t) => base(t.symbol)));
    const missing = bn.data ? PRIMES.filter((s) => !have.has(s)) : [];
    const rows = await Promise.all(missing.map(async (s) => {
      const [t, closes] = await Promise.all([fetchTicker(`${s}USDT`).catch(() => null), fetchSpotCloses(`${s}USDT`).catch(() => [])]);
      return [s, { t, closes }] as const;
    }));
    return Object.fromEntries(rows);
  }, 60_000, bn.data ? 'ready' : 'wait');

  const crypto = useMemo(() => (bn.data?.tickers ?? []).filter((t) => !t.ut), [bn.data]);
  const liquid = useMemo(() => crypto.filter((t) => num(t.quoteVolume) >= 5e6), [crypto]);
  const tmap = useMemo(() => new Map(crypto.map((t) => [base(t.symbol), t])), [crypto]);
  const up = crypto.filter((t) => num(t.priceChangePercent) > 0).length;
  const breadth = crypto.length ? (up / crypto.length) * 100 : 0;

  const movers = useMemo(() => [...liquid].sort((a, b) => Math.abs(num(b.priceChangePercent)) - Math.abs(num(a.priceChangePercent))).slice(0, 10), [liquid]);
  const funding = useMemo(() => {
    const liq = new Set(crypto.filter((t) => num(t.quoteVolume) >= 1e7).map((t) => t.symbol));
    return (bn.data?.funding ?? []).filter((f) => !f.ut && liq.has(f.symbol)).map((f) => ({ s: base(f.symbol), r: num(f.lastFundingRate) * 100 })).sort((a, b) => b.r - a.r);
  }, [bn.data, crypto]);

  const log = useMemo<LogLine[]>(() => {
    if (!bn.data) return [];
    const t = hms(bn.updatedAt ?? Date.now());
    const out: LogLine[] = [{ t, level: 'OK', msg: <>watcher ready · 掃描 <C>{crypto.length}</C> 檔 USDT 永續</> }];
    out.push({ t, level: 'INFO', msg: <>市場寬度 <C>{breadth.toFixed(0)}%</C> 上漲 → <R>{breadth >= 60 ? '多頭主導' : breadth <= 40 ? '空頭主導' : '多空拉鋸'}</R></> });
    const g = [...liquid].sort((a, b) => num(b.priceChangePercent) - num(a.priceChangePercent));
    g.slice(0, 3).forEach((x) => out.push({ t, level: num(x.priceChangePercent) >= 15 ? 'WARN' : 'INFO', msg: <><C>{base(x.symbol)}</C> 24h <span className="up">▲ {fmtPct(num(x.priceChangePercent))}</span> · 量 <C>{fmtUsd(num(x.quoteVolume))}</C></> }));
    g.slice(-2).reverse().forEach((x) => out.push({ t, level: num(x.priceChangePercent) <= -15 ? 'WARN' : 'INFO', msg: <><C>{base(x.symbol)}</C> 24h <span className="down">▼ {fmtPct(num(x.priceChangePercent))}</span> · 量 <C>{fmtUsd(num(x.quoteVolume))}</C></> }));
    const hot = funding[0], cold = funding[funding.length - 1];
    if (hot && hot.r >= 0.05) out.push({ t, level: 'WARN', msg: <>資金費率過熱 <C>{hot.s}</C> <C>{fmtPct(hot.r, 4)}</C> → 多單擁擠，留意多殺多</> });
    if (cold && cold.r <= -0.05) out.push({ t, level: 'WARN', msg: <>資金費率深負 <C>{cold.s}</C> <C>{fmtPct(cold.r, 4)}</C> → 空單擁擠，軋空候選</> });
    if (fng.data?.data?.[0]) {
      const v = +fng.data.data[0].value;
      out.push({ t, level: v <= 20 || v >= 80 ? 'WARN' : 'INFO', msg: <>恐懼貪婪 <C>{v}</C> · {ZH[fng.data.data[0].value_classification] ?? fng.data.data[0].value_classification}</> });
    }
    return out;
  }, [bn.data, bn.updatedAt, crypto.length, breadth, liquid, funding, fng.data]);

  const fngNow = fng.data?.data?.[0] ? +fng.data.data[0].value : null;
  const fngSeries = (fng.data?.data ?? []).map((d) => +d.value).reverse();

  return (
    <>
      <PageHead title="市場總覽" path="~" cmd="watch --pairs BTC,ETH,SOL,TON --interval 15s">
        先看主要標的與市場寬度，再看異動與擁擠方向。
      </PageHead>

      <TerminalWindow path="~/prime" process="ticker --perp" status={pollStatus(bn)} focus source="Binance USDT-M · klines 1h×24" updatedAt={bn.updatedAt}>
        {bn.error ? <ErrLine error={bn.error} /> : bn.loading ? <Loading /> : (
          <div className="metric-grid">
            {PRIMES.map((s) => {
              const sp = spotPrimes.data?.[s];
              const t = tmap.get(s) ?? (sp?.t ? { ...sp.t, symbol: `${s}USDT` } : undefined);
              const closes = kl.data?.data?.[s] ?? sp?.closes ?? [];
              return (
                <Link key={s} href={`/token?s=${s}`} className="sym-link-tile"><MetricTile
                  label={`${s}/USDT${!tmap.get(s) && sp?.t ? ' · SPOT' : ''}`}
                  value={t ? fmtPrice(num(t.lastPrice)) : '—'}
                  delta={t ? num(t.priceChangePercent) : null}
                  sparkline={<Spark values={closes} />}
                  sub={t ? <>L {fmtPrice(num(t.lowPrice))} · H {fmtPrice(num(t.highPrice))} · VOL {fmtUsd(num(t.quoteVolume))}</> : 'no signal'}
                /></Link>
              );
            })}
          </div>
        )}
      </TerminalWindow>

      <TerminalWindow className="c-7" path="~/log" process="tail -f market.log" status={pollStatus(bn)} source="Binance · alternative.me" updatedAt={bn.updatedAt}>
        {bn.loading ? <Loading /> : <LogStream lines={log} />}
      </TerminalWindow>

      <TerminalWindow className="c-5" path="~/sentiment" process="gauge" status={pollStatus(fng)} source="alternative.me · Binance" updatedAt={fng.updatedAt}>
        <div className="stack">
          {fngNow != null ? <Progress label="fear/greed" value={fngNow} /> : fng.error ? <ErrLine error={fng.error} /> : <Loading />}
          <Progress label="breadth" value={breadth} />
          <dl className="kv">
            <dt>&gt; 30d fng</dt><dd className="c-accent"><Spark values={fngSeries} height={20} /></dd>
            <dt>&gt; 上漲/總數</dt><dd>{up} / {crypto.length}</dd>
            <dt>&gt; 合約總成交</dt><dd>{fmtUsd(crypto.reduce((s, t) => s + num(t.quoteVolume), 0))}</dd>
          </dl>
        </div>
      </TerminalWindow>

      <TerminalWindow className="c-6" path="~/movers" process="sort -k chg | head -10" status={pollStatus(bn)} source="Binance · 24h 成交額 ≥ $5M" updatedAt={bn.updatedAt}>
        <DataTable<FutTicker>
          rows={movers}
          rowKey={(r) => r.symbol}
          cols={[
            { key: 's', head: 'symbol', kind: 'sym', render: (r) => <SymLink sym={r.symbol} /> },
            { key: 'p', head: 'last', kind: 'num', render: (r) => fmtPrice(num(r.lastPrice)) },
            { key: 'c', head: '24h', kind: 'num', render: (r) => <Delta value={num(r.priceChangePercent)} /> },
            { key: 'v', head: 'vol', kind: 'num', render: (r) => fmtUsd(num(r.quoteVolume)) },
          ]}
        />
      </TerminalWindow>

      <TerminalWindow className="c-6" path="~/funding" process="rank --extreme" status={pollStatus(bn)} source="Binance premiumIndex · 成交額 ≥ $10M" updatedAt={bn.updatedAt}>
        <div className="split">
          {[
            { h: '多單擁擠', rows: funding.slice(0, 8) },
            { h: '空單擁擠', rows: funding.slice(-8).reverse() },
          ].map((g) => (
            <div key={g.h}>
              <h3 className="sub-h"># {g.h}</h3>
              <DataTable
                rows={g.rows}
                rowKey={(r) => r.s}
                cols={[
                  { key: 's', head: 'symbol', kind: 'sym', render: (r) => <SymLink sym={r.s} /> },
                  { key: 'r', head: 'rate', kind: 'num', render: (r) => <Delta value={r.r} digits={4} /> },
                ]}
              />
            </div>
          ))}
        </div>
      </TerminalWindow>
    </>
  );
}
