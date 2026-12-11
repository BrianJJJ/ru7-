// 共用分派邏輯：Vercel 的 api/router.js 與自架 server/index.mjs 都用這支。
import { ROUTES } from './_routes.js';

const STATIC = new Map();
const DYNAMIC = [];
for (const [key, load] of Object.entries(ROUTES)) {
  const m = /^(.*)\/:(\w+)$/.exec(key);
  if (m) DYNAMIC.push({ prefix: m[1], param: m[2], load });
  else STATIC.set(key, load);
}

/** '/api/sig/macro' 或 'sig/macro' → { load, params } | null */
export function resolveRoute(path) {
  const p = String(path || '').replace(/^\/?api\//, '').replace(/^\/+|\/+$/g, '');
  if (!p || p.split('/').some((s) => s === '..' || s.startsWith('_'))) return null;
  if (STATIC.has(p)) return { load: STATIC.get(p), params: {} };
  const i = p.lastIndexOf('/');
  if (i > 0) {
    const head = p.slice(0, i), tail = p.slice(i + 1);
    const d = DYNAMIC.find((x) => x.prefix === head);
    if (d) return { load: d.load, params: { [d.param]: decodeURIComponent(tail) } };
  }
  return null;
}

const cache = new Map();
export async function loadHandler(route) {
  if (!cache.has(route.load)) cache.set(route.load, route.load().then((m) => m.default));
  return cache.get(route.load);
}
