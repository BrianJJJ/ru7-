'use client';
import { fetchBinance, fetchFng } from '@/lib/api';
import { usePoll } from '@/lib/usePoll';
import { Nav } from '@/components/Nav';
import { LiveDot, SystemWindow } from '@/components/SystemWindow';
import { PrimeTargets } from '@/components/PrimeTargets';
import { MarketPulse } from '@/components/MarketPulse';
import { FearGreed } from '@/components/FearGreed';
import { GateScanner } from '@/components/GateScanner';
import { FundingBoard } from '@/components/FundingBoard';

export default function GuildHall() {
  const bn = usePoll(fetchBinance, 15_000);
  const fng = usePoll(() => fetchFng(30), 300_000);
  const tickers = bn.data?.tickers ?? [];

  return (
    <>
      <Nav />
      <main className="hall">
        <div className="hall-banner">
          <div className="sys-code">[SYSTEM] 玩家已登入</div>
          <h1>公會大廳 <span>GUILD HALL</span></h1>
          <p>全市場即時偵測中。鎖定主要目標、觀察 Gate 異常、找出擁擠方向的獵物。</p>
        </div>

        <SystemWindow code="PRIME-TARGETS" title="主要目標" subtitle="BTC · ETH · SOL · TON 永續合約" status={<LiveDot {...bn} />} className="span-3">
          {bn.loading ? <Skeleton /> : <PrimeTargets tickers={tickers} />}
        </SystemWindow>

        <SystemWindow code="PULSE" title="市場脈搏" subtitle="Binance USDT 永續全市場" className="span-2">
          {bn.loading ? <Skeleton /> : <MarketPulse tickers={tickers} />}
        </SystemWindow>

        <SystemWindow code="MANA" title="恐懼貪婪指數" status={<LiveDot {...fng} />}>
          {fng.loading ? <Skeleton /> : <FearGreed data={fng.data?.data ?? []} />}
        </SystemWindow>

        <SystemWindow code="GATE-SCAN" title="Gate 偵測" subtitle="24h 異常波動 · 依強度分級" className="span-2">
          {bn.loading ? <Skeleton /> : <GateScanner tickers={tickers} />}
        </SystemWindow>

        <SystemWindow code="FUNDING" title="資金費率極值" subtitle="擁擠方向 = 潛在流動性獵場">
          {bn.loading ? <Skeleton /> : <FundingBoard funding={bn.data?.funding ?? []} tickers={tickers} />}
        </SystemWindow>

        <footer className="foot">
          資料來源：RU7 Dashboard 開源後端（AGPL-3.0）· 僅供參考，不構成投資建議
        </footer>
      </main>
    </>
  );
}

function Skeleton() {
  return <div className="skeleton"><span /><span /><span /></div>;
}
