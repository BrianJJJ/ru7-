// build 後把原專案 public/ 的舊頁面併進 web/out，新首頁優先，舊首頁改放 /legacy。
// 這樣 /stocks、/hyperliquid、/polymarket、/coin 等原頁面與 /js、/img 資源都照常可用。
import { cpSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'out');
const legacy = join(here, '..', '..', 'public');

if (!existsSync(legacy)) process.exit(0);
for (const name of readdirSync(legacy)) {
  const dest = join(out, name);
  if (name === 'index.html') continue;
  cpSync(join(legacy, name), dest, { recursive: true, force: false, errorOnExist: false });
}
copyFileSync(join(legacy, 'index.html'), join(out, 'legacy.html'));
console.log('[merge-legacy] legacy pages merged; old home → /legacy');
