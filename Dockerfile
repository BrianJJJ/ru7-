# 自架映像：DigitalOcean App Platform / Droplet / 任何 Docker 主機
# 1) build Next.js 靜態前端（web/out，含舊版 public/ 頁面）
FROM node:22-alpine AS web
WORKDIR /app
COPY public ./public
COPY web/package.json web/package-lock.json ./web/
RUN cd web && npm ci --no-audit --no-fund
COPY web ./web
RUN cd web && npm run build

# 2) 執行：Node server 掛 api/*.js + 靜態檔
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY api ./api
COPY mcp ./mcp
COPY server ./server
COPY vercel.json ./
COPY --from=web /app/web/out ./web/out
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
CMD ["node", "server/index.mjs"]
