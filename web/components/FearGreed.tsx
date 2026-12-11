'use client';
import type { FngPoint } from '@/lib/api';

const ZH: Record<string, string> = {
  'Extreme Fear': '極度恐懼', Fear: '恐懼', Neutral: '中性', Greed: '貪婪', 'Extreme Greed': '極度貪婪',
};

/** 恐懼貪婪「魔力計」＋ 30 日走勢 */
export function FearGreed({ data }: { data: FngPoint[] }) {
  if (!data.length) return <p className="muted">無資料</p>;
  const now = +data[0].value;
  const hist = [...data].reverse().map((d) => +d.value);
  const w = 260, h = 56;
  const pts = hist.map((v, i) => `${(i / Math.max(1, hist.length - 1)) * w},${h - (v / 100) * h}`).join(' ');
  const zone = now <= 25 ? 'x-fear' : now <= 45 ? 'fear' : now < 55 ? 'neutral' : now < 75 ? 'greed' : 'x-greed';
  return (
    <div className="fng">
      <div className={`fng-core ${zone}`}>
        <svg viewBox="0 0 120 120" className="fng-ring">
          <circle cx="60" cy="60" r="50" className="ring-bg" />
          <circle cx="60" cy="60" r="50" className="ring-fg" strokeDasharray={`${(now / 100) * 314} 314`} transform="rotate(-90 60 60)" />
        </svg>
        <div className="fng-val">{now}</div>
        <div className="fng-cls">{ZH[data[0].value_classification] ?? data[0].value_classification}</div>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="fng-spark" preserveAspectRatio="none">
        <line x1="0" x2={w} y1={h / 2} y2={h / 2} className="spark-mid" />
        <polyline points={pts} className="spark-line" />
      </svg>
      <div className="muted small">近 {hist.length} 日情緒軌跡 · 來源 alternative.me</div>
    </div>
  );
}
