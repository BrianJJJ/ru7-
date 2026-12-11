import Link from 'next/link';

/** 代號 → 代幣詳情頁 /token?s=BTC（接受 BTC、BTCUSDT） */
export function SymLink({ sym, children }: { sym: string; children?: React.ReactNode }) {
  const s = sym.toUpperCase().replace(/USDT$/, '');
  return <Link href={`/token?s=${encodeURIComponent(s)}`} className="sym-link" title={`open ${s} chart`}>{children ?? s}</Link>;
}
