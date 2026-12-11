import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Hunter Association · 加密貨幣監控',
  description: '以獵人協會世界觀打造的加密市場監控看板，資料來自 RU7 Dashboard 開源後端。',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hant-TW">
      <body>
        <div className="bg-grid" aria-hidden />
        <div className="bg-scan" aria-hidden />
        {children}
      </body>
    </html>
  );
}
