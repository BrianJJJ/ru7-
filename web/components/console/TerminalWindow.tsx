import type { ReactNode } from 'react';
import { StatusBadge, type Status } from './StatusBadge';
import { hms } from '@/lib/format';

interface Props {
  path: string;          // ~/gate/oi
  process: string;       // watch --window 4h
  status?: Status;
  statusText?: string;
  focus?: boolean;       // 一個畫面只能有一個
  source?: string;       // src: Binance
  updatedAt?: number | null;
  className?: string;
  children: ReactNode;
}

export function TerminalWindow({ path, process, status, statusText, focus, source, updatedAt, className = '', children }: Props) {
  return (
    <section className={`term ${focus ? 'term-focus' : ''} ${className}`}>
      <header className="term-bar">
        <span className="term-ctrl" aria-hidden>[-][□][×]</span>
        <span className="term-title">
          <span className="p-user">bulaii@console</span>:<span className="p-path">{path}</span>
          <span className="muted"> — {process}</span>
        </span>
        {status && <StatusBadge status={status}>{statusText}</StatusBadge>}
      </header>
      <div className="term-body">{children}</div>
      {source && (
        <footer className="term-src">
          src: {source}{updatedAt ? ` · ${hms(updatedAt)}` : ''}
        </footer>
      )}
    </section>
  );
}

/** 依輪詢狀態決定徽章 */
export function pollStatus(p: { loading: boolean; error: string | null }): Status {
  if (p.error) return 'FAIL';
  if (p.loading) return 'IDLE';
  return 'LIVE';
}
