'use client';
import { useMemo, useState } from 'react';
import { fetchLiqMap, fetchLsRatio, fetchOi, type LsMetric, type LsRow, type OiRow } from '@/lib/api';
import { usePoll } from '@/lib/usePoll';
import { fmtPrice, fmtUsd, hms } from '@/lib/format';
import { TerminalWindow, pollStatus } from '@/components/console/TerminalWindow';
import { LogStream, C, R, type LogLine } from '@/components/console/LogStream';
import { DataTable } from '@/components/console/DataTable';
import { Delta } from '@/components/console/Delta';
import { Button } from '@/components/console/Button';
import { Progress } from '@/components/console/Progress';
import { ErrLine, Loading, PageHead } from '@/components/console/PageHead';
import { SymLink } from '@/components/console/SymLink';

const WINDOWS = ['1h', '4h', '24h'] as const;

/** OI 與價格的四象限解讀 */
function readOi(r: OiRow): { level: LogLine['level']; text: string } {
  const oiUp = (r.oiChg ?? 0) > 0, pxUp = r.chg > 0;
  if (oiUp && pxUp) return { level: 'OK', text: '新多進場，趨勢延續' };
  if (oiUp && !pxUp) return { level: 'WARN', text: '新空進場，留意下殺或軋空' };
  if (!oiUp && pxUp) return { level: 'INFO', text: '空單回補推升，追價謹慎' };
  return { level: 'INFO', text: '多單平倉去槓桿' };
}

