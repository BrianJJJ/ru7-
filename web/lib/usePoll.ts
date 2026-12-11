'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface PollState<T> { data: T | null; error: string | null; loading: boolean; updatedAt: number | null; refresh: () => void }

/** 定時輪詢；分頁隱藏時暫停，回到前景立即刷新。 */
/** key 改變時（例如切換幣種）立即重抓並重設計時器。 */
export function usePoll<T>(fn: () => Promise<T>, intervalMs: number, key: string = ''): PollState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async () => {
    try {
      const d = await fnRef.current();
      setData(d);
      setError(null);
      setUpdatedAt(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    run();
    const id = setInterval(() => { if (!document.hidden) run(); }, intervalMs);
    const onVis = () => { if (!document.hidden) run(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [run, intervalMs, key]);

  return { data, error, loading, updatedAt, refresh: run };
}
