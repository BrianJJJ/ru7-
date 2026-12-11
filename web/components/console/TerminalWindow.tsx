import type { ReactNode } from 'react';
import { StatusBadge, type Status } from './StatusBadge';
import { hms } from '@/lib/format';

interface Props {
  path: string;          // ~/gate/oi
  label?: string;        // Glass 主題顯示的卡片標題
  process: string;       // watch --window 4h
  status?: Status;
  statusText?: string;
  focus?: boolean;       // 一個畫面只能有一個
  source?: string;       // src: Binance
  updatedAt?: number | null;
  className?: string;
  children: ReactNode;
}

const LABELS: Record<string, string> = {
  prime: '主要標的', log: '市場動態', sentiment: '市場情緒', movers: '漲跌榜', funding: '資金費率極值',
  alerts: 'OI 異動警報', oi: '持倉量變化', liqmap: '爆倉地圖', lsratio: '多空比',
  flow: '主動買賣壓', hyperliquid: 'Hyperliquid 排行', pulse: '鯨魚脈搏',
  narratives: 'KOL 敘事', news: '新聞', polymarket: 'Polymarket 預測',
  board: '任務清單', new: '新增任務', read: '結構解讀', stats: '行情',
};
/** ~/token/btc → 'BTC 圖表'；其他取最後一段對照中文 */
function labelOf(path: string) {
  const seg = path.replace(/^~\/?/, '').split('/').filter(Boolean);
  const last = seg[seg.length - 1] ?? '';
  if (seg[0] === 'token' && seg.length === 2) return `${last.toUpperCase()} 圖表`;
  if (seg[0] === 'quests' && last === 'log') return '任務紀錄';
  return LABELS[last] ?? last;
}

export function TerminalWindow({ path, label, process, status, statusText, focus, source, updatedAt, className = '', children }: Props) {
  return (
    <section className={`term ${focus ? 'term-focus' : ''} ${className}`}>
      <header className="term-bar">
        <span className="term-ctrl" aria-hidden>[-][□][×]</span>
        <span className="term-title">
          <span className="p-user">bulaii@console:</span><span className="p-path">{path}</span>
          <span className="muted term-proc"> — {process}</span>
          <span className="term-label">{label ?? labelOf(path)}</span>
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
