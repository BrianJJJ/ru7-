const MODULES = [
  { label: '公會大廳', href: '/', ready: true },
  { label: 'Gate 偵測', href: '#', ready: false },
  { label: 'S 級獵人榜', href: '#', ready: false },
  { label: '任務板', href: '#', ready: false },
  { label: '情報局', href: '#', ready: false },
];

export function Nav() {
  return (
    <nav className="nav">
      <div className="brand">
        <span className="brand-glyph">◆</span>
        <div>
          <div className="brand-name">HUNTER ASSOCIATION</div>
          <div className="brand-sub">Crypto Surveillance System</div>
        </div>
      </div>
      <ul className="nav-list">
        {MODULES.map((m) => (
          <li key={m.label}>
            {m.ready ? <a href={m.href} className="on">{m.label}</a> : <span className="locked" title="開發中">{m.label}<em>LOCKED</em></span>}
          </li>
        ))}
        <li><a href="/legacy" className="ghost">舊版看板 ↗</a></li>
      </ul>
    </nav>
  );
}
