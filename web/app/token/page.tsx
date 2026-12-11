'use client';
import { useEffect, useMemo, useState } from 'react';
import { fetchBinance, fetchLsSeries, fetchOi, fetchSpotCloses, fetchTicker, type LsPoint } from '@/lib/api';
import { usePoll } from '@/lib/usePoll';
import { fmtPrice, fmtUsd, hms, num } from '@/lib/format';
import { TerminalWindow, pollStatus } from '@/components/console/TerminalWindow';
import { LogStream, C, R, type LogLine } from '@/components/console/LogStream';
import { MetricTile } from '@/components/console/MetricTile';
import { Button } from '@/components/console/Button';
import { Delta } from '@/components/console/Delta';
import { Progress } from '@/components/console/Progress';
import { ErrLine, Loading, PageHead } from '@/components/console/PageHead';
import { Spark } from '@/components/console/Spark';

const INTERVALS = [
  { k: '15', label: '15m' },
  { k: '60', label: '1h' },
  { k: '240', label: '4h' },
  { k: 'D', label: '1D' },
] as const;
const EXCHANGES = ['AUTO', 'BINANCE', 'OKX', 'BYBIT'] as const;
const QUICK = ['BTC', 'ETH', 'SOL', 'TON', 'BNB', 'XRP', 'DOGE'];

const clean = (s: string) => s.toUpperCase().replace(/USDT$/, '').replace(/[^A-Z0-9]/g, '').slice(0, 20);

/** TradingView 嵌入圖表，配色貼近 Console UI */
function tvSrc(tvSym: string, interval: string) {
  const overrides = {
    'paneProperties.backgroundType': 'solid',
    'paneProperties.background': '#05080a',
    'paneProperties.vertGridProperties.color': '#101a20',
    'paneProperties.horzGridProperties.color': '#101a20',
    'scalesProperties.textColor': '#7c9a8c',
    'mainSeriesProperties.candleStyle.upColor': '#00ff9c',
    'mainSeriesProperties.candleStyle.downColor': '#ff5c7a',
    'mainSeriesProperties.candleStyle.borderUpColor': '#00ff9c',
    'mainSeriesProperties.candleStyle.borderDownColor': '#ff5c7a',
    'mainSeriesProperties.candleStyle.wickUpColor': '#00ff9c',
    'mainSeriesProperties.candleStyle.wickDownColor': '#ff5c7a',
  };
  const cfg = {
    symbol: tvSym, frameElementId: 'tv_chart', interval,
    hide_top_toolbar: '0', hide_side_toolbar: '0', save_image: '0', withdateranges: '1',
    studies: ['MASimple@tv-basicstudies', 'RSI@tv-basicstudies'],
    theme: 'dark', style: '1', timezone: 'Asia/Taipei', toolbarbg: '#0a1014',
  };
  const q = new URLSearchParams({ hideideas: '1', locale: 'zh_TW', overrides: JSON.stringify(overrides) });
  return `https://s.tradingview.com/widgetembed/?${q}#${encodeURIComponent(JSON.stringify(cfg))}`;
}

/** 多空比序列 → 現值、24h 前、走勢 */
function lsSummary(s?: LsPoint[]) {
  if (!s?.length) return null;
  const last = s[s.length - 1], prev = s[Math.max(0, s.length - 25)];
  return { ratio: last[1], prev: prev[1], long: last[2], spark: s.map((p) => p[1]) };
}

