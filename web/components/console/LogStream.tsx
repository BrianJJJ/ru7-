import type { ReactNode } from 'react';

export type Level = 'OK' | 'INFO' | 'WARN' | 'ERR';
export interface LogLine { t: string; level: Level; msg: ReactNode; key?: string }

/** [時間] [等級] 訊息，一行一件事 */
export function LogStream({ lines, empty = 'no events.' }: { lines: LogLine[]; empty?: string }) {
  if (!lines.length) return <div className="log"><div className="log-line"><span className="muted">{empty}</span></div></div>;
  return (
    <div className="log" role="log">
      {lines.map((l, i) => (
        <div className="log-line" key={l.key ?? i}>
          <span className="log-t"><i className="br">[</i>{l.t}<i className="br">]</i></span>
          <span className={`log-lv lv-${l.level.toLowerCase()}`}><i className="br">[</i>{l.level}<i className="br">{' '.repeat(4 - l.level.length)}]</i></span>
          <span className="log-msg">{l.msg}</span>
        </div>
      ))}
    </div>
  );
}

/** 訊息內強調：代號／數字用 accent，結果用 primary */
export const C = ({ children }: { children: ReactNode }) => <span className="c-accent">{children}</span>;
export const R = ({ children }: { children: ReactNode }) => <span className="c-primary">{children}</span>;
