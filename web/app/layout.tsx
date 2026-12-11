import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Shell } from '@/components/console/Shell';
import { InstallHint } from '@/components/InstallHint';
import './globals.css';
import './theme-glass.css'; // 換回 './theme-line.css' 即切回線條版

export const metadata: Metadata = {
  title: 'BULAII://console · 加密貨幣監控',
  description: '布萊的加密市場監控台，即時資料來自 Binance、Hyperliquid、Polymarket 等公開來源。',
  applicationName: 'BULAII',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'BULAII', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [{ url: '/icons/favicon-32.png', sizes: '32x32' }, { url: '/icons/icon-192.png', sizes: '192x192' }],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#06070d',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hant-TW">
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&family=Noto+Sans+TC:wght@400;500;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Shell>{children}</Shell>
        <InstallHint />
      </body>
    </html>
  );
}
