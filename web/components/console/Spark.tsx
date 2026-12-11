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
      <path className="spark-area" d={`${d}L${W},${H}L0,${H}Z`} />
      <path className="spark-line" d={d} fill="none" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <circle className="spark-dot" cx={lx} cy={ly} r="1.6" fill="currentColor" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** 全站共用的走勢漸層（Glass 主題用），放在 Shell 裡一次 */
export function SparkDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        <linearGradient id="spark-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0">
          <stop offset="0" stopColor="#64d2ff" />
          <stop offset="1" stopColor="#bf5af2" />
        </linearGradient>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#64d2ff" stopOpacity="0.32" />
          <stop offset="1" stopColor="#64d2ff" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}
