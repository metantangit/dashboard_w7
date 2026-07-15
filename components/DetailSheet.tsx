"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Quote } from "@/lib/types";
import {
  formatPrice,
  formatChange,
  formatPercent,
  trendColor,
  trendMark,
  statusLabel,
} from "@/lib/format";
import DetailChart from "./DetailChart";

interface DetailSheetProps {
  quote: Quote | null;
  onClose: () => void;
}

export default function DetailSheet({ quote, onClose }: DetailSheetProps) {
  // Esc 닫기 + 열려 있는 동안 배경 스크롤 잠금.
  useEffect(() => {
    if (!quote) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [quote, onClose]);

  return (
    <AnimatePresence>
      {quote && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {/* 백드롭 */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden
          />

          {/* 시트 */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${quote.label} 상세 차트`}
            className="relative w-full rounded-t-3xl bg-[#191b21] p-6 shadow-[0_-8px_40px_rgba(0,0,0,0.6)] sm:max-w-[560px] sm:rounded-3xl sm:shadow-[0_20px_60px_rgba(0,0,0,0.6)]"
            initial={{ y: 32, opacity: 0.6, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[18px] font-bold text-[#eaecef]">
                    {quote.label}
                  </span>
                  <span className="text-[12px] text-[#6a7280]">
                    {quote.unit}
                  </span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-[24px] font-extrabold tabular-nums text-[#eaecef]">
                    {formatPrice(quote)}
                  </span>
                  <span
                    className="text-[14px] font-semibold tabular-nums"
                    style={{ color: trendColor(quote.change) }}
                  >
                    <span className="mr-0.5 text-[10px]">
                      {trendMark(quote.change)}
                    </span>
                    {formatChange(quote)}
                    <span className="ml-1 font-medium opacity-90">
                      {formatPercent(quote)}
                    </span>
                  </span>
                </div>
                <div className="mt-1 text-[12px] text-[#6a7280]">
                  {statusLabel(quote)}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="닫기"
                className="shrink-0 rounded-full p-1.5 text-[#6a7280] transition-colors hover:bg-[#22242b] hover:text-[#9aa1ac]"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            <div className="mt-5">
              <DetailChart quote={quote} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
