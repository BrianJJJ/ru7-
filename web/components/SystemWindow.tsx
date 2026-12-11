import type { ReactNode } from 'react';

interface Props {
  code: string;
  title: string;
  subtitle?: string;
  status?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** 「系統視窗」卡片：所有模組共用的外框 */
export function SystemWindow({ code, title, subtitle, status, className = '', children }: Props) {
  return (
    <section className={`sys-window ${className}`}>
      <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
      <header className="sys-head">
        <div>
          <div className="sys-code">[{code}]</div>
          <h2 className="sys-title">{title}</h2>
          {subtitle && <p className="sys-sub">{subtitle}</p>}
        </div>
        {status && <div className="sys-status">{status}</div>}
      </header>
      <div className="sys-body">{children}</div>
    </section>
  );
}

export function LiveDot({ error, updatedAt }: { error: string | null; updatedAt: number | null }) {
  if (error) return <span className="live err" title={error}>● SIGNAL LOST</span>;
  if (!updatedAt) return <span className="live wait">● SCANNING</span>;
  const t = new Date(updatedAt).toLocaleTimeString('zh-TW', { hour12: false });
  return <span className="live ok">● LIVE {t}</span>;
}

export function RankBadge({ rank }: { rank: string }) {
  return <span className={`rank rank-${rank}`}>{rank}</span>;
}
