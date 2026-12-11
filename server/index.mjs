// 自架用 Node server（DigitalOcean App Platform / Droplet / 任何 Docker 主機）
// - /api/*      ：直接載入 repo 根目錄 api/*.js（Vercel handler 格式），不改後端程式
// - 其他路徑    ：提供 web/out 靜態檔（cleanUrls：/gate → gate.html）
// - vercel.json ：沿用 redirects、rewrites（含外部代理）、headers、crons
// - 快取        ：模擬 Vercel CDN，依 handler 設的 s-maxage / stale-while-revalidate 在記憶體快取 GET 回應
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const API_DIR = join(ROOT, 'api');
const STATIC_DIR = resolve(process.env.STATIC_DIR || join(ROOT, 'web', 'out'));
const PORT = +(process.env.PORT || 8080);
const VC = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));

// 部分 handler 會用 VERCEL_URL / RU7_API_BASE 呼叫自己的 API
process.env.RU7_API_BASE ||= `http://127.0.0.1:${PORT}`;

/* ── 路徑樣式：/a/:x/:rest* → RegExp ── */
function compile(pattern) {
  const keys = [];
  const re = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\/:(\w+)(\*)?/g, (_, k, star) => {
    keys.push(k);
    return star ? '(?:/(.*))?' : '/([^/]+)';
  });
  return { re: new RegExp(`^${re}/?$`), keys };
}
function fill(dest, params) {
  return dest.replace(/:(\w+)\*?/g, (_, k) => params[k] ?? '');
}
const redirects = (VC.redirects || []).map((r) => ({ ...r, ...compile(r.source) }));
const rewrites = (VC.rewrites || []).map((r) => ({ ...r, ...compile(r.source) }));
// headers 的 source 帶有 (a|b)、(.*) 這類正規式群組，直接當 RegExp 用
const headerRules = (VC.headers || []).map((h) => ({ ...h, keys: [], re: new RegExp(`^${h.source.replace(/\./g, '\\.')}$`) }));
function match(rules, path) {
  for (const r of rules) {
    const m = path.match(r.re);
    if (m) return { rule: r, params: Object.fromEntries(r.keys.map((k, i) => [k, m[i + 1] ?? ''])) };
  }
  return null;
}

/* ── API 路由：api/foo.js、api/a/b.js、api/sig/[type].js ── */
const handlerCache = new Map();
async function resolveApi(path) {
  const parts = path.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  if (!parts.length || parts.some((p) => p.startsWith('_') || p === '..')) return null;
  const direct = join(API_DIR, ...parts) + '.js';
  if (existsSync(direct)) return { file: direct, params: {} };
  // 最後一段是動態參數：api/<dir>/[name].js
  const dir = join(API_DIR, ...parts.slice(0, -1));
  if (existsSync(dir)) {
    const { readdirSync } = await import('node:fs');
    const dyn = readdirSync(dir).find((f) => /^\[\w+\]\.js$/.test(f));
    if (dyn) return { file: join(dir, dyn), params: { [dyn.slice(1, -4)]: decodeURIComponent(parts.at(-1)) } };
  }
  return null;
}
async function loadHandler(file) {
  if (!handlerCache.has(file)) handlerCache.set(file, import(pathToFileURL(file).href).then((m) => m.default));
  return handlerCache.get(file);
}

/* ── 讓 Node 的 res 長得像 Vercel 的 res ── */
function decorate(res) {
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (obj) => {
    if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
    return res;
  };
  res.send = (body) => {
    if (body == null) return res.end();
    if (typeof body === 'object' && !Buffer.isBuffer(body)) return res.json(body);
    if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end(body);
    return res;
  };
  res.redirect = (a, b) => { const [code, url] = typeof a === 'number' ? [a, b] : [307, a]; res.statusCode = code; res.setHeader('Location', url); res.end(); return res; };
  return res;
}
async function readBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const chunks = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size > 1e6) throw new Error('body too large'); chunks.push(c); }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return undefined;
  if ((req.headers['content-type'] || '').includes('application/json')) { try { return JSON.parse(raw); } catch { return raw; } }
  if ((req.headers['content-type'] || '').includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
  return raw;
}

