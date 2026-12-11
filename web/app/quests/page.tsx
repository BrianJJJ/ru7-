'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchBinance } from '@/lib/api';
import { usePoll } from '@/lib/usePoll';
import { fmtPrice, hms, num } from '@/lib/format';
import { TerminalWindow, pollStatus } from '@/components/console/TerminalWindow';
import { LogStream, C, R, type LogLine } from '@/components/console/LogStream';
import { DataTable } from '@/components/console/DataTable';
import { Button } from '@/components/console/Button';
import { StatusBadge } from '@/components/console/StatusBadge';
import { Progress } from '@/components/console/Progress';
import { Prompt } from '@/components/console/Prompt';
import { Delta } from '@/components/console/Delta';
import { ErrLine, Loading, PageHead } from '@/components/console/PageHead';
import { SymLink } from '@/components/console/SymLink';

interface Quest { id: string; sym: string; op: '>=' | '<='; target: number; note: string; createdAt: number; start: number; doneAt?: number }
const KEY = 'bulaii.quests.v1';
const LOG_KEY = 'bulaii.quests.log.v1';

function load<T>(k: string, d: T): T {
  try { return JSON.parse(localStorage.getItem(k) || '') as T; } catch { return d; }
}

/** 從建立時價格到目標價的完成度 */
function progressOf(q: Quest, price: number): number {
  if (!isFinite(price) || q.start === q.target) return 0;
  return Math.max(0, Math.min(100, ((price - q.start) / (q.target - q.start)) * 100));
}

