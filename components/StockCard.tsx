"use client";

import Sparkline from "./Sparkline";
import { trendColor, trendMark } from "@/lib/format";

export interface StockQuote {
  code: string;
  label: string;
  price: number;
  change: number;
  changePercent: number;
  spark: number[];
  loading?: boolean;
}

/** 관심 종목 하나 = 타일 카드 (키움 시세). 시장 카드와 같은 토스 톤. */
export default function StockCard({
  quote,
  onOpen,
}: {
  quote: StockQuote;
  onOpen?: (q: StockQuote) => void;
}) {
  const color = trendColor(quote.change);
  return (
    <button
      type="button"
      onClick={() => onOpen?.(quote)}
      aria-label={`${quote.label} 상세 차트 열기`}
      className="flex w-full flex-col rounded-2xl border border-[#24262e] bg-[#191b21] p-4 text-left shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition-transform duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4c82fb]/40"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[14px] font-semibold text-[#eaecef]">
            {quote.label}
          </div>
          <div className="mt-0.5 text-[11px] text-[#6a7280]">{quote.code}</div>
        </div>
      </div>

      <div className="mt-3 text-[22px] font-bold leading-none tabular-nums text-[#eaecef]">
        {quote.loading ? "—" : `₩${quote.price.toLocaleString("ko-KR")}`}
      </div>

      <div
        className="mt-1.5 text-[13px] font-semibold tabular-nums"
        style={{ color: quote.loading ? "#6a7280" : color }}
      >
        {quote.loading ? (
          "불러오는 중"
        ) : (
          <>
            <span className="mr-0.5 text-[10px]">{trendMark(quote.change)}</span>
            {Math.abs(quote.change).toLocaleString("ko-KR")}
            <span className="ml-1 font-medium opacity-90">
              {quote.changePercent >= 0 ? "+" : "−"}
              {Math.abs(quote.changePercent).toFixed(2)}%
            </span>
          </>
        )}
      </div>

      <div className="mt-3">
        <Sparkline
          points={quote.spark.length ? quote.spark : [0, 0]}
          change={quote.change}
          width={260}
          height={40}
          fluid
        />
      </div>

      <div className="mt-2 text-[11px] text-[#6a7280]">키움 · 실시간</div>
    </button>
  );
}
