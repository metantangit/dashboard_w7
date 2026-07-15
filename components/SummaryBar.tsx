"use client";

import { motion } from "framer-motion";
import type { Quote } from "@/lib/types";
import {
  formatPrice,
  formatPercent,
  trendColor,
  trendMark,
} from "@/lib/format";

/** 요약 칩에 올릴 대표 종목 (순서대로). */
const HIGHLIGHTS = ["KOSPI", "KOSDAQ", ".INX", "FX_USDKRW"];

function Chip({ quote }: { quote: Quote }) {
  const color = trendColor(quote.change);
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[12px] font-medium text-[#6a7280]">
        {quote.label}
      </span>
      <div className="flex items-baseline gap-1.5">
        <span className="text-[16px] font-bold tabular-nums text-[#eaecef]">
          {formatPrice(quote)}
        </span>
        <span
          className="text-[12px] font-semibold tabular-nums"
          style={{ color }}
        >
          <span className="mr-0.5 text-[9px]">{trendMark(quote.change)}</span>
          {formatPercent(quote)}
        </span>
      </div>
    </div>
  );
}

export default function SummaryBar({
  quotes,
  date,
}: {
  quotes: Quote[];
  date: string;
}) {
  const bySymbol = new Map(quotes.map((q) => [q.naverCode, q]));
  const chips = HIGHLIGHTS.map((s) => bySymbol.get(s)).filter(
    (q): q is Quote => Boolean(q),
  );

  return (
    <motion.header
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-2xl border border-[#24262e] bg-[#191b21] p-6 shadow-[0_8px_24px_rgba(0,0,0,0.5)] sm:p-7"
    >
      <div className="flex items-center gap-2">
        <span className="inline-block h-2 w-2 rounded-full bg-[#f6465d]" />
        <span className="text-[13px] font-semibold text-[#6a7280]">{date}</span>
      </div>
      <h1 className="mt-2 text-[26px] font-extrabold leading-tight tracking-tight text-[#eaecef] sm:text-[30px]">
        오늘의 시장
      </h1>
      <p className="mt-1 text-[14px] text-[#9aa1ac]">
        지수와 환율을 한눈에. 60초마다 자동으로 갱신됩니다.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-[#22242b] pt-5 sm:grid-cols-4">
        {chips.map((q) => (
          <Chip key={q.naverCode} quote={q} />
        ))}
      </div>
    </motion.header>
  );
}