export default function GatePage() {
  const [w, setW] = useState<(typeof WINDOWS)[number]>('4h');
  const [liqSym, setLiqSym] = useState<'BTC' | 'ETH' | 'SOL'>('BTC');
  const oi = usePoll(() => fetchOi(w), 60_000, w);
  const ls = usePoll(fetchLsRatio, 300_000);
  const liq = usePoll(() => fetchLiqMap(liqSym), 300_000, liqSym);


  const oiRows = useMemo(() => (oi.data?.symbols ?? []).filter((r) => r.oiChg != null && r.oiValue >= 5e6)
    .sort((a, b) => Math.abs(b.oiChg ?? 0) - Math.abs(a.oiChg ?? 0)).slice(0, 15), [oi.data]);

  const log = useMemo<LogLine[]>(() => {
    if (!oi.data) return [];
    const t = hms(oi.updatedAt ?? Date.now());
    return oiRows.filter((r) => Math.abs(r.oiChg ?? 0) >= 3).slice(0, 6).map((r) => {
      const v = readOi(r);
      return { t, level: v.level, msg: <><C><SymLink sym={r.symbol} /></C> OI <Delta value={r.oiChg} /> · 價 <Delta value={r.chg} /> → <R>{v.text}</R></> };
    });
  }, [oi.data, oi.updatedAt, oiRows]);

  const lsCell = (m?: LsMetric | null) => m ? <>{m.ratio.toFixed(2)} <span className="muted small">{m.ratio >= m.prev ? '▲' : '▼'}{m.prev.toFixed(2)}</span></> : <span className="muted">—</span>;

  const L = liq.data;
  const longShare = L ? (L.near.long10 / Math.max(1, L.near.long10 + L.near.short10)) * 100 : 0;

  return (
    <>
      <PageHead title="Gate 偵測" path="~/gate" cmd={`scan --oi --window ${w} --liqmap ${liqSym}`}>
        持倉量異動、爆倉密集帶、多空比。OI 和價格一起看，才知道是誰在進場。
      </PageHead>

      <TerminalWindow path="~/gate/alerts" process="grep -E 'OI ≥ 3%'" status={log.length ? 'WARN' : pollStatus(oi)} statusText={log.length ? `${log.length} HITS` : undefined} focus source={`Binance openInterestHist · ${w}`} updatedAt={oi.updatedAt}>
        {oi.error ? <ErrLine error={oi.error} /> : oi.loading ? <Loading /> : <LogStream lines={log} empty={`no gate opened · ${w} 內沒有 OI 變化 ≥ 3% 的合約`} />}
      </TerminalWindow>

      <TerminalWindow className="c-7" path="~/gate/oi" process={`oi-delta --window ${w}`} status={pollStatus(oi)} source="Binance USDT-M · OI 名義價值 ≥ $5M" updatedAt={oi.updatedAt}>
        <div className="btn-row">
          {WINDOWS.map((x) => <Button key={x} className={x === w ? 'on' : ''} onClick={() => setW(x)}>{x}</Button>)}
        </div>
        {oi.loading ? <Loading /> : (
          <DataTable<OiRow>
            rows={oiRows}
            rowKey={(r) => r.symbol}
            cols={[
              { key: 's', head: 'symbol', kind: 'sym', render: (r) => <SymLink sym={r.symbol} /> },
              { key: 'p', head: 'price', kind: 'num', render: (r) => fmtPrice(r.price) },
              { key: 'c', head: 'px 24h', kind: 'num', render: (r) => <Delta value={r.chg} /> },
              { key: 'o', head: `oi ${w}`, kind: 'num', render: (r) => <Delta value={r.oiChg} /> },
              { key: 'a', head: 'oi Δ$', kind: 'num', render: (r) => fmtUsd(r.oiChgAbs ?? 0, true) },
              { key: 'v', head: 'oi', kind: 'num', render: (r) => fmtUsd(r.oiValue) },
            ]}
          />
        )}
      </TerminalWindow>

      <TerminalWindow className="c-5" path="~/gate/liqmap" process={`liqmap --symbol ${liqSym}`} status={pollStatus(liq)} source="模型估算（非精確帳本）· Binance 1h×500" updatedAt={liq.updatedAt}>
        <div className="btn-row">
          {(['BTC', 'ETH', 'SOL'] as const).map((x) => <Button key={x} className={x === liqSym ? 'on' : ''} onClick={() => setLiqSym(x)}>{x}</Button>)}
        </div>
        {liq.error ? <ErrLine error={liq.error} /> : !L ? <Loading /> : (
          <div className="stack">
            <dl className="kv">
              <dt><i className="caret">&gt; </i>現價</dt><dd className="c-accent">{fmtPrice(L.price)}</dd>
              <dt><i className="caret">&gt; </i>下方 5% 多單爆倉</dt><dd className="down">▼ {fmtUsd(L.near.long5)}</dd>
              <dt><i className="caret">&gt; </i>上方 5% 空單爆倉</dt><dd className="up">▲ {fmtUsd(L.near.short5)}</dd>
              <dt><i className="caret">&gt; </i>下方 10% / 上方 10%</dt><dd>{fmtUsd(L.near.long10)} / {fmtUsd(L.near.short10)}</dd>
            </dl>
            <Progress label="long side" value={longShare} />
            <div className="split">
              <div>
                <h3 className="sub-h"># 多單爆倉峰值</h3>
                {L.peaks.long.map((p) => <div key={p.price} className="t-code"><span className="down">▼</span> <span className="c-accent">{fmtPrice(p.price)}</span> · {fmtUsd(p.usd)}</div>)}
              </div>
              <div>
                <h3 className="sub-h"># 空單爆倉峰值</h3>
                {L.peaks.short.map((p) => <div key={p.price} className="t-code"><span className="up">▲</span> <span className="c-accent">{fmtPrice(p.price)}</span> · {fmtUsd(p.usd)}</div>)}
              </div>
            </div>
            <div className="muted small">流動性會被價格吸過去：哪一側爆倉更密，哪一側越容易被掃。</div>
          </div>
        )}
      </TerminalWindow>

      <TerminalWindow path="~/gate/lsratio" process="lsratio --top 20 --period 1h" status={pollStatus(ls)} source="Binance futures/data · 現值 vs 24h 前" updatedAt={ls.updatedAt}>
        {ls.error ? <ErrLine error={ls.error} /> : ls.loading ? <Loading /> : (
          <DataTable<LsRow>
            rows={ls.data?.symbols ?? []}
            rowKey={(r) => r.symbol}
            cols={[
              { key: 's', head: 'symbol', kind: 'sym', render: (r) => <SymLink sym={r.symbol} /> },
              { key: 'c', head: '24h', kind: 'num', render: (r) => <Delta value={r.chg} /> },
              { key: 'g', head: '散戶帳戶比', kind: 'num', render: (r) => lsCell(r.global) },
              { key: 'ta', head: '大戶帳戶比', kind: 'num', render: (r) => lsCell(r.topAcct) },
              { key: 'tp', head: '大戶持倉比', kind: 'num', render: (r) => lsCell(r.topPos) },
              { key: 'tk', head: 'taker 買/賣', kind: 'num', render: (r) => lsCell(r.taker) },
              { key: 'd', head: '散戶 vs 大戶', render: (r) => {
                if (!r.global || !r.topPos) return <span className="muted">—</span>;
                const gap = r.global.ratio - r.topPos.ratio;
                return Math.abs(gap) < 0.3 ? <span className="muted">一致</span> : gap > 0 ? <span className="c-accent">散戶偏多 · 大戶偏空</span> : <span className="c-accent">散戶偏空 · 大戶偏多</span>;
              } },
            ]}
          />
        )}
      </TerminalWindow>
    </>
  );
}
