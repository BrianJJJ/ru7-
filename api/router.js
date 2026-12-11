// Vercel 單一入口：vercel.json 把 /api/:path* rewrite 到 /api/router?__p=:path*
// 這樣整個後端在 Vercel 只算 1 支 Serverless Function（Hobby 上限 12 支）。
import { loadHandler, resolveRoute } from './_dispatch.js';

export const config = { maxDuration: 60 };

export default async function router(req, res) {
  const raw = req.query?.__p;
  const path = Array.isArray(raw) ? raw.join('/') : String(raw || '');
  const route = resolveRoute(path);
  if (!route) return res.status(404).json({ error: 'not_found', path: `/api/${path}` });

  const query = { ...req.query, ...route.params };
  delete query.__p;
  req.query = query;
  // 讓 handler 看到的 req.url 跟原本一樣
  const qs = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, String(v)]]))).toString();
  try { req.url = `/api/${path}${qs ? `?${qs}` : ''}`; } catch { /* 部分 runtime 的 req.url 唯讀 */ }

  const handler = await loadHandler(route);
  return handler(req, res);
}
