export type Status = 'LIVE' | 'OK' | 'INFO' | 'WARN' | 'FAIL' | 'IDLE';

/** 全大寫狀態徽章；只有 OK 有實心底，LIVE 前面是閃爍的 ● */
export function StatusBadge({ status, children }: { status: Status; children?: React.ReactNode }) {
  return (
    <span className={`badge badge-${status.toLowerCase()}`}>
      {status === 'LIVE' && <span className="blink-dot">●</span>}
      {children ?? status}
    </span>
  );
}
