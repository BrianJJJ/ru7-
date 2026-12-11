/** 漲跌：顏色和 ▲▼ 必須同時出現 */
export function Delta({ value, unit = '%', digits = 2 }: { value: number | null | undefined; unit?: string; digits?: number }) {
  if (value == null || !isFinite(value)) return <span className="muted">—</span>;
  const up = value >= 0;
  return <span className={`delta ${up ? 'up' : 'down'}`}>{up ? '▲' : '▼'} {up ? '+' : ''}{value.toFixed(digits)}{unit}</span>;
}