/* ── 記憶體 CDN 快取（依 s-maxage / stale-while-revalidate） ── */
const cdn = new Map(); // key → { status, headers, body, fresh, stale }
const MAX_ENTRIES = 2000;
function cacheWindow(cc = '') {
  const s = /s-maxage=(\d+)/.exec(cc), w = /stale-while-revalidate=(\d+)/.exec(cc);
  if (!s || /no-store|private/.test(cc)) return null;
  return { fresh: +s[1] * 1000, stale: (+s[1] + (w ? +w[1] : 0)) * 1000 };
}

/** 在記憶體裡跑 handler，收集回應 */
async function runHandler(file, params, req, url, body) {
  const handler = await loadHandler(file);
  const query = { ...Object.fromEntries(url.searchParams), ...params };
  return new Promise((resolveRun) => {
    const headers = {};
    const chunks = [];
    const fake = decorate({
      statusCode: 200,
      setHeader: (k, v) => { headers[k.toLowerCase()] = v; },
      getHeader: (k) => headers[k.toLowerCase()],
      removeHeader: (k) => { delete headers[k.toLowerCase()]; },
      writeHead: (code, h) => { fake.statusCode = code; Object.entries(h || {}).forEach(([k, v]) => { headers[k.toLowerCase()] = v; }); return fake; },
      write: (c) => { chunks.push(Buffer.from(c)); return true; },
      end: (c) => { if (c != null) chunks.push(Buffer.from(c)); resolveRun({ status: fake.statusCode, headers, body: Buffer.concat(chunks) }); return fake; },
    });
    const vreq = Object.assign(Object.create(req), { query, body, url: url.pathname + url.search, method: req.method, headers: req.headers, cookies: {} });
    Promise.resolve(handler(vreq, fake)).catch((err) => {
      console.error(`[api] ${url.pathname}`, err);
      if (!chunks.length) resolveRun({ status: 500, headers: { 'content-type': 'application/json' }, body: Buffer.from(JSON.stringify({ error: String(err?.message || err) })) });
    });
  });
}

async function handleApi(req, res, url) {
  const route = await resolveApi(url.pathname);
  if (!route) return sendJson(res, 404, { error: 'not_found', path: url.pathname });
  const body = await readBody(req);
  const cacheable = req.method === 'GET' && !url.searchParams.has('nc');
  const key = url.pathname + url.search;
  const now = Date.now();
  const hit = cacheable ? cdn.get(key) : null;

  const exec = async () => {
    const out = await runHandler(route.file, route.params, req, url, body);
    const win = cacheable && out.status < 400 ? cacheWindow(String(out.headers['cache-control'] || '')) : null;
    if (win) {
      if (cdn.size >= MAX_ENTRIES) cdn.delete(cdn.keys().next().value);
      cdn.set(key, { ...out, fresh: Date.now() + win.fresh, stale: Date.now() + win.stale, refreshing: false });
    }
    return out;
  };

  let out, state = 'MISS';
  if (hit && now < hit.fresh) { out = hit; state = 'HIT'; }
  else if (hit && now < hit.stale) {
    out = hit; state = 'STALE';
    if (!hit.refreshing) { hit.refreshing = true; exec().catch(() => { hit.refreshing = false; }); }
  } else out = await exec();

  res.writeHead(out.status, { ...out.headers, 'x-cache': state });
  res.end(req.method === 'HEAD' ? undefined : out.body);
}

