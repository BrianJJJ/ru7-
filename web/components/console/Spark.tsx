/** 1px 折線走勢（LINE 版取代 ASCII ▁▂▃）；最後一點加一個小點標示現值 */
export function Spark({ values, height = 24, className = '' }: { values: number[]; height?: number; className?: string }) {
  const v = values.filter((x) => Number.isFinite(x));
  if (v.length < 2) return <span className="muted">—</span>;
  const min = Math.min(...v), max = Math.max(...v), span = max - min || 1;
  const W = 100, H = height, pad = 2;
  const pts = v.map((x, i) => [(i / (v.length - 1)) * W, pad + (1 - (x - min) / span) * (H - pad * 2)]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`).join('');
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg className={`spark ${className}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" height={H} aria-hidden>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r="1.6" fill="currentColor" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