export default function QuestsPage() {
  const bn = usePoll(fetchBinance, 15_000);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [events, setEvents] = useState<{ t: number; level: LogLine['level']; text: string }[]>([]);
  const [form, setForm] = useState({ sym: 'BTC', op: '>=' as Quest['op'], target: '', note: '' });
  const [formErr, setFormErr] = useState('');
  const ready = useRef(false);

  useEffect(() => {
    setQuests(load<Quest[]>(KEY, []));
    setEvents(load(LOG_KEY, []));
    ready.current = true;
  }, []);
  useEffect(() => { if (ready.current) localStorage.setItem(KEY, JSON.stringify(quests)); }, [quests]);
  useEffect(() => { if (ready.current) localStorage.setItem(LOG_KEY, JSON.stringify(events.slice(0, 50))); }, [events]);

  const prices = useMemo(() => new Map((bn.data?.tickers ?? []).map((t) => [t.symbol.replace(/USDT$/, ''), t])), [bn.data]);
  const push = (level: LogLine['level'], text: string) => setEvents((e) => [{ t: Date.now(), level, text }, ...e].slice(0, 50));

  // 每次報價更新檢查任務是否達成
  useEffect(() => {
    if (!bn.data) return;
    const hits: Quest[] = [];
    setQuests((qs) => qs.map((q) => {
      if (q.doneAt) return q;
      const p = num(prices.get(q.sym)?.lastPrice);
      if (!isFinite(p)) return q;
      if ((q.op === '>=' && p >= q.target) || (q.op === '<=' && p <= q.target)) { hits.push(q); return { ...q, doneAt: Date.now() }; }
      return q;
    }));
    hits.forEach((q) => {
      push('OK', `quest cleared · ${q.sym} ${q.op} ${q.target}${q.note ? ` · ${q.note}` : ''}`);
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(`[OK] ${q.sym} ${q.op} ${q.target}`, { body: q.note || 'quest cleared' });
    });
  }, [bn.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = () => {
    const sym = form.sym.trim().toUpperCase().replace(/USDT$/, '');
    const target = parseFloat(form.target);
    const t = prices.get(sym);
    if (!t) return setFormErr(`unknown symbol: ${sym}（需為 Binance USDT 永續）`);
    if (!isFinite(target) || target <= 0) return setFormErr('target 必須是正數');
    setFormErr('');
    const q: Quest = { id: `${Date.now()}`, sym, op: form.op, target, note: form.note.trim(), createdAt: Date.now(), start: num(t.lastPrice) };
    setQuests((qs) => [q, ...qs]);
    push('INFO', `quest armed · ${sym} ${form.op} ${target} · 現價 ${fmtPrice(q.start)}`);
    setForm((f) => ({ ...f, target: '', note: '' }));
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission();
  };
  const del = (id: string) => {
    const q = quests.find((x) => x.id === id);
    setQuests((qs) => qs.filter((x) => x.id !== id));
    if (q) push('WARN', `quest removed · ${q.sym} ${q.op} ${q.target}`);
  };

  const active = quests.filter((q) => !q.doneAt).length;
  const logLines: LogLine[] = events.map((e, i) => ({ t: hms(e.t), level: e.level, key: `${e.t}-${i}`, msg: e.text.split(' · ').map((part, j) => j === 0 ? <R key={j}>{part}</R> : <span key={j}> · <C>{part}</C></span>) }));

  return (
    <>
      <PageHead title="任務板" path="~/quests" cmd={`quest ls --active ${active}`}>
        設定價格任務，達標時寫進 log 並推送瀏覽器通知。資料只存在這台瀏覽器（localStorage）。
      </PageHead>

      <TerminalWindow className="c-5" path="~/quests/new" process="quest add" status="INFO" statusText="INPUT" focus>
        <div className="stack">
          <Prompt path="~/quests">quest add --symbol {form.sym || '?'} {form.op} {form.target || '?'}</Prompt>
          <div className="form-row">
            <input className="input" style={{ width: '9ch' }} aria-label="symbol" value={form.sym} onChange={(e) => setForm({ ...form, sym: e.target.value })} placeholder="BTC" />
            <select className="input" aria-label="condition" value={form.op} onChange={(e) => setForm({ ...form, op: e.target.value as Quest['op'] })}>
              <option value=">=">&gt;= 突破</option>
              <option value="<=">&lt;= 跌破</option>
            </select>
            <input className="input" style={{ width: '14ch' }} aria-label="target price" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} placeholder="target" inputMode="decimal" onKeyDown={(e) => e.key === 'Enter' && add()} />
          </div>
          <input className="input" aria-label="note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="# note：例如 回踩 OB 接多" />
          <div className="form-row">
            <Button variant="primary" onClick={add} disabled={!bn.data}>add quest</Button>
            {prices.get(form.sym.trim().toUpperCase()) && <span className="muted small">現價 <span className="c-accent">{fmtPrice(num(prices.get(form.sym.trim().toUpperCase())!.lastPrice))}</span></span>}
          </div>
          {formErr && <div className="err-line">[ERR ] {formErr}</div>}
          {bn.error && <ErrLine error={bn.error} />}
        </div>
      </TerminalWindow>

      <TerminalWindow className="c-7" path="~/quests/log" process="tail -f quest.log" status={events.length ? 'LIVE' : 'IDLE'} source="localStorage · 最近 50 筆">
        <LogStream lines={logLines} empty="no quests yet. 先在左邊新增一個任務。" />
      </TerminalWindow>

      <TerminalWindow path="~/quests/board" process="quest ls" status={pollStatus(bn)} statusText={bn.data ? `${active} ACTIVE` : undefined} source="Binance USDT-M · 每 15 秒檢查" updatedAt={bn.updatedAt}>
        {bn.loading ? <Loading /> : (
          <DataTable<Quest>
            rows={quests}
            rowKey={(q) => q.id}
            empty="board empty."
            cols={[
              { key: 'st', head: 'status', render: (q) => q.doneAt ? <StatusBadge status="OK">CLEARED</StatusBadge> : <StatusBadge status="INFO">ARMED</StatusBadge> },
              { key: 's', head: 'symbol', kind: 'sym', render: (q) => <SymLink sym={q.sym} /> },
              { key: 'c', head: 'condition', render: (q) => <>{q.op === '>=' ? '▲ ≥' : '▼ ≤'} <span className="c-accent">{fmtPrice(q.target)}</span></> },
              { key: 'p', head: 'last', kind: 'num', render: (q) => fmtPrice(num(prices.get(q.sym)?.lastPrice)) },
              { key: 'd', head: 'distance', kind: 'num', render: (q) => {
                const p = num(prices.get(q.sym)?.lastPrice);
                return q.doneAt ? <span className="muted">—</span> : <Delta value={((q.target - p) / p) * 100} />;
              } },
              { key: 'g', head: 'progress', render: (q) => <Progress value={q.doneAt ? 100 : progressOf(q, num(prices.get(q.sym)?.lastPrice))} /> },
              { key: 'n', head: 'note', render: (q) => <span className="muted">{q.note || '—'}</span> },
              { key: 'x', head: '', render: (q) => <Button variant="danger" onClick={() => del(q.id)}>del</Button> },
            ]}
          />
        )}
      </TerminalWindow>
    </>
  );
}
