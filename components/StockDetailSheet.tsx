"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TREND, trendColor, trendMark } from "@/lib/format";
import type { StockQuote } from "./StockCard";

const PERIODS: { key: string; label: string; n: number }[] = [
  { key: "1w", label: "1주", n: 5 },
  { key: "1m", label: "1개월", n: 22 },
  { key: "3m", label: "3개월", n: 66 },
  { key: "1y", label: "1년", n: 250 },
];

const won = (n: number) => `₩${Math.round(n).toLocaleString("ko-KR")}`;
function dateLabel(t: string) {
  if (!t || t.length < 8) return t;
  return `${+t.slice(4, 6)}/${+t.slice(6, 8)}`;
}

const W = 680;
const H = 220;
const PAD = 18;

function Chart({ closes, dates }: { closes: number[]; dates: string[] }) {
  if (closes.length < 2)
    return (
      <div className="flex h-[220px] items-center justify-center text-[13px] text-[#6a7280]">
        차트 데이터를 불러오지 못했어요.
      </div>
    );
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;
  const innerH = H - PAD * 2;
  const xy = closes.map((c, i) => {
    const x = (i / (closes.length - 1)) * W;
    const y = PAD + (1 - (c - min) / span) * innerH;
    return [x, y] as const;
  });
  const line = xy
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L${W} ${H} L0 ${H} Z`;
  const rising = closes[closes.length - 1] >= closes[0];
  const color = rising ? TREND.up : TREND.down;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[220px] w-full" role="img" aria-label="기간 차트">
        <defs>
          <linearGradient id="stock-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.18" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#stock-fill)" />
        <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="pointer-events-none absolute right-1 top-0 text-[11px] font-semibold tabular-nums text-[#f6465d]">
        고 {won(max)}
      </div>
      <div className="pointer-events-none absolute bottom-6 right-1 text-[11px] font-semibold tabular-nums text-[#4c82fb]">
        저 {won(min)}
      </div>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[#6a7280]">
        <span>{dateLabel(dates[0])}</span>
        <span>{dateLabel(dates[dates.length - 1])}</span>
      </div>
    </div>
  );
}

export default function StockDetailSheet({
  stock,
  onClose,
}: {
  stock: StockQuote | null;
  onClose: () => void;
}) {
  const [candles, setCandles] = useState<{ t: string; c: number }[]>([]);
  const [loading, setLoading] = useState(false);
  const [period, setPeriod] = useState("3m");

  // 열릴 때 일봉 250개(≈1년) 한 번만 받아온다.
  useEffect(() => {
    if (!stock) return;
    let alive = true;
    setLoading(true);
    setCandles([]);
    setPeriod("3m");
    fetch(`/api/kiwoom?action=chart&code=${stock.code}&tf=day`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setCandles(Array.isArray(d?.candles) ? d.candles : []);
      })
      .catch(() => alive && setCandles([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [stock]);

  // Esc 닫기 + 배경 스크롤 잠금
  useEffect(() => {
    if (!stock) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [stock, onClose]);

  const n = PERIODS.find((p) => p.key === period)?.n ?? 66;
  const sliced = candles.slice(-n);
  const color = stock ? trendColor(stock.change) : TREND.flat;

  return (
    <AnimatePresence>
      {stock && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
          <motion.div
            className="relative w-full rounded-t-3xl border border-[#24262e] bg-[#191b21] p-6 shadow-[0_-8px_40px_rgba(0,0,0,0.6)] sm:max-w-[560px] sm:rounded-3xl sm:shadow-[0_20px_60px_rgba(0,0,0,0.6)]"
            initial={{ y: 40, opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[18px] font-bold text-[#eaecef]">{stock.label}</div>
                <div className="mt-0.5 text-[12px] text-[#6a7280]">{stock.code} · 키움</div>
                <div className="mt-2 text-[24px] font-extrabold tabular-nums text-[#eaecef]">
                  {won(stock.price)}
                </div>
                <div className="mt-0.5 text-[13px] font-semibold tabular-nums" style={{ color }}>
                  <span className="mr-0.5 text-[10px]">{trendMark(stock.change)}</span>
                  {Math.abs(stock.change).toLocaleString("ko-KR")}
                  <span className="ml-1 font-medium opacity-90">
                    {stock.changePercent >= 0 ? "+" : "−"}
                    {Math.abs(stock.changePercent).toFixed(2)}%
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="닫기"
                className="shrink-0 rounded-full p-1.5 text-[#6a7280] transition-colors hover:bg-[#22242b] hover:text-[#9aa1ac]"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <div className="mt-5 flex gap-1 rounded-xl bg-[#22242b] p-1">
              {PERIODS.map((p) => {
                const active = p.key === period;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setPeriod(p.key)}
                    aria-pressed={active}
                    className={`flex-1 rounded-lg py-1.5 text-[13px] font-semibold transition-colors ${
                      active
                        ? "bg-[#191b21] text-[#eaecef] shadow-[0_1px_3px_rgba(0,0,0,0.55)]"
                        : "text-[#6a7280] hover:text-[#9aa1ac]"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              {loading ? (
                <div className="h-[240px] animate-pulse rounded-xl bg-[#22242b]" />
              ) : (
                <Chart closes={sliced.map((c) => c.c)} dates={sliced.map((c) => c.t)} />
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
