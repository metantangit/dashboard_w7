"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WATCHLIST } from "@/lib/watchlist";
import StockCard, { type StockQuote } from "@/components/StockCard";
import StockDetailSheet from "@/components/StockDetailSheet";
import RealEstateSection from "@/components/RealEstateSection";
import { getWatchlistVisibility } from "@/lib/watchlist-visibility";

const POLL_MS = 90_000;
const GAP_MS = 550; // 키움 유량=1 → 순차 호출 사이 간격
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type StockState = StockQuote & { error?: boolean };

const initial = (): StockState[] =>
  WATCHLIST.map((w) => ({
    code: w.code,
    label: w.label,
    price: 0,
    change: 0,
    changePercent: 0,
    spark: [],
    loading: true,
  }));

/** 종목 1개 시세 — 실패(레이트리밋 등) 시 한 번 재시도. */
async function fetchOne(
  code: string,
  label: string,
): Promise<StockQuote | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`/api/kiwoom?action=chart&code=${code}&tf=day`, {
        cache: "no-store",
      });
      const d = await res.json();
      const candles: { c: number }[] = d?.candles ?? [];
      if (d?.ok && candles.length >= 2) {
        const price = candles[candles.length - 1].c;
        const prev = candles[candles.length - 2].c;
        const change = price - prev;
        const changePercent = prev ? (change / prev) * 100 : 0;
        const spark = candles.slice(-24).map((c) => c.c);
        return { code, label, price, change, changePercent, spark };
      }
    } catch {
      await sleep(800);
      continue;
    }
    await sleep(800);
  }
  return null;
}

export default function InvestView() {
  const [stocks, setStocks] = useState<StockState[]>(initial);
  const [openCode, setOpenCode] = useState<string | null>(null);
  const running = useRef(false);

  const load = useCallback(async () => {
    if (running.current) return; // 폴링 중복 방지
    running.current = true;
    try {
      for (const w of WATCHLIST) {
        const q = await fetchOne(w.code, w.label);
        setStocks((prev) =>
          prev.map((s) => {
            if (s.code !== w.code) return s;
            if (q) return q; // 성공 → 갱신
            if (s.price > 0) return { ...s, loading: false }; // 직전 값 유지
            return { ...s, loading: false, error: true }; // 한 번도 못 받음
          }),
        );
        await sleep(GAP_MS);
      }
    } finally {
      running.current = false;
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  // 전부 실패 = 키움 키 미연결(레포만 받은 사람)
  const allFailed = stocks.every((s) => s.error);
  const { showConnectionNotice, showStockCards } =
    getWatchlistVisibility(allFailed);
  const openStock = openCode
    ? (stocks.find((s) => s.code === openCode) ?? null)
    : null;

  return (
    <div className="mx-auto flex max-w-[1120px] flex-col gap-6 px-4 py-8 sm:px-8 sm:py-10">
      <div>
        <h1 className="text-[26px] font-extrabold tracking-tight text-[#eaecef] sm:text-[30px]">
          투자
        </h1>
        <p className="mt-2 text-[14px] text-[#9aa1ac]">
          관심 종목 시세와 부동산 실거래를 한 화면에서.
        </p>
      </div>

      {/* 관심 주식 */}
      <section>
        <div className="mb-2.5 flex items-baseline gap-2 px-1">
          <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#9aa1ac]">
            관심 주식
          </h2>
          <span className="text-[12px] font-medium text-[#6a7280]">
            {WATCHLIST.length}종목 · 키움
          </span>
        </div>

        {showConnectionNotice ? (
          <div className="rounded-2xl border border-dashed border-[#2a2d35] bg-[#191b21] p-6">
            <div className="text-[15px] font-bold text-[#eaecef]">
              키움 API 연결이 필요합니다
            </div>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#9aa1ac]">
              시세를 받아오려면 키움증권 모의투자 앱키를{" "}
              <code className="rounded bg-[#22242b] px-1.5 py-0.5 text-[12px] text-[#c9d1d9]">
                .env.local
              </code>
              에 넣어주세요. (홈 탭의 환율·지수는 키 없이 바로 됩니다.)
            </p>
          </div>
        ) : null}

        {showStockCards ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stocks.map((s) => (
              <StockCard
                key={s.code}
                quote={s}
                onOpen={(q) => setOpenCode(q.code)}
              />
            ))}
          </div>
        ) : null}
      </section>

      {/* 부동산 실거래 — 국토부 30평대 */}
      <RealEstateSection />

      <StockDetailSheet stock={openStock} onClose={() => setOpenCode(null)} />
    </div>
  );
}
