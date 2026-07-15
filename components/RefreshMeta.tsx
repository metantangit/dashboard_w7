"use client";

import type { Quote } from "@/lib/types";
import { formatTime } from "@/lib/format";

interface RefreshMetaProps {
  quotes: Quote[];
  updatedAt: string | null;
  loading: boolean;
  onRefresh: () => void;
}

interface Pill {
  label: string;
  count: number;
  className: string;
}

/** 값 성격별로 정직하게 개수를 센다 (실시간/종가/고시/샘플). */
function buildPills(quotes: Quote[]): Pill[] {
  const live = quotes.filter(
    (q) => q.source === "live" && q.dataKind === "live",
  ).length;
  const close = quotes.filter(
    (q) => q.source === "live" && q.dataKind === "close",
  ).length;
  const notice = quotes.filter(
    (q) => q.source === "live" && q.dataKind === "notice",
  ).length;
  const sample = quotes.filter((q) => q.source === "sample").length;

  return [
    { label: "실시간", count: live, className: "bg-[#16233b] text-[#4c82fb]" },
    { label: "종가", count: close, className: "bg-[#22242b] text-[#9aa1ac]" },
    { label: "고시", count: notice, className: "bg-[#2b2416] text-[#e6a94a]" },
    { label: "샘플", count: sample, className: "bg-[#22242b] text-[#6a7280]" },
  ].filter((p) => p.count > 0);
}

export default function RefreshMeta({
  quotes,
  updatedAt,
  loading,
  onRefresh,
}: RefreshMetaProps) {
  const pills = buildPills(quotes);

  return (
    <div className="flex items-center justify-between gap-3 px-1">
      <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-[#6a7280]">
        {pills.map((p) => (
          <span
            key={p.label}
            className={`rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums ${p.className}`}
          >
            {p.label} {p.count}
          </span>
        ))}
        <span className="ml-0.5 tabular-nums">
          {updatedAt ? `${formatTime(updatedAt)} 갱신` : "불러오는 중…"}
        </span>
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        aria-label="지금 새로고침"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#24262e] bg-[#191b21] px-3 py-1.5 text-[13px] font-semibold text-[#9aa1ac] transition-colors hover:bg-[#202228] active:bg-[#22242b] disabled:opacity-60"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          className={loading ? "animate-spin" : ""}
          aria-hidden
        >
          <path
            d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        새로고침
      </button>
    </div>
  );
}
