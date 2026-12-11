import type { ReactNode } from 'react';
import { Prompt } from './Prompt';

/** 頁首：> 標題_ + 一行 shell 指令 */
export function PageHead({ title, path, cmd, children }: { title: string; path: string; cmd: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <h1><i className="caret">&gt; </i>{title}<span className="cursor" aria-hidden>_</span></h1>
      <Prompt path={path} cursor={false}>{cmd}</Prompt>
      {children && <p>{children}</p>}
    </div>
  );
}

export function Loading({ what = 'scanning' }: { what?: string }) {
  return <div className="scan">{what}…</div>;
}
export function ErrLine({ error, hint }: { error: string; hint?: string }) {
  return <div className="err-line">[ERR ] {error}{hint && <div className="muted small">hint: {hint}</div>}</div>;
}
