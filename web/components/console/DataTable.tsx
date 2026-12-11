import type { ReactNode } from 'react';

export interface Col<T> { key: string; head: string; align?: 'left' | 'right'; kind?: 'sym' | 'num'; render: (row: T, i: number) => ReactNode }

/** bg-200 表頭、虛線分隔、數字靠右、代號欄 accent、hover 整列 bg-200 */
export function DataTable<T>({ cols, rows, rowKey, empty = 'no rows.' }: { cols: Col<T>[]; rows: T[]; rowKey: (r: T, i: number) => string; empty?: string }) {
  return (
    <div className="table-wrap">
      <table className="dt">
        <thead>
          <tr>{cols.map((c) => <th key={c.key} className={c.align === 'right' || c.kind === 'num' ? 'r' : ''}>{c.head}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={cols.length} className="muted">{empty}</td></tr>}
          {rows.map((r, i) => (
            <tr key={rowKey(r, i)}>
              {cols.map((c) => (
                <td key={c.key} className={`${c.align === 'right' || c.kind === 'num' ? 'r num' : ''} ${c.kind === 'sym' ? 'sym' : ''}`}>{c.render(r, i)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
