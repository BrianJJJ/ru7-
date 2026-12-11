# Hunter Association 前端（Next.js）

以 Solo Leveling「獵人協會」世界觀重新打造的加密市場監控前端。後端沿用 repo 根目錄的 `api/*`（原 RU7 Dashboard，未修改）。

![公會大廳](../docs/hunter-guild-hall.png)

## 架構
- Next.js App Router + `output: 'export'`，build 產物在 `web/out`，純靜態
- 資料全走同網域 `/api/*`（Vercel Serverless Functions）
- build 後 `scripts/merge-legacy.mjs` 會把舊版 `public/` 頁面併入，舊首頁搬到 `/legacy`，`/stocks`、`/hyperliquid` 等原頁面照常可用

## 本地開發
```bash
cd web && npm ci
cp .env.example .env.local    # NEXT_PUBLIC_API_BASE 指向已部署的網址，或 repo 根目錄 `vercel dev` 的 http://localhost:3000
npm run dev                   # http://localhost:3001
```

## 模組路線圖
| 模組 | 狀態 | API |
|---|---|---|
| 公會大廳 | ✅ v0.1 | `binance` `fng` |
| Gate 偵測（OI / 爆倉 / 多空比） | 🔒 | `oi` `coinglass` `liqmap` `lsratio` |
| S 級獵人榜（鯨魚 / HL 大戶） | 🔒 | `hl` `whale` `hyperbot` |
| 任務板（警報 / 觀察清單） | 🔒 | `sig`、localStorage |
| 情報局（新聞 / 敘事 / Polymarket） | 🔒 | `news` `hot-digest` `polymarket` |
