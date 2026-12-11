'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { hms } from '@/lib/format';
import { SparkDefs } from './Spark';

const NAV = [
  { href: '/', key: '1', label: '總覽', path: '~' },
  { href: '/gate', key: '2', label: 'Gate 偵測', path: '~/gate' },
  { href: '/hunters', key: '3', label: '獵人榜', path: '~/hunters' },
  { href: '/quests', key: '4', label: '任務板', path: '~/quests' },
  { href: '/intel', key: '5', label: '情報局', path: '~/intel' },
];

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname().replace(/\/$/, '') || '/';
  const [clock, setClock] = useState('--:--:--');
  useEffect(() => {
    const tick = () => setClock(hms());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  const cur = NAV.find((n) => n.href === pathname) ?? (pathname === '/token' ? { href: '/token', key: '', label: 'token', path: '~/token' } : NAV[0]);

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark glass-only" aria-hidden>B</span><span className="c-primary caret">&gt;</span> BULAII<span className="muted brand-sep">://</span><span className="brand-word">console</span>
          <span className="muted brand-sub"> crypto surveillance v0.2</span>
        </div>
        <nav className="nav" aria-label="modules">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={n.href === cur.href ? 'on' : ''}>
              <span className="muted nav-key">{n.key}:</span>{n.label}
            </Link>
          ))}
          <a href="/legacy" className="nav-legacy">legacy ↗</a>
        </nav>
        <div className="nav-extra">
          <span className="badge badge-live"><span className="blink-dot">●</span>LIVE</span>
          <a className="avatar" href="https://github.com/BrianJJJ" target="_blank" rel="noreferrer" aria-label="Bulaii">B</a>
        </div>
      </header>
      <SparkDefs />
      <main className="page">{children}</main>
      <footer className="statusbar">
        <span>[<span className="c-primary">bulaii</span>] {cur.path}</span>
        <span className="muted">僅供參考，不構成投資建議 · <a href="https://github.com/BrianJJJ/ru7-" target="_blank" rel="noreferrer" className="muted">source (AGPL-3.0) ↗</a></span>
        <span className="num">TPE {clock}</span>
      </footer>
    </>
  );
}
