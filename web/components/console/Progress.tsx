/** 20 格 ASCII 進度條；≥80% 改用 warn */
export function Progress({ value, label, cells = 20 }: { value: number; label?: string; cells?: number }) {
  const v = Math.max(0, Math.min(100, value));
  const done = Math.round((v / 100) * cells);
  return (
    <div className="progress">
      {label && <span className="progress-lbl">{label}</span>}
      <span className={`progress-done ${v >= 80 ? 'warn' : ''}`}>{'█'.repeat(done)}</span>
      <span className="progress-todo">{'░'.repeat(cells - done)}</span>
      <span className="progress-pct">{v.toFixed(0).padStart(3, ' ')}%</span>
    </div>
  );
}
