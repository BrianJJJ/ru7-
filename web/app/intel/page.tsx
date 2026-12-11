'use client';
import { useState } from 'react';
import { fetchHotDigest, fetchNews, fetchPolymarket, type PmMarket } from '@/lib/api';
import { usePoll } from '@/lib/usePoll';
import { fmtUsd, hms } from '@/lib/format';
import { TerminalWindow, pollStatus } from '@/components/console/TerminalWindow';
import { LogStream, C, type LogLine } from '@/components/console/LogStream';
import { DataTable } from '@/components/console/DataTable';
import { Button } from '@/components/console/Button';
import { Delta } from '@/components/console/Delta';
import { ErrLine, Loading, PageHead } from '@/components/console/PageHead';

const TOPICS = [
  { k: 'crypto', q: '加密貨幣 比特幣' },
  { k: 'btc', q: 'Bitcoin ETF' },
  { k: 'eth', q: 'Ethereum' },
  { k: 'ton', q: 'TON Telegram' },
  { k: 'macro', q: 'Fed 利率 CPI' },
] as const;

type PmTab = 'crypto' | 'hot' | 'movers';

export default function IntelPage() {
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>(TOPICS[0]);
  const [pmTab, setPmTab] = useState<PmTab>('crypto');
  const news = usePoll(() => fetchNews(topic.q, 10), 180_000, topic.k);
  const pm = usePoll(fetchPolymarket, 300_000);
  const hot = usePoll(fetchHotDigest, 1_800_000);

  const newsLines: LogLine[] = (news.data?.items ?? []).map((n, i) => ({
    t: hms(n.ts), level: 'INFO', key: `${n.link}-${i}`,
    msg: <><a href={n.link} target="_blank" rel="noreferrer">{n.title}</a> <span className="muted">· {n.source}</span></>,
  }));

  const hotLines: LogLine[] = (hot.data?.narratives ?? []).map((n, i) => ({
    t: hms(hot.data!.ts), key: `${n.title}-${i}`,
    level: (n.heat ?? 0) >= 4 ? 'WARN' : 'INFO',
    msg: <><span className="c-primary">{n.title}</span>{n.tickers?.length ? <> · <C>{n.tickers.map((t) => t.sym).join(' ')}</C></> : null}<div className="muted small">{n.why}</div></>,
  }));
  const hotUnconfigured = !!hot.error;

  return (
    <>
      <PageHead title="情報局" path="~/intel" cmd={`intel --news "${topic.q}" --polymarket ${pmTab}`}>
        新聞、預測市場賠率、社群敘事。先看市場在押什麼，再看新聞在講什麼。
      </PageHead>

      <TerminalWindow className="c-7" path="~/intel/news" process={`rss --q "${topic.q}"`} status={pollStatus(news)} focus source="Google News RSS" updatedAt={news.updatedAt}>
        <div className="btn-row">
          {TOPICS.map((t) => <Button key={t.k} className={t.k === topic.k ? 'on' : ''} onClick={() => setTopic(t)}>{t.k}</Button>)}
        </div>
        {news.error ? <ErrLine error={news.error} /> : news.loading ? <Loading /> : <LogStream lines={newsLines} empty="no headlines in window." />}
      </TerminalWindow>

      <TerminalWindow className="c-5" path="~/intel/narratives" process="digest --kols" status={hotUnconfigured ? 'WARN' : pollStatus(hot)} statusText={hotUnconfigured ? 'NOT CONFIGURED' : hot.data?.stale ? 'STALE' : undefined} source="X KOL 時間線 → LLM 蒸餾" updatedAt={hot.updatedAt}>
        {hotUnconfigured ? (
          <LogStream lines={[
            { t: hms(), level: 'WARN', msg: <>narrative engine offline · <C>{hot.error}</C></> },
            { t: hms(), level: 'INFO', msg: <>設定 <C>XAI_API_KEY</C> 或 <C>TWITTER_TOKEN</C> + <C>DEEPSEEK_API_KEY</C> 後啟用</> },
          ]} />
        ) : hot.loading ? <Loading what="distilling" /> : <LogStream lines={hotLines} empty="no narratives." />}
      </TerminalWindow>

      <TerminalWindow path="~/intel/polymarket" process={`markets --${pmTab}`} status={pollStatus(pm)} source="Polymarket Gamma API" updatedAt={pm.updatedAt}>
        <div className="btn-row">
          {(['crypto', 'hot', 'movers'] as PmTab[]).map((k) => <Button key={k} className={k === pmTab ? 'on' : ''} onClick={() => setPmTab(k)}>{k}</Button>)}
        </div>
        {pm.error ? <ErrLine error={pm.error} /> : pm.loading ? <Loading /> : (
          <DataTable<PmMarket>
            rows={(pm.data?.[pmTab] ?? []).slice(0, 15)}
            rowKey={(m) => m.slug || m.question}
            cols={[
              { key: 'q', head: 'market', render: (m) => <a href={`https://polymarket.com/market/${m.slug}`} target="_blank" rel="noreferrer">{m.question}</a> },
              { key: 'y', head: 'yes', kind: 'num', render: (m) => <span className="c-accent">{m.yPct}%</span> },
              { key: 'c', head: 'Δ 1d', kind: 'num', render: (m) => m.chg1d == null ? <span className="muted">—</span> : <Delta value={m.chg1d * 100} digits={1} unit="pt" /> },
              { key: 'v', head: 'vol 24h', kind: 'num', render: (m) => fmtUsd(m.volume24hr) },
              { key: 'l', head: 'liquidity', kind: 'num', render: (m) => fmtUsd(m.liquidity) },
              { key: 'e', head: 'ends', kind: 'num', render: (m) => <span className="muted">{m.endDate ? m.endDate.slice(0, 10) : '—'}</span> },
            ]}
          />
        )}
      </TerminalWindow>
    </>
  );
}
