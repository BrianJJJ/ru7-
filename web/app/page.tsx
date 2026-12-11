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
import { StatusBadge } from '@/components/console/StatusBadge';

const PRIMES = ['BTC', 'ETH', 'SOL', 'TON'];
const HERO = PRIMES[0];
const MINORS = PRIMES.slice(1);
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

  const prime = (s: string) => {
    const sp = spotPrimes.data?.[s];
    const fut = tmap.get(s);
    const t = fut ?? (sp?.t ? { ...sp.t, symbol: `${s}USDT` } : undefined);
    return { t, spot: !fut && !!sp?.t, closes: kl.data?.data?.[s] ?? sp?.closes ?? [] };
  };

  /** 觀點卡：寬度 + 恐懼貪婪 + BTC 日內位置 → 一句結論 + 條件 */
  const view = useMemo(() => {
    const b = tmap.get(HERO);
    if (!b || !crypto.length) return null;
    const lo = num(b.lowPrice), hi = num(b.highPrice), px = num(b.lastPrice);
    const pos = hi > lo ? (px - lo) / (hi - lo) : 0.5;
    const f = fng.data?.data?.[0] ? +fng.data.data[0].value : 50;
    const L = fmtPrice(lo), H = fmtPrice(hi);
    if (breadth <= 40) return {
      pos, f, tone: 'WARN' as const, tag: '偏空',
      main: f <= 20 ? `空方主導，但情緒已到極度恐懼（${f}），留意反彈。` : `空方主導，僅 ${breadth.toFixed(0)}% 合約上漲。`,
      cond: `BTC 站回 ${H} → 轉強；跌破 ${L} → 弱勢延續，重新評估。`,
    };
    if (breadth >= 60) return {
      pos, f, tone: 'OK' as const, tag: '偏多',
      main: f >= 80 ? `多方主導，但情緒過熱（${f}），追價要小心。` : `多方主導，${breadth.toFixed(0)}% 合約上漲。`,
      cond: `守住 BTC ${L} → 趨勢延續；失守 → 重新評估。`,
    };
    return {
      pos, f, tone: 'INFO' as const, tag: '拉鋸',
      main: `多空拉鋸，BTC 位於日內區間 ${(pos * 100).toFixed(0)}%。`,
      cond: `突破 ${H} → 偏多；跌破 ${L} → 偏空，區間內不追價。`,
    };
  }, [tmap, crypto.length, breadth, fng.data]);

  const fngNow = fng.data?.data?.[0] ? +fng.data.data[0].value : null;
  const fngSeries = (fng.data?.data ?? []).map((d) => +d.value).reverse();

  return (
    <>
      <PageHead title="市場總覽" path="~" cmd="watch --pairs BTC,ETH,SOL,TON --interval 15s">
        先看主要標的與市場寬度，再看異動與擁擠方向。
      </PageHead>

      <TerminalWindow className="c-8 hero" path="~/prime" label={`${HERO} / USDT`} process="ticker --perp" status={pollStatus(bn)} focus source="Binance USDT-M · klines 1h×24" updatedAt={bn.updatedAt}>
        {bn.error ? <ErrLine error={bn.error} /> : bn.loading ? <Loading /> : (() => {
          const p = prime(HERO);
          return (
            <div className="hero-body">
              <div className="hero-num">
                <span className="hero-val">{p.t ? fmtPrice(num(p.t.lastPrice)) : '—'}</span>
                <Delta value={p.t ? num(p.t.priceChangePercent) : null} />
              </div>
              <div className="hero-spark"><Spark values={p.closes} height={120} /></div>
              {p.t && <div className="hero-sub muted">24h 低 {fmtPrice(num(p.t.lowPrice))} · 高 {fmtPrice(num(p.t.highPrice))} · 成交額 {fmtUsd(num(p.t.quoteVolume))}</div>}
              <div className="btn-row hero-actions">
                <Link href={`/token?s=${HERO}`} className="btn btn-primary"><i className="br">[ </i><span className="btn-t">開啟圖表</span><i className="br"> ]</i></Link>
                <Link href="/quests" className="btn"><i className="br">[ </i><span className="btn-t">設定價格任務</span><i className="br"> ]</i></Link>
              </div>
            </div>
          );
        })()}
      </TerminalWindow>

      <div className="c-4 side-stack">
        {MINORS.map((s) => {
          const p = prime(s);
          return (
            <Link key={s} href={`/token?s=${s}`} className="sym-link-tile">
              <section className="term mini">
                <MetricTile
                  label={`${s}/USDT${p.spot ? ' · SPOT' : ''}`}
                  value={p.t ? fmtPrice(num(p.t.lastPrice)) : '—'}
                  delta={p.t ? num(p.t.priceChangePercent) : null}
                  sparkline={<Spark values={p.closes} />}
                />
              </section>
            </Link>
          );
        })}
      </div>

      <section className="term c-4 view-card">
        <header className="term-bar"><span className="term-title"><span className="term-label">今日觀點</span><span className="p-path glass-hide">~/view</span></span>{view && <StatusBadge status={view.tone}>{view.tag}</StatusBadge>}</header>
        <div className="term-body">
          {view ? (
            <>
              <p className="view-main">{view.main}</p>
              <p className="view-cond">{view.cond}</p>
              <div className="stack view-meters">
                <Progress label="BTC 日內位置" value={view.pos * 100} />
                <Progress label="上漲家數" value={breadth} />
                <Progress label="恐懼貪婪" value={view.f} />
              </div>
            </>
          ) : <Loading />}
        </div>
        <footer className="term-src">src: 市場寬度 · 恐懼貪婪 · BTC 日內區間（規則判讀，非投資建議）</footer>
      </section>

      <TerminalWindow className="c-8" path="~/log" process="tail -f market.log" status={pollStatus(bn)} source="Binance · alternative.me" updatedAt={bn.updatedAt}>
        {bn.loading ? <Loading /> : <LogStream lines={log} />}
      </TerminalWindow>

      <TerminalWindow className="c-4" path="~/sentiment" process="gauge" status={pollStatus(fng)} source="alternative.me · Binance" updatedAt={fng.updatedAt}>
        <div className="stack">
          {fngNow != null ? <Progress label="恐懼貪婪" value={fngNow} /> : fng.error ? <ErrLine error={fng.error} /> : <Loading />}
          <Progress label="上漲家數" value={breadth} />
          <dl className="kv">
            <dt><i className="caret">&gt; </i>30d fng</dt><dd className="c-accent"><Spark values={fngSeries} height={20} /></dd>
            <dt><i className="caret">&gt; </i>上漲/總數</dt><dd>{up} / {crypto.length}</dd>
            <dt><i className="caret">&gt; </i>合約總成交</dt><dd>{fmtUsd(crypto.reduce((s, t) => s + num(t.quoteVolume), 0))}</dd>
          </dl>
        </div>
      </TerminalWindow>

      <TerminalWindow className="c-8" path="~/movers" process="sort -k chg | head -10" status={pollStatus(bn)} source="Binance · 24h 成交額 ≥ $5M" updatedAt={bn.updatedAt}>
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

      <TerminalWindow path="~/funding" process="rank --extreme" status={pollStatus(bn)} source="Binance premiumIndex · 成交額 ≥ $10M" updatedAt={bn.updatedAt}>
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
