"use client";

import { useCallback, useEffect, useState } from "react";
import type { MarketResponse, Quote } from "@/lib/types";
import { SAMPLE_QUOTES } from "@/lib/sample";
import SummaryBar from "@/components/SummaryBar";
import RefreshMeta from "@/components/RefreshMeta";
import MarketSection from "@/components/MarketSection";
import DetailSheet from "@/components/DetailSheet";

const POLL_MS = 60_000;

/** 홈 탭 — 시장 현황판(지수·환율). 키 없이 네이버 실데이터로 돈다. */
export default function HomeView() {
  // 첫 화면은 샘플로 즉시 렌더 → 실데이터가 오면 스무스하게 교체.
  const [quotes, setQuotes] = useState<Quote[]>(SAMPLE_QUOTES);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [today, setToday] = useState("");
  // 상세 시트로 열려 있는 종목 (naverCode). null이면 닫힘.
  const [openCode, setOpenCode] = useState<string | null>(null);

  useEffect(() => {
    setToday(
      new Date().toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "long",
      }),
    );
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/market", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: MarketResponse = await res.json();
      if (Array.isArray(data.quotes) && data.quotes.length) {
        setQuotes(data.quotes);
        setUpdatedAt(data.updatedAt);
      }
    } catch {
      // 실패해도 기존(샘플/직전) 값을 유지 — 화면은 절대 비지 않는다.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  const indices = quotes.filter((q) => q.kind === "index");
  const fx = quotes.filter((q) => q.kind === "fx");

  // 코드로 들고 있어 60초 폴링으로 값이 갱신돼도 시트 헤더가 살아있게 한다.
  const openQuote = openCode
    ? (quotes.find((q) => q.naverCode === openCode) ?? null)
    : null;

  return (
    <div className="mx-auto flex max-w-[1120px] flex-col gap-6 px-4 py-8 sm:px-8 sm:py-10">
      <SummaryBar quotes={quotes} date={today} />

      <RefreshMeta
        quotes={quotes}
        updatedAt={updatedAt}
        loading={loading}
        onRefresh={load}
      />

      <MarketSection
        title="지수"
        badge={`${indices.length}개`}
        quotes={indices}
        delay={0.05}
        onOpen={(q) => setOpenCode(q.naverCode)}
      />
      <MarketSection
        title="환율"
        badge={`${fx.length}개`}
        quotes={fx}
        delay={0.12}
        onOpen={(q) => setOpenCode(q.naverCode)}
      />

      <p className="px-1 pb-2 pt-1 text-center text-[12px] leading-relaxed text-[#6a7280]">
        시세는 네이버 금융 데이터이며 지연될 수 있습니다.
        <br />
        투자 판단의 근거로 삼지 마세요.
      </p>

      <DetailSheet quote={openQuote} onClose={() => setOpenCode(null)} />
    </div>
  );
}
