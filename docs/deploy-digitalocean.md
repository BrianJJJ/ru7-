# 部署到 DigitalOcean

這個 repo 原本是為 Vercel 設計的（`api/*.js` 是 Vercel Serverless handler）。`server/index.mjs` 把它包成一般的 Node 服務，所以可以直接跑在 DigitalOcean 上，後端程式一行都不用改。

## server 做了什麼
- `/api/*`：載入 `api/*.js`，支援 `api/sig/[type].js` 這類動態路由
- 其他路徑：提供 `web/out` 的靜態檔，`/gate` 會對應到 `gate.html`
- 沿用 `vercel.json` 的 redirects、rewrites（含 DexScreener 外部代理）、headers 和 crons
- 記憶體快取：依 handler 設定的 `s-maxage` / `stale-while-revalidate` 快取 GET 回應，回應標頭的 `x-cache` 會標示 HIT、STALE 或 MISS，用來避免打爆上游 API 的 rate limit

## 方法 A：App Platform（推薦，免管主機）
1. DO 後台 → **Create App** → GitHub → 選 `BrianJJJ/ru7-`，分支選 `feat/hunter-frontend`（PR 合併後改選 `main`）
2. App Platform 會自動偵測 `Dockerfile`，HTTP port 填 `8080`
3. Region 選 **Singapore (sgp)**，離 Binance 和台灣都近
4. Environment Variables 照 `.env.example` 填需要的 key。全部都是選填
5. Deploy

或用 CLI：`doctl apps create --spec .do/app.yaml`

## 方法 B：Droplet + Docker
```bash
git clone -b feat/hunter-frontend https://github.com/BrianJJJ/ru7-.git && cd ru7-
cp .env.example .env    # 填 key
docker build -t bulaii-console .
docker run -d --name bulaii-console --restart unless-stopped --env-file .env -p 80:8080 bulaii-console
```
HTTPS 可以在前面加 Caddy，或改用 DO Load Balancer。

## 本機不用 Docker
```bash
cd web && npm ci && npm run build && cd ..
node server/index.mjs           # http://localhost:8080
```

## 注意
- 需要 Node 22 以上：`api/*.js` 是 ESM，但 repo 根目錄沒有 `package.json`，要靠 Node 22 的自動模組偵測
- Binance 會擋部分地區的 IP，DO 的 Singapore 機房可以正常連
- `vercel.json` 的 Vercel 部署設定仍然保留，兩邊都能部署

## 後端結構（為了 Vercel Hobby 免費方案）
Vercel Hobby 一次部署最多 12 支 Serverless Function，原專案有 50 多支。所以做了以下調整：
- 原本的 handler 全部搬到 `api/_handlers/`，程式邏輯沒有修改。底線開頭的檔案不算 function
- `api/router.js` 是唯一入口，`vercel.json` 把 `/api/:path*` rewrite 過去
- `api/_routes.js` 是對照表，由 `scripts/gen-api-routes.mjs` 在 build 時自動產生
- 自架 server 和 Vercel 共用 `api/_dispatch.js`，兩邊的路由行為一致
- 新增 handler 時，放進 `api/_handlers/` 就會自動生效
