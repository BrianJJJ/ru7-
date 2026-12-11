/** 進度條：LINE 版是 1px 細線軌；≥80% 改用 warn。保留 ASCII 字元給無樣式環境與螢幕閱讀器 */
export function Progress({ value, label, cells = 20 }: { value: number; label?: string; cells?: number }) {
  const v = Math.max(0, Math.min(100, value));
  const done = Math.round((v / 100) * cells);
  return (
    <div className="progress" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)} aria-label={label}>
      {label && <span className="progress-lbl">{label}</span>}
      <span className="progress-track" aria-hidden>
        <span className={`progress-fill ${v >= 80 ? 'warn' : ''}`} style={{ width: `${v}%` }} />
      </span>
      <span className={`progress-done ${v >= 80 ? 'warn' : ''}`} aria-hidden>{'█'.repeat(done)}</span>
      <span className="progress-todo" aria-hidden>{'░'.repeat(cells - done)}</span>
      <span className="progress-pct">{v.toFixed(0).padStart(3, ' ')}%</span>
    </div>
  );
}
