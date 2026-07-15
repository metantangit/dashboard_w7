"use client";

import { useEffect, useState } from "react";
import { COMPLEXES, naverLandUrl, type Complex } from "@/lib/complexes";

interface Deal {
  ym: string;
  day: number;
  apt: string;
  area: number;
  floor: number;
  amount: number; // 만원
}
interface Result {
  loading: boolean;
  noKey?: boolean;
  deals: Deal[];
}

const eok = (man: number) => {
  const e = man / 10000;
  return e >= 100 ? `${Math.round(e)}억` : `${e.toFixed(1)}억`;
};
const dateLabel = (ym: string, day: number) =>
  `${ym.slice(2, 4)}.${+ym.slice(4, 6)}.${String(day).padStart(2, "0")}`;

function ComplexCard({ c, r }: { c: Complex; r: Result }) {
  const top = r.deals[0];
  const rest = r.deals.slice(1, 3);
  return (
    <div className="flex flex-col rounded-2xl border border-[#24262e] bg-[#191b21] p-5">
      <div className="text-[15px] font-bold leading-snug text-[#eaecef]">
        {c.label}
      </div>
      <div className="mt-0.5 text-[11px] text-[#6a7280]">국토부 · 30평대(84㎡)</div>

      {r.loading ? (
        <div className="mt-4 h-[52px] animate-pulse rounded-lg bg-[#22242b]" />
      ) : r.noKey ? (
        <p className="mt-4 text-[12.5px] leading-relaxed text-[#9aa1ac]">
          공공데이터 키를 <code className="rounded bg-[#22242b] px-1 py-0.5 text-[11px]">.env.local</code>에 넣으면 실거래가 뜹니다.
        </p>
      ) : top ? (
        <>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[22px] font-bold tabular-nums text-[#eaecef]">
              {eok(top.amount)}
            </span>
            <span className="text-[12px] text-[#9aa1ac]">
              {top.area.toFixed(0)}㎡ · {top.floor}층
            </span>
            <span className="ml-auto text-[11px] tabular-nums text-[#6a7280]">
              {dateLabel(top.ym, top.day)}
            </span>
          </div>
          {rest.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-[#24262e] pt-3">
              {rest.map((d, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 text-[12px] text-[#9aa1ac]"
                >
                  <span className="tabular-nums font-semibold text-[#c9d1d9]">
                    {eok(d.amount)}
                  </span>
                  <span className="text-[#6a7280]">
                    {d.area.toFixed(0)}㎡ · {d.floor}층
                  </span>
                  <span className="ml-auto tabular-nums text-[#6a7280]">
                    {dateLabel(d.ym, d.day)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="mt-4 text-[12.5px] text-[#6a7280]">
          최근 6개월 30평대 거래 없음
        </p>
      )}

      <a
        href={naverLandUrl(c)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-auto flex items-center gap-1 border-t border-[#24262e] pt-3 text-[12px] font-medium text-[#4c82fb] hover:text-[#6b9bff]"
      >
        네이버 매물 보기
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="translate-y-px">
          <path d="M7 17L17 7M17 7H9M17 7V15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </a>
    </div>
  );
}

export default function RealEstateSection() {
  const [results, setResults] = useState<Record<string, Result>>(() =>
    Object.fromEntries(COMPLEXES.map((c) => [c.key, { loading: true, deals: [] }])),
  );

  useEffect(() => {
    let alive = true;
    COMPLEXES.forEach(async (c) => {
      try {
        const res = await fetch(`/api/realestate?key=${c.key}`, { cache: "no-store" });
        const d = await res.json();
        if (!alive) return;
        setResults((prev) => ({
          ...prev,
          [c.key]: { loading: false, noKey: d?.noKey, deals: d?.deals ?? [] },
        }));
      } catch {
        if (!alive) return;
        setResults((prev) => ({
          ...prev,
          [c.key]: { loading: false, deals: [] },
        }));
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  // 대표(최신) 실거래가 높은 단지부터. 아직 안 온 건 뒤로.
  const ordered = [...COMPLEXES].sort((a, b) => {
    const pa = results[a.key]?.deals[0]?.amount ?? -1;
    const pb = results[b.key]?.deals[0]?.amount ?? -1;
    return pb - pa;
  });

  return (
    <section>
      <div className="mb-2.5 flex items-baseline gap-2 px-1">
        <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#9aa1ac]">
          부동산 실거래
        </h2>
        <span className="text-[12px] font-medium text-[#6a7280]">
          {COMPLEXES.length}개 단지 · 국토부 · 금액순
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ordered.map((c) => (
          <ComplexCard key={c.key} c={c} r={results[c.key]} />
        ))}
      </div>
    </section>
  );
}
