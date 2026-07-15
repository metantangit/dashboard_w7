"use client";

import { motion } from "framer-motion";
import type { Quote } from "@/lib/types";
import QuoteCard from "./QuoteCard";

interface MarketSectionProps {
  title: string;
  /** 우측 라벨 (예: "6개") */
  badge?: string;
  quotes: Quote[];
  /** 진입 애니메이션 시작 지연 (섹션마다 어긋나게) */
  delay?: number;
  /** 카드 클릭 시 상세 시트 열기 */
  onOpen?: (quote: Quote) => void;
}

const container = {
  hidden: {},
  show: (delay: number) => ({
    transition: { staggerChildren: 0.04, delayChildren: delay },
  }),
};

const item = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] as const },
  },
};

/** "지수" / "환율" 섹션 — 종목 타일들을 반응형 그리드로 감싼다. */
export default function MarketSection({
  title,
  badge,
  quotes,
  delay = 0,
  onOpen,
}: MarketSectionProps) {
  return (
    <section>
      <div className="mb-2.5 flex items-baseline gap-2 px-1">
        <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#9aa1ac]">
          {title}
        </h2>
        {badge && (
          <span className="text-[12px] font-medium text-[#6a7280]">
            {badge}
          </span>
        )}
      </div>

      <motion.ul
        variants={container}
        custom={delay}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        {quotes.map((quote) => (
          <motion.li key={quote.naverCode} variants={item}>
            <QuoteCard quote={quote} onOpen={onOpen} />
          </motion.li>
        ))}
      </motion.ul>
    </section>
  );
}
