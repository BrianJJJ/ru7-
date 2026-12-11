import type { ReactNode } from 'react';

/** bulaii@console:~/path$ command █ */
export function Prompt({ path, children, cursor = true }: { path: string; children?: ReactNode; cursor?: boolean }) {
  return (
    <div className="prompt">
      <span className="p-user">bulaii@console</span>:<span className="p-path">{path}</span><span className="p-dollar">$</span>{' '}
      <span className="p-cmd">{children}</span>
      {cursor && <span className="cursor" aria-hidden>█</span>}
    </div>
  );
}
