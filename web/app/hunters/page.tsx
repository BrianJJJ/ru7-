'use client';
import { useMemo, useState } from 'react';
import { fetchHlLeaders, fetchWhale, type FlowRow, type HlTrader } from '@/lib/api';
import { usePoll } from '@/lib/usePoll';
import { fmtUsd, hms, num, shortAddr, toTW } from '@/lib/format';
import { TerminalWindow, pollStatus } from '@/components/console/TerminalWindow';
import { LogStream, C, R, type LogLine } from '@/components/console/LogStream';
import { DataTable } from '@/components/console/DataTable';
import { Button } from '@/components/console/Button';
import { StatusBadge } from '@/components/console/StatusBadge';
import { Delta } from '@/components/console/Delta';
import { ErrLine, Loading, PageHead } from '@/components/console/PageHead';
import { SymLink } from '@/components/console/SymLink';

type SortKey = 'vol' | 'pnl' | 'acct';
const BIAS: Record<string, { label: string; status: 'OK' | 'WARN' | 'INFO' }> = {
  bullish: { label: 'BIAS: BULLISH', status: 'OK' },
  bearish: { label: 'BIAS: BEARISH', status: 'WARN' },
  neutral: { label: 'BIAS: NEUTRAL', status: 'INFO' },
};

export default function HuntersPage() {
  const wh = usePoll(fetchWhale, 120_000);
  const hl = usePoll(fetchHlLeaders, 300_000);
  const [sort, setSort] = useState<SortKey>('pnl');

  const leaders = useMemo(() => {
    const rows = [...(hl.data ?? [])];
    const key = (r: HlTrader) => (sort === 'vol' ? r.vol : sort === 'pnl' ? r.p : num(r.v));
    return rows.sort((a, b) => key(b) - key(a)).slice(0, 25);
  }, [hl.data, sort]);

  const log = useMemo<LogLine[]>(() => {
    if (!wh.data) return [];
    const t = hms(wh.data.ts);
    const s = wh.data.signal;
    const lines: LogLine[] = [{ t, level: s.bias === 'bullish' ? 'OK' : s.bias === 'bearish' ? 'WARN' : 'INFO', msg: <>合成偏向 <R>{s.bias}</R> · score <C>{s.score > 0 ? '+' : ''}{s.score}</C> · BTC+ETH 主動淨額 <C>{fmtUsd(s.netFlowUSD, true)}</C></> }];
    s.signals.forEach((x, i) => lines.push({ t, level: 'INFO', msg: toTW(x), key: `s${i}` }));
    const oi = wh.data.futures.oi;
    if (oi.btc) lines.push({ t, level: 'INFO', msg: <>BTC OI 變化 <Delta value={oi.btc.oiChgPct} /></> });
    if (oi.eth) lines.push({ t, level: 'INFO', msg: <>ETH OI 變化 <Delta value={oi.eth.oiChgPct} /></> });
    return lines;
  }, [wh.data]);

  const flowTable = (rows: FlowRow[]) => (
    <DataTable<FlowRow>
      rows={rows}
      rowKey={(r) => r.symbol}
      cols={[
        { key: 's', head: 'symbol', kind: 'sym', render: (r) => <SymLink sym={r.symbol} /> },
        { key: 'n', head: 'net taker 24h', kind: 'num', render: (r) => <span className={r.netFlow >= 0 ? 'up' : 'down'}>{r.netFlow >= 0 ? '▲' : '▼'} {fmtUsd(r.netFlow, true)}</span> },
      ]}
    />
  );

  const bias = wh.data ? BIAS[wh.data.signal.bias] : null;

  return (
    <>
      <PageHead title="獵人榜" path="~/hunters" cmd="track --whales --hl-leaderboard">
        大資金在哪一側：合約主動買賣淨額、Hyperliquid 頂級交易者。
      </PageHead>

      <TerminalWindow className="c-5" path="~/hunters/pulse" process="whale --composite" status={bias?.status ?? pollStatus(wh)} statusText={bias?.label} focus source="Binance taker 24h 滾動 · OI" updatedAt={wh.updatedAt}>
        {wh.error ? <ErrLine error={wh.error} /> : wh.loading ? <Loading /> : <LogStream lines={log} />}
      </TerminalWindow>

      <TerminalWindow className="c-7" path="~/hunters/flow" process="netflow --top 8" status={pollStatus(wh)} source={`Binance USDT-M · 掃描 ${wh.data?.futures.scanned ?? '—'} 檔`} updatedAt={wh.updatedAt}>
        {wh.loading ? <Loading /> : (
          <div className="split">
            <div><h3 className="sub-h"># 主動買壓</h3>{flowTable(wh.data?.futures.buyPressure ?? [])}</div>
            <div><h3 className="sub-h"># 主動賣壓</h3>{flowTable(wh.data?.futures.sellPressure ?? [])}</div>
          </div>
        )}
      </TerminalWindow>

      <TerminalWindow path="~/hunters/hyperliquid" process={`leaderboard --sort ${sort} --top 25`} status={pollStatus(hl)} source="Hyperliquid stats · 成交量前 200 交易者（排除金庫）" updatedAt={hl.updatedAt}>
        <div className="btn-row">
          {(['pnl', 'vol', 'acct'] as SortKey[]).map((k) => <Button key={k} className={k === sort ? 'on' : ''} onClick={() => setSort(k)}>{`sort ${k}`}</Button>)}
        </div>
        {hl.error ? <ErrLine error={hl.error} /> : hl.loading ? <Loading /> : (
          <DataTable<HlTrader>
            rows={leaders}
            rowKey={(r) => r.a}
            cols={[
              { key: 'i', head: '#', kind: 'num', render: (_, i) => <span className="muted">{String(i + 1).padStart(2, '0')}</span> },
              { key: 'a', head: 'address', kind: 'sym', render: (r) => <a href={`https://app.hyperliquid.xyz/explorer/address/${r.a}`} target="_blank" rel="noreferrer">{shortAddr(r.a)}</a> },
              { key: 'n', head: 'name', render: (r) => r.n || <span className="muted">anon</span> },
              { key: 'v', head: 'account', kind: 'num', render: (r) => fmtUsd(num(r.v)) },
              { key: 'p', head: 'pnl all-time', kind: 'num', render: (r) => <span className={r.p >= 0 ? 'up' : 'down'}>{r.p >= 0 ? '▲' : '▼'} {fmtUsd(r.p, true)}</span> },
              { key: 'vol', head: 'volume', kind: 'num', render: (r) => fmtUsd(r.vol) },
              { key: 'st', head: 'status', render: (r) => num(r.v) >= 1e6 ? <StatusBadge status="INFO">S-RANK</StatusBadge> : <StatusBadge status="IDLE">TRACK</StatusBadge> },
            ]}
          />
        )}
      </TerminalWindow>
    </>
  );
}
