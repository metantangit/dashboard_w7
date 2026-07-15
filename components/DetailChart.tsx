"use client";

import { useEffect, useState } from "react";
import type { ChartPeriod, ChartPoint, ChartResponse, Quote } from "@/lib/types";
import { TREND } from "@/lib/format";

const PERIODS: { key: ChartPeriod; label: string }[] = [
  { key: "1w", label: "1주" },
  { key: "1m", label: "1개월" },
  { key: "3m", label: "3개월" },
  { key: "1y", label: "1년" },
];

/** "20260708" 또는 "2026-07-08" → Date */
function parseT(t: string): Date {
  if (t.includes("-")) return new Date(t);
  const y = +t.slice(0, 4);
  const m = +t.slice(4, 6);
  const d = +t.slice(6, 8);
  return new Date(y, m - 1, d);
}

function dateLabel(t: string, long = false): string {
  const d = parseT(t);
  if (Number.isNaN(d.getTime())) return t;
  return long
    ? `${String(d.getFullYear()).slice(2)}.${d.getMonth() + 1}`
    : `${d.getMonth() + 1}/${d.getDate()}`;
}

function fmtVal(n: number, kind: Quote["kind"]): string {
  const num = n.toLocaleString("ko-KR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return kind === "fx" ? `₩${num}` : num;
}

const W = 680;
const H = 220;
const PAD_Y = 18;

function ChartBody({ points, kind }: { points: ChartPoint[]; kind: Quote["kind"] }) {
  if (points.length < 2) {
    return (
      <div className="flex h-[220px] items-center justify-center text-[13px] text-[#6a7280]">
        차트 데이터를 불러오지 못했어요.
      </div>
    );
  }

  const closes = points.map((p) => p.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;
  const innerH = H - PAD_Y * 2;

  const xy = points.map((p, i) => {
    const x = (i / (points.length - 1)) * W;
    const y = PAD_Y + (1 - (p.close - min) / span) * innerH;
    return [x, y] as const;
  });

  const line = xy
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L${W} ${H} L0 ${H} Z`;

  const rising = closes[closes.length - 1] >= closes[0];
  const color = rising ? TREND.up : TREND.down;

  const maxY = PAD_Y + (1 - (max - min) / span) * innerH;
  const minY = PAD_Y + innerH;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-[220px] w-full"
        role="img"
        aria-label="기간 차트"
      >
        <defs>
          <linearGradient id="detail-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.18" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* 고가/저가 보조선 */}
        <line
          x1="0"
          y1={maxY}
          x2={W}
          y2={maxY}
          stroke="#24262e"
          strokeWidth="1"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="0"
          y1={minY}
          x2={W}
          y2={minY}
          stroke="#24262e"
          strokeWidth="1"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <path d={area} fill="url(#detail-fill)" />
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* 고가/저가 라벨 (오버레이) */}
      <div className="pointer-events-none absolute right-1 top-0 text-[11px] font-semibold tabular-nums text-[#f6465d]">
        고 {fmtVal(max, kind)}
      </div>
      <div className="pointer-events-none absolute bottom-0 right-1 text-[11px] font-semibold tabular-nums text-[#4c82fb]">
        저 {fmtVal(min, kind)}
      </div>

      {/* 날짜 축 */}
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[#6a7280]">
        <span>{dateLabel(points[0].t)}</span>
        <span>{dateLabel(points[points.length - 1].t)}</span>
      </div>
    </div>
  );
}

export default function DetailChart({ quote }: { quote: Quote }) {
  const [period, setPeriod] = useState<ChartPeriod>("3m");
  const [points, setPoints] = useState<ChartPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch(`/api/chart?key=${quote.key}&period=${period}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data: ChartResponse) => {
        if (!alive) return;
        setPoints(Array.isArray(data.points) ? data.points : []);
      })
      .catch(() => alive && setPoints([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [quote.key, period]);

  return (
    <div>
      {/* 기간 토글 */}
      <div className="flex gap-1 rounded-xl bg-[#22242b] p-1">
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
          <ChartBody points={points} kind={quote.kind} />
        )}
      </div>
    </div>
  );
}
