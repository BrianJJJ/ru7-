// 型別化的 API 層：所有資料都來自 repo 根目錄 api/*.js（原專案後端，未修改）
const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/+$/, '');

export async function getJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { ...init, headers: { Accept: 'application/json', ...init?.headers } });
  if (!r.ok) throw new Error(`${path} → HTTP ${r.status}`);
  return r.json() as Promise<T>;
}

/* ── /api/binance ── */
export interface FutTicker {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  quoteVolume: string;
  highPrice: string;
  lowPrice: string;
  /** 非加密標的（代幣化美股、商品、指數）才有 */
  ut?: string;
}
export interface FundingRow { symbol: string; lastFundingRate: string; ut?: string }
export interface BinanceSnapshot { tickers: FutTicker[]; funding: FundingRow[]; spot: { symbol: string; lastPrice: string }[] }
export const fetchBinance = () => getJSON<BinanceSnapshot>('/api/binance');

/* ── /api/fng ── */
export interface FngPoint { value: string; value_classification: string; timestamp: string }
export const fetchFng = (limit = 30) => getJSON<{ data: FngPoint[] }>(`/api/fng?limit=${limit}`);
