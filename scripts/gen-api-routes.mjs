// 產生 api/_routes.js：把 api/_handlers 底下每支 handler 做成靜態 import 對照表。
// 原因：Vercel Hobby 一次部署最多 12 支 Serverless Function，原專案有 50+ 支。
// 改成單一入口 api/router.js 分派，Vercel 只算 1 支；自架 server 也共用同一份對照表。
// 用法：node scripts/gen-api-routes.mjs（web build 前會自動跑）
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const DIR = join(ROOT, 'api', '_handlers');
const routes = [];
(function walk(d) {
  for (const name of readdirSync(d).sort()) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (!name.endsWith('.js') || name.startsWith('_')) continue;
    const rel = relative(DIR, p).split(sep).join('/');
    const route = rel.replace(/\.js$/, '');
    const dyn = /\[(\w+)\]$/.exec(route);
    routes.push({ route, rel, dyn: dyn ? dyn[1] : null });
  }
})(DIR);

const lines = routes.map(({ route, rel, dyn }) => {
  const key = dyn ? route.replace(/\[\w+\]$/, ':' + dyn) : route;
  return `  '${key}': () => import('./_handlers/${rel}'),`;
});
const out = `// 自動產生，請勿手改：node scripts/gen-api-routes.mjs
// key 是 /api/ 之後的路徑；:name 代表動態參數（原本的 [name].js）
export const ROUTES = {
${lines.join('\n')}
};
`;
writeFileSync(join(ROOT, 'api', '_routes.js'), out);
console.log(`[gen-api-routes] ${routes.length} routes → api/_routes.js`);
