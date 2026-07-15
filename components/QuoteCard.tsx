import type { Quote } from "@/lib/types";
import {
  formatPrice,
  formatChange,
  formatPercent,
  trendColor,
  trendMark,
  statusLabel,
} from "@/lib/format";
import Sparkline from "./Sparkline";

/**
 * 종목 하나 = 타일 카드.
 * 상단 이름(+단위) → 큰 현재가 → 등락(한국 관례색) → 하단 카드폭 스파크라인.
 */
export default function QuoteCard({
  quote,
  onOpen,
}: {
  quote: Quote;
  onOpen?: (quote: Quote) => void;
}) {
  const color = trendColor(quote.change);
  const isSample = quote.source === "sample";

  return (
    <button
      type="button"
      onClick={() => onOpen?.(quote)}
      aria-label={`${quote.label} 상세 차트 열기`}
      className="flex w-full flex-col rounded-2xl border border-[#24262e] bg-[#191b21] p-4 text-left shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition-transform duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4c82fb]/40">
      {/* 이름 + 단위 */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[14px] font-semibold text-[#eaecef]">
            {quote.label}
          </div>
          <div className="mt-0.5 text-[11px] text-[#6a7280]">{quote.unit}</div>
        </div>
        {isSample && (
          <span
            className="shrink-0 rounded-full bg-[#22242b] px-1.5 py-0.5 text-[10px] font-medium text-[#6a7280]"
            title="실데이터를 못 받아 참고용 샘플을 표시 중"
          >
            샘플
          </span>
        )}
      </div>

      {/* 현재가 */}
      <div className="mt-3 text-[22px] font-bold leading-none tabular-nums text-[#eaecef]">
        {formatPrice(quote)}
      </div>

      {/* 등락 */}
      <div
        className="mt-1.5 text-[13px] font-semibold tabular-nums"
        style={{ color }}
      >
        <span className="mr-0.5 text-[10px]">{trendMark(quote.change)}</span>
        {formatChange(quote)}
        <span className="ml-1 font-medium opacity-90">
          {formatPercent(quote)}
        </span>
      </div>

      {/* 스파크라인 (카드 폭 채움) */}
      <div className="mt-3">
        <Sparkline
          points={quote.spark}
          change={quote.change}
          width={260}
          height={40}
          fluid
        />
      </div>

      {/* 정직성 라벨: 값의 성격 + 시각 */}
      <div className="mt-2 text-[11px] text-[#6a7280]">
        {statusLabel(quote)}
      </div>
    </button>
  );
}