export default function TokenPage() {
  const [sym, setSym] = useState('');
  const [input, setInput] = useState('');
  const [itv, setItv] = useState<string>('60');
  const [ex, setEx] = useState<(typeof EXCHANGES)[number] | null>(null); // null = 依市場自動

  // static export：網址參數只能在瀏覽器端讀
  useEffect(() => {
    const read = () => {
      const s = clean(new URLSearchParams(location.search).get('s') || 'BTC') || 'BTC';
      setSym(s); setInput(s);
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  useEffect(() => { if (sym) document.title = `${sym}/USDT · BULAII console`; }, [sym]);

  const go = (raw: string) => {
    const s = clean(raw);
    if (!s || s === sym) return;
    history.pushState(null, '', `/token?s=${s}`);
    setSym(s); setInput(s); setEx(null);
  };

  const pair = `${sym}USDT`;
  const bn = usePoll(fetchBinance, 15_000);
  const fut = bn.data?.tickers.find((t) => t.symbol === pair);
  const inFut = !!fut;
  const decided = !!sym && (!!bn.data || !!bn.error);

  // 不在 USDT-M 合約 → 單一標的 ticker（先現貨再合約）
  const tk = usePoll(() => (decided && !inFut ? fetchTicker(pair) : Promise.resolve(null)), 15_000, `${sym}:${decided}:${inFut}`);
  const kl = usePoll(() => (sym ? fetchSpotCloses(pair, '1h', 48) : Promise.resolve(null)), 300_000, sym);
  const oi = usePoll(() => (inFut ? fetchOi('4h') : Promise.resolve(null)), 120_000, String(inFut));
  const ls = usePoll(() => (inFut ? fetchLsSeries(sym) : Promise.resolve(null)), 300_000, `${sym}:${inFut}`);

  const t = fut ?? tk.data ?? undefined;
  const market: 'futures' | 'spot' | null = inFut ? 'futures' : tk.data ? tk.data.market : null;
  const notFound = decided && !inFut && !!tk.error;
  const fr = inFut ? bn.data?.funding.find((f) => f.symbol === pair) : undefined;
  const frPct = fr ? num(fr.lastFundingRate) * 100 : null;
  const oiRow = oi.data?.symbols.find((r) => r.symbol === sym);
  const lsG = lsSummary(ls.data?.series.global);
  const lsT = lsSummary(ls.data?.series.topPos);
  const lsK = lsSummary(ls.data?.series.taker);

  // 現貨不綁交易所：部分標的（如 TON）TradingView 沒有 Binance 報價，讓它自己找最佳來源
  const exEff = ex ?? (market === 'spot' ? 'AUTO' : 'BINANCE');
  const tvSym = exEff === 'AUTO' ? pair : exEff === 'BINANCE' && market !== 'spot' ? `BINANCE:${pair}.P` : `${exEff}:${pair}`;
  const src = useMemo(() => (sym ? tvSrc(tvSym, itv) : ''), [sym, tvSym, itv]);

  const log = useMemo<LogLine[]>(() => {
    if (!t) return [];
    const now = hms();
    const out: LogLine[] = [];
    const chg = num(t.priceChangePercent);
    const hi = num(t.highPrice), lo = num(t.lowPrice), px = num(t.lastPrice);
    const pos = hi > lo ? ((px - lo) / (hi - lo)) * 100 : 50;
    out.push({ t: now, level: 'INFO', msg: <><C>{sym}</C> 24h <Delta value={chg} /> · 位於日內區間 <R>{pos.toFixed(0)}%</R>{pos >= 85 ? ' → 貼近高點，留意上方流動性被掃' : pos <= 15 ? ' → 貼近低點，留意下方止損被掃' : ''}</> });
    if (frPct != null) {
      const lvl = Math.abs(frPct) >= 0.05 ? 'WARN' : 'INFO';
      out.push({ t: now, level: lvl, msg: <>funding <Delta value={frPct} digits={4} /> · {frPct >= 0.05 ? '多單擁擠，回檔風險升高' : frPct <= -0.05 ? '空單擁擠，軋空風險升高' : '費率中性'}</> });
    }
    if (oiRow?.oiChg != null) {
      const oiUp = oiRow.oiChg > 0, pxUp = oiRow.chg > 0;
      const txt = oiUp && pxUp ? '新多進場，趨勢延續' : oiUp ? '新空進場，留意下殺或軋空' : pxUp ? '空單回補推升，追價謹慎' : '多單平倉去槓桿';
      out.push({ t: now, level: oiUp && !pxUp ? 'WARN' : 'INFO', msg: <>OI 4h <Delta value={oiRow.oiChg} /> · {fmtUsd(oiRow.oiValue)} → <R>{txt}</R></> });
    }
    if (lsG && lsT) {
      const diverge = lsG.ratio > 1 && lsT.ratio < 1 ? '散戶偏多、大戶偏空，留意反向' : lsG.ratio < 1 && lsT.ratio > 1 ? '散戶偏空、大戶偏多，偏多訊號' : '散戶與大戶同向';
      out.push({ t: now, level: 'INFO', msg: <>多空比 散戶 <C>{lsG.ratio.toFixed(2)}</C> · 大戶持倉 <C>{lsT.ratio.toFixed(2)}</C> → {diverge}</> });
    }
    return out;
  }, [t, sym, frPct, oiRow, lsG, lsT]);

  if (!sym) return <Loading what="resolving symbol" />;

  return (
    <>
      <PageHead title={`${sym}/USDT`} path="~/token" cmd={`chart --symbol ${tvSym} --interval ${INTERVALS.find((i) => i.k === itv)?.label}`}>
        TradingView 圖表＋即時報價、資金費率、OI、多空比。表格裡的代號都可以點進來。
      </PageHead>

      <form className="sym-form" onSubmit={(e) => { e.preventDefault(); go(input); }}>
        <span className="c-primary">$</span>
        <span className="muted">open</span>
        <input className="input" style={{ width: '12ch' }} aria-label="symbol" value={input} onChange={(e) => setInput(e.target.value)} placeholder="BTC" />
        <Button type="submit" variant="primary">EXECUTE</Button>
        <span className="muted small">quick:</span>
        {QUICK.map((q) => <Button key={q} type="button" className={q === sym ? 'on' : ''} onClick={() => go(q)}>{q}</Button>)}
      </form>

      <TerminalWindow className="c-8" path={`~/token/${sym.toLowerCase()}`} process={`tradingview ${tvSym}`} status={notFound ? 'FAIL' : market ? 'LIVE' : 'IDLE'} statusText={market ? (market === 'futures' ? 'PERP' : 'SPOT') : undefined} focus source="TradingView widget · Binance 報價" updatedAt={bn.updatedAt}>
        <div className="btn-row">
          {INTERVALS.map((i) => <Button key={i.k} className={i.k === itv ? 'on' : ''} onClick={() => setItv(i.k)}>{i.label}</Button>)}
          <span className="muted small" style={{ alignSelf: 'center' }}>src:</span>
          {EXCHANGES.map((x) => <Button key={x} className={x === exEff ? 'on' : ''} onClick={() => setEx(x)}>{x}</Button>)}
        </div>
        {notFound ? <ErrLine error={`${pair} 不在 Binance 合約或現貨`} hint="圖表仍嘗試載入；鏈上代幣請用 legacy 頁 /coin" /> : null}
        <div className="tv-wrap">{src && <iframe key={src} src={src} title={`${sym} chart`} allowFullScreen loading="lazy" />}</div>
      </TerminalWindow>

      <TerminalWindow className="c-4" path={`~/token/${sym.toLowerCase()}/stats`} process="ticker --watch 15s" status={notFound ? 'FAIL' : pollStatus(inFut ? bn : tk)} source={market === 'spot' ? 'Binance spot' : 'Binance USDT-M'} updatedAt={bn.updatedAt}>
        {bn.error && !t ? <ErrLine error={bn.error} /> : !t ? (notFound ? <span className="muted">no market data.</span> : <Loading />) : (
          <div className="stack">
            <MetricTile label={`${sym}/USDT${market === 'spot' ? ' · SPOT' : ' · PERP'}`} value={fmtPrice(num(t.lastPrice))} delta={num(t.priceChangePercent)} sparkline={kl.data ? <Spark values={kl.data} /> : undefined} sub={<>L {fmtPrice(num(t.lowPrice))} · H {fmtPrice(num(t.highPrice))}</>} />
            <dl className="kv">
              <dt><i className="caret">&gt; </i>24h vol</dt><dd>{fmtUsd(num(t.quoteVolume))}</dd>
              <dt><i className="caret">&gt; </i>funding</dt><dd>{frPct != null ? <Delta value={frPct} digits={4} /> : <span className="muted">— spot</span>}</dd>
              <dt><i className="caret">&gt; </i>oi</dt><dd>{oiRow ? fmtUsd(oiRow.oiValue) : <span className="muted">—</span>}</dd>
              <dt><i className="caret">&gt; </i>oi 4h</dt><dd>{oiRow ? <Delta value={oiRow.oiChg} /> : <span className="muted">—</span>}</dd>
            </dl>
            {lsG?.long != null && <Progress label="散戶多方占比" value={lsG.long * 100} />}
            {lsK?.long != null && <Progress label="主動買占比" value={lsK.long * 100} />}
            <div className="ext-links">
              <a href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvSym)}`} target="_blank" rel="noreferrer">TradingView ↗</a>
              <a href={market === 'spot' ? `https://www.binance.com/trade/${sym}_USDT` : `https://www.binance.com/futures/${pair}`} target="_blank" rel="noreferrer">Binance ↗</a>
              <a href={`https://www.coinglass.com/currencies/${sym}`} target="_blank" rel="noreferrer">Coinglass ↗</a>
              <a href={`/coin/${sym}`}>legacy ↗</a>
            </div>
          </div>
        )}
      </TerminalWindow>

      <TerminalWindow className="c-7" path={`~/token/${sym.toLowerCase()}/read`} process="analyze --structure" status={t ? 'LIVE' : 'IDLE'} source="Binance premiumIndex · openInterestHist · futures/data" updatedAt={bn.updatedAt}>
        <LogStream lines={log} empty={notFound ? 'no market.' : 'waiting for data…'} />
      </TerminalWindow>

      <TerminalWindow className="c-5" path={`~/token/${sym.toLowerCase()}/lsratio`} process="lsratio --period 1h --last 48" status={inFut ? pollStatus(ls) : 'IDLE'} statusText={inFut ? undefined : 'N/A'} source="Binance futures/data · 現值 vs 24h 前" updatedAt={ls.updatedAt}>
        {!inFut ? <span className="muted">現貨標的沒有合約多空比。</span> : ls.error ? <ErrLine error={ls.error} /> : ls.loading ? <Loading /> : (
          <dl className="kv">
            {[['散戶帳戶比', lsG], ['大戶持倉比', lsT], ['主動買賣比', lsK]].map(([k, v]) => {
              const s = v as ReturnType<typeof lsSummary>;
              return [
                <dt key={`${k}t`}><i className="caret">&gt; </i>{k as string}</dt>,
                <dd key={`${k}d`}>{s ? <>{s.ratio.toFixed(2)} <span className="muted small">{s.ratio >= s.prev ? '▲' : '▼'}{s.prev.toFixed(2)}</span> <span className="c-accent kv-spark"><Spark values={s.spark} height={16} /></span></> : <span className="muted">—</span>}</dd>,
              ];
            })}
          </dl>
        )}
      </TerminalWindow>
    </>
  );
}