/* ── 外部代理（vercel.json rewrites 指到 https://） ── */
async function proxy(res, target, url) {
  const t = new URL(target);
  url.searchParams.forEach((v, k) => t.searchParams.set(k, v));
  try {
    const r = await fetch(t, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ru7-selfhost/1.0)', Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/json', 'Cache-Control': 'public, max-age=60' });
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { sendJson(res, 502, { error: String(e.message || e) }); }
}

/* ── 靜態檔 ── */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml' };
async function fileAt(p) {
  const abs = resolve(STATIC_DIR, '.' + p);
  if (abs !== STATIC_DIR && !abs.startsWith(STATIC_DIR + sep)) return null;
  try { const s = await stat(abs); return s.isFile() ? abs : null; } catch { return null; }
}
async function serveStatic(req, res, path) {
  const candidates = path === '/' ? ['/index.html'] : [path, `${path}.html`, `${path.replace(/\/$/, '')}/index.html`];
  for (const c of candidates) {
    const f = await fileAt(decodeURIComponent(c));
    if (f) {
      const ext = extname(f);
      const h = { 'Content-Type': TYPES[ext] || 'application/octet-stream' };
      if (path.startsWith('/_next/static/')) h['Cache-Control'] = 'public, max-age=31536000, immutable';
      res.writeHead(200, h);
      return res.end(req.method === 'HEAD' ? undefined : await readFile(f));
    }
  }
  const nf = await fileAt('/404.html');
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(nf ? await readFile(nf) : 'not found');
}

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

/* ── 主流程 ── */
const server = http.createServer(async (req, res) => {
  const t0 = Date.now();
  try {
    const url = new URL(req.url, 'http://local');
    let path = url.pathname;

    const hdr = match(headerRules, path);
    if (hdr) for (const { key, value } of hdr.rule.headers) res.setHeader(key, value);

    const rd = match(redirects, path);
    if (rd) {
      res.writeHead(rd.rule.permanent ? 308 : 307, { Location: fill(rd.rule.destination, rd.params) + url.search });
      return res.end();
    }
    const rw = match(rewrites, path);
    if (rw) {
      const dest = fill(rw.rule.destination, rw.params);
      if (/^https?:\/\//.test(dest)) return await proxy(res, dest, url);
      path = dest;
      url.pathname = dest;
    }

    if (path.startsWith('/api/')) return await handleApi(req, res, url);
    return await serveStatic(req, res, path);
  } catch (e) {
    console.error('[server]', e);
    if (!res.headersSent) sendJson(res, 500, { error: 'internal_error' });
    else res.end();
  } finally {
    if (process.env.LOG_REQUESTS) res.on('finish', () => console.log(`${req.method} ${req.url} ${res.statusCode} ${Date.now() - t0}ms`));
  }
});

// ── crons ──
for (const c of VC.crons || []) {
  // 支援「*/N * * * *」（每 N 分鐘）與「M H * * *」（每天固定時間，UTC）
  const m = /^\*\/(\d+) \* \* \* \*$/.exec(c.schedule);
  const d = /^(\d+) (\d+) \* \* \*$/.exec(c.schedule);
  if (!m && !d) { console.warn(`[cron] 不支援的排程 ${c.schedule}，略過 ${c.path}`); continue; }
  // 自架不受 Vercel Hobby 每日一次的限制：每日排程改成每 30 分鐘跑一次，維持原專案的更新頻率
  const every = m ? +m[1] * 60_000 : +(process.env.CRON_DAILY_EVERY_MIN || 30) * 60_000;
  setInterval(() => {
    fetch(`http://127.0.0.1:${PORT}${c.path}`, { headers: process.env.CRON_SECRET ? { Authorization: `Bearer ${process.env.CRON_SECRET}` } : {} })
      .then((r) => console.log(`[cron] ${c.path} → ${r.status}`))
      .catch((e) => console.error(`[cron] ${c.path}`, e.message));
  }, every).unref();
}

server.listen(PORT, () => console.log(`[ru7] listening on :${PORT} · static=${STATIC_DIR}`));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => server.close(() => process.exit(0)));
