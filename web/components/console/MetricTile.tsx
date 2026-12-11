import type { ReactNode } from 'react';
import { Delta } from './Delta';

interface Props { label: string; value: ReactNode; delta?: number | null; deltaLabel?: string; sparkline?: ReactNode; glow?: boolean; sub?: ReactNode }

/** > 標籤 / 28px 大數字 / ▲ +2.14% · 24h / ASCII 走勢 */
export function MetricTile({ label, value, delta, deltaLabel = '24h', sparkline, glow, sub }: Props) {
  return (
    <div className="metric">
      <div className="metric-lbl"><i className="caret">&gt; </i>{label}</div>
      <div className={`metric-val ${glow ? 'glow-text' : ''}`}>{value}</div>
      {delta !== undefined && <div className="metric-delta"><Delta value={delta} /> <span className="muted">· {deltaLabel}</span></div>}
      {sparkline && <div className="metric-spark">{sparkline}</div>}
      {sub && <div className="metric-sub">{sub}</div>}
    </div>
  );
}
