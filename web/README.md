# BULAII://console — 前端（Next.js）

布萊的終端機風格（Console UI）加密市場監控台。後端沿用 repo 根目錄的 `api/*`（原 RU7 Dashboard，未修改）。

![總覽](../docs/console/overview.png)

## 模組
| 路徑 | 模組 | API | 需要 key |
|---|---|---|---|
| `/` | 市場總覽：主要標的、market.log、情緒、異動、資金費率 | `binance` `klines` `fng` | 否 |
| `/gate` | Gate 偵測：OI 異動四象限、爆倉地圖、多空比 | `oi` `liqmap` `lsratio` | 否 |
| `/hunters` | 獵人榜：主動買賣淨額、Hyperliquid 排行 | `whale?type=whale` `hl` | 否 |
| `/quests` | 任務板：價格任務、達標 log、瀏覽器通知（localStorage） | `binance` | 否 |
| `/intel` | 情報局：新聞、Polymarket、社群敘事 | `news` `polymarket` `hot-digest` | 敘事需 `XAI_API_KEY` 或 `TWITTER_TOKEN` |

## 設計系統
`components/console/`：`TerminalWindow` `LogStream` `StatusBadge` `Prompt` `Button` `MetricTile` `Progress` `DataTable` `Delta`。
色彩、字級、間距 token 在 `app/globals.css` 的 `:root`。規則：一個畫面只有一個發光視窗、一顆 primary 按鈕；漲跌一定同時有顏色與 ▲▼。

## 架構
- Next.js App Router + `output: 'export'`，build 產物在 `web/out`，純靜態
- 資料全走同網域 `/api/*`（Vercel Serverless Functions）
- build 後 `scripts/merge-legacy.mjs` 把舊版 `public/` 併入，舊首頁在 `/legacy`

## 本地開發
```bash
cd web && npm ci
cp .env.example .env.local    # NEXT_PUBLIC_API_BASE 指向已部署的網址，或 repo 根目錄 `vercel dev` 的 http://localhost:3000
npm run dev                   # http://localhost:3001
```
