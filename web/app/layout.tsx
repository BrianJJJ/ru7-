import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Shell } from '@/components/console/Shell';
import './globals.css';
import './theme-glass.css'; // 換回 './theme-line.css' 即切回線條版

export const metadata: Metadata = {
  title: 'BULAII://console · 加密貨幣監控',
  description: '布萊的終端機風格加密市場監控台，即時資料來自 Binance、Hyperliquid、Polymarket 等公開來源。',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hant-TW">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&family=Noto+Sans+TC:wght@400;500;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
