// 型別化 API 層：資料全部來自 repo 根目錄 api/*.js（上游開源後端，AGPL-3.0，未修改）
const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/+$/, '');

export async function getJSON<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { headers: { Accept: 'application/json' } });
  if (!r.ok) {
    let msg = `HTTP ${r.status}`;
    try {
      const j = await r.json();
      const e = j.error ?? j.message;
      msg = typeof e === 'string' ? e : e?.message ?? JSON.stringify(e ?? msg);
    } catch { /* body 不是 JSON */ }
    throw new Error(`${path.split('?')[0]} → ${msg}`);
  }
  return r.json() as Promise<T>;
}

/* /api/binance */
export interface FutTicker { symbol: string; lastPrice: string; priceChangePercent: string; quoteVolume: string; highPrice: string; lowPrice: string; ut?: string }
export interface FundingRow { symbol: string; lastFundingRate: string; ut?: string }
export interface BinanceSnapshot { tickers: FutTicker[]; funding: FundingRow[]; spot: { symbol: string; lastPrice: string }[] }
export const fetchBinance = () => getJSON<BinanceSnapshot>('/api/binance');

/* /api/binance?mode=ticker：單一標的（先試現貨再試合約），給不在 USDT-M 合約的標的用 */
export interface SingleTicker { market: 'spot' | 'futures'; symbol: string; lastPrice: string; priceChangePercent: string; quoteVolume: string; highPrice: string; lowPrice: string }
export const fetchTicker = (symbol: string) => getJSON<SingleTicker>(`/api/binance?mode=ticker&symbol=${symbol}`);

/* /api/klines 單一標的（現貨），回傳 Binance 原始 K 線陣列 */
export const fetchSpotCloses = async (symbol: string, interval = '1h', limit = 24) =>
  (await getJSON<unknown[][]>(`/api/klines?market=spot&symbol=${symbol}&interval=${interval}&limit=${limit}`)).map((k) => +(k[4] as string));

/* /api/fng */
export interface FngPoint { value: string; value_classification: string; timestamp: string }
export const fetchFng = (limit = 30) => getJSON<{ data: FngPoint[] }>(`/api/fng?limit=${limit}`);

/* /api/klines 批次：收盤價序列 */
export const fetchCloses = (syms: string[], interval = '1h', limit = 24) =>
  getJSON<{ data: Record<string, number[]> }>(`/api/klines?symbols=${syms.join(',')}&interval=${interval}&limit=${limit}`);

/* /api/oi */
export interface OiRow { symbol: string; price: number; chg: number; oi: number; oiValue: number; oiChg: number | null; oiChgAbs: number | null }
export const fetchOi = (w = '4h') => getJSON<{ symbols: OiRow[]; window: string; ts: number }>(`/api/oi?w=${w}`);

/* /api/lsratio */
export interface LsMetric { ratio: number; long: number | null; short: number | null; prev: number }
export interface LsRow { symbol: string; price: number; chg: number; quoteVol: number; global?: LsMetric | null; topAcct?: LsMetric | null; topPos?: LsMetric | null; taker?: LsMetric | null }
export const fetchLsRatio = () => getJSON<{ symbols: LsRow[]; period: string; ts: number }>('/api/lsratio');

/* /api/liqmap */
export interface LiqPeak { price: number; usd: number }
export interface LiqMap {
  symbol: string; price: number;
  totals: { long: number; short: number; oiUsd: number };
  near: { long5: number; long10: number; short5: number; short10: number };
  peaks: { long: LiqPeak[]; short: LiqPeak[] };
  ts: number;
}
export const fetchLiqMap = (symbol = 'BTC') => getJSON<LiqMap>(`/api/liqmap?symbol=${symbol}`);

/* /api/hl：Hyperliquid 成交量前 200 交易者 */
export interface HlTrader { a: string; v: string; n: string; p: number; vol: number }
export const fetchHlLeaders = () => getJSON<HlTrader[]>('/api/hl');

/* /api/whale?type=whale：合約主動買賣淨額合成 */
export interface FlowRow { symbol: string; netFlow: number }
export interface WhalePulse {
  ts: number;
  futures: { buyPressure: FlowRow[]; sellPressure: FlowRow[]; scanned: number; oi: { btc: { oiChgPct: number } | null; eth: { oiChgPct: number } | null } };
  signal: { bias: 'bullish' | 'bearish' | 'neutral'; score: number; netFlowUSD: number; signals: string[] };
}
export const fetchWhale = () => getJSON<WhalePulse>('/api/whale?type=whale');

/* /api/news */
export interface NewsItem { title: string; link: string; source: string; ts: number }
export const fetchNews = (q: string, n = 10) => getJSON<{ items: NewsItem[] }>(`/api/news?q=${encodeURIComponent(q)}&n=${n}`);

/* /api/polymarket */
export interface PmMarket { question: string; slug: string; yPct: number; volume24hr: number; liquidity: number; endDate: string; chg1d: number | null }
export interface PmDashboard { hot: PmMarket[]; movers: PmMarket[]; crypto: PmMarket[]; ts: number }
export const fetchPolymarket = () => getJSON<PmDashboard>('/api/polymarket');

/* /api/hot-digest（需 XAI_API_KEY 或 TWITTER_TOKEN） */
export interface Narrative { title: string; why: string; stance?: string; heat?: number; tickers?: { sym: string }[] }
export interface HotDigest { ok: boolean; ts: number; narratives: Narrative[]; fading?: { title: string; why: string }[]; stale?: boolean }
export const fetchHotDigest = () => getJSON<HotDigest>('/api/hot-digest');

/* /api/lsratio?symbol=：單一標的 4 種多空比序列 [ts, ratio, longShare] */
export type LsPoint = [number, number, number | null];
export interface LsSeries { symbol: string; period: string; series: { global: LsPoint[]; topAcct: LsPoint[]; topPos: LsPoint[]; taker: LsPoint[] }; ts: number }
export const fetchLsSeries = (symbol: string, period = '1h', limit = 48) =>
  getJSON<LsSeries>(`/api/lsratio?symbol=${symbol}&period=${period}&limit=${limit}`);
