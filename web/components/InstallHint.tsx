'use client';
import { useEffect, useState } from 'react';

/**
 * 手機第一次打開時，提示「加入主畫面」。
 * - iOS Safari：教學（分享 → 加入主畫面）
 * - iOS 的 LINE / FB / IG 等內建瀏覽器：無法加入，提示改用 Safari 開啟並可複製網址
 * - Android Chrome：攔下 beforeinstallprompt，一鍵安裝；沒有事件時給選單教學
 * 已經從主畫面開啟（standalone）或使用者關掉過（14 天內）就不再出現。
 */
const KEY = 'bulaii.a2hs.v1';
const SNOOZE_MS = 14 * 24 * 3600 * 1000;

type Mode = 'ios-safari' | 'ios-inapp' | 'android' | null;
interface BIPEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

function detect(): Mode {
  const ua = navigator.userAgent;
  const iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  if (iOS) return /Line\/|FBAN|FBAV|Instagram|MicroMessenger|Threads|Twitter/i.test(ua) ? 'ios-inapp' : 'ios-safari';
  if (android) return 'android';
  return null;
}

function standalone() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function InstallHint() {
  const [mode, setMode] = useState<Mode>(null);
  const [open, setOpen] = useState(false);
  const [bip, setBip] = useState<BIPEvent | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onBip = (e: Event) => { e.preventDefault(); setBip(e as BIPEvent); };
    window.addEventListener('beforeinstallprompt', onBip);
    const m = detect();
    let snoozed = false;
    try { snoozed = Date.now() - Number(localStorage.getItem(KEY) || 0) < SNOOZE_MS; } catch { /* 無痕模式 */ }
    // ?a2hs=1 可強制顯示（測試用）
    const force = new URLSearchParams(location.search).has('a2hs');
    if (m && (force || (!standalone() && !snoozed))) {
      setMode(m);
      const id = setTimeout(() => setOpen(true), 1200);
      return () => { clearTimeout(id); window.removeEventListener('beforeinstallprompt', onBip); };
    }
    return () => window.removeEventListener('beforeinstallprompt', onBip);
  }, []);

  const close = () => {
    setOpen(false);
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ }
  };

  const install = async () => {
    if (!bip) return;
    await bip.prompt();
    await bip.userChoice.catch(() => null);
    setBip(null);
    close();
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(location.origin); setCopied(true); } catch { /* ignore */ }
  };

  if (!mode || !open) return null;

  return (
    <div className="a2hs" role="dialog" aria-modal="false" aria-labelledby="a2hs-title">
      <div className="a2hs-card">
        <button className="a2hs-x" onClick={close} aria-label="關閉">×</button>
        <div className="a2hs-head">
          <img src="/icons/icon-192.png" alt="" width={48} height={48} className="a2hs-icon" />
          <div>
            <p id="a2hs-title" className="a2hs-title">把 BULAII 加到主畫面</p>
            <p className="a2hs-sub">像 App 一樣全螢幕開啟，行情一點就到。</p>
          </div>
        </div>

        {mode === 'ios-safari' && (
          <ol className="a2hs-steps">
            <li><span className="a2hs-n">1</span>點畫面下方（iPad 在右上）的分享按鈕 <ShareIcon /></li>
            <li><span className="a2hs-n">2</span>往下滑，選「加入主畫面」<PlusIcon /></li>
            <li><span className="a2hs-n">3</span>右上角按「新增」</li>
          </ol>
        )}

        {mode === 'ios-inapp' && (
          <>
            <p className="a2hs-note">目前是在 App 內建的瀏覽器裡，沒辦法加入主畫面。請點右上角「⋯」選「用 Safari 開啟」，或複製網址貼到 Safari。</p>
            <div className="a2hs-actions">
              <button className="btn btn-primary" onClick={copy}><span className="btn-t">{copied ? '已複製網址' : '複製網址'}</span></button>
            </div>
          </>
        )}

        {mode === 'android' && (bip ? (
          <div className="a2hs-actions">
            <button className="btn btn-primary" onClick={install}><span className="btn-t">安裝到主畫面</span></button>
            <button className="btn" onClick={close}><span className="btn-t">之後再說</span></button>
          </div>
        ) : (
          <ol className="a2hs-steps">
            <li><span className="a2hs-n">1</span>點瀏覽器右上角的選單 ⋮</li>
            <li><span className="a2hs-n">2</span>選「加到主畫面」或「安裝應用程式」</li>
          </ol>
        ))}

        {mode !== 'android' && <button className="a2hs-later" onClick={close}>之後再說</button>}
      </div>
    </div>
  );
}

function ShareIcon() {
  return (
    <svg className="a2hs-glyph" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="分享">
      <path d="M12 3v12" /><path d="M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}
function PlusIcon() {
  return (
    <svg className="a2hs-glyph" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-label="加入">
      <rect x="3" y="3" width="18" height="18" rx="5" /><path d="M12 8v8M8 12h8" />
    </svg>
  );
}
