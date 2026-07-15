import { NextResponse } from "next/server";
import { getSymbolByKey } from "@/lib/symbols";
import type {
  ChartPeriod,
  ChartPoint,
  ChartResponse,
  SymbolMeta,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
  Referer: "https://m.stock.naver.com/",
  Accept: "application/json",
};

const PERIODS: ChartPeriod[] = ["1w", "1m", "3m", "1y"];
const MAX_POINTS = 160;
// 환율 prices 엔드포인트는 pageSize 최대 60. 그 이상은 빈 배열을 준다.
const FX_PAGE_MAX = 60;

/**
 * 지수 chart 엔드포인트는 start/endDateTime 을 사실상 무시하고 ~110캔들을 준다.
 * 그래서 넉넉히 받아 tail 개수만큼 잘라 기간을 맞춘다.
 * 환율은 pageSize/페이지네이션으로 fxTarget 개수만큼 모은다.
 */
const CONFIG: Record<
  ChartPeriod,
  { candle: "dayCandle" | "weekCandle"; tail: number; fxTarget: number }
> = {
  "1w": { candle: "dayCandle", tail: 6, fxTarget: 7 },
  "1m": { candle: "dayCandle", tail: 22, fxTarget: 30 },
  "3m": { candle: "dayCandle", tail: 66, fxTarget: 66 },
  "1y": { candle: "weekCandle", tail: 52, fxTarget: 250 },
};

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { points: ChartPoint[]; ts: number }>();

function parseNum(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return NaN;
  return Number(v.replace(/,/g, ""));
}

/** Date → "YYYYMMDDHHmm" (12자리) */
function ymdHm(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}` +
    `${p(d.getHours())}${p(d.getMinutes())}`
  );
}

/** 포인트가 너무 많으면 균등 간격으로 솎아낸다(끝점은 보존). */
function downsample(points: ChartPoint[], target = MAX_POINTS): ChartPoint[] {
  if (points.length <= target) return points;
  const step = (points.length - 1) / (target - 1);
  return Array.from(
    { length: target },
    (_, i) => points[Math.round(i * step)],
  );
}

async function fetchJson(url: string): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      headers: HEADERS,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return JSON.parse(await res.text());
  } catch {
    return null;
  }
}

async function fetchIndexPoints(
  meta: SymbolMeta,
  period: ChartPeriod,
): Promise<ChartPoint[]> {
  const { candle, tail } = CONFIG[period];
  // 엔드포인트가 범위를 무시하므로 넉넉한 창을 주고 tail 로 자른다.
  const end = new Date();
  const start = new Date(
    end.getTime() - (candle === "weekCandle" ? 1500 : 400) * 86_400_000,
  );
  const path = meta.region === "overseas" ? "foreign" : "domestic";
  const url =
    `https://api.stock.naver.com/chart/${path}/index/${meta.naverCode}` +
    `?periodType=${candle}&startDateTime=${ymdHm(start)}&endDateTime=${ymdHm(end)}`;

  const json = (await fetchJson(url)) as { priceInfos?: unknown[] } | null;
  const infos = json?.priceInfos;
  if (!Array.isArray(infos)) return [];

  const points = infos
    .map((d) => {
      const row = d as { localDate?: unknown; closePrice?: unknown };
      return { t: String(row.localDate ?? ""), close: parseNum(row.closePrice) };
    })
    .filter((p) => p.t && Number.isFinite(p.close)); // 이미 오름차순

  return points.slice(-tail);
}

async function fetchFxPoints(
  meta: SymbolMeta,
  period: ChartPeriod,
): Promise<ChartPoint[]> {
  const { fxTarget } = CONFIG[period];
  const pages = Math.max(1, Math.ceil(fxTarget / FX_PAGE_MAX));
  const size = pages === 1 ? Math.max(10, fxTarget) : FX_PAGE_MAX;

  const base = `https://m.stock.naver.com/front-api/marketIndex/prices?category=exchange&reutersCode=${meta.naverCode}`;
  const results = await Promise.all(
    Array.from({ length: pages }, (_, i) =>
      fetchJson(`${base}&page=${i + 1}&pageSize=${size}`),
    ),
  );

  // 각 페이지는 최신순, 페이지 순서는 신→구. 합치면 신→구 연속.
  const rows: ChartPoint[] = [];
  for (const json of results) {
    const result = (json as { result?: unknown[] } | null)?.result;
    if (!Array.isArray(result)) continue;
    for (const d of result) {
      const row = d as { localTradedAt?: unknown; closePrice?: unknown };
      const close = parseNum(row.closePrice);
      const t = String(row.localTradedAt ?? "");
      if (t && Number.isFinite(close)) rows.push({ t, close });
    }
  }

  // 신→구에서 target 개수만 취해 오래→최신으로 뒤집는다.
  return rows.slice(0, fxTarget).reverse();
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get("key") ?? "";
  const periodParam = (searchParams.get("period") ?? "1m") as ChartPeriod;
  const period = PERIODS.includes(periodParam) ? periodParam : "1m";

  const meta = getSymbolByKey(key);
  if (!meta) {
    return NextResponse.json(
      { key, period, points: [], source: "empty" } satisfies ChartResponse,
      { status: 404 },
    );
  }

  const cacheKey = `${meta.key}:${period}`;
  const hit = cache.get(cacheKey);
  let points: ChartPoint[];
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    points = hit.points;
  } else {
    const fetched =
      meta.kind === "fx"
        ? await fetchFxPoints(meta, period)
        : await fetchIndexPoints(meta, period);
    points = downsample(fetched);
    if (points.length > 0) cache.set(cacheKey, { points, ts: Date.now() });
    else if (hit) points = hit.points; // 실패 시 직전 캐시라도.
  }

  const body: ChartResponse = {
    key: meta.key,
    period,
    points,
    source: points.length > 0 ? "live" : "empty",
  };
  return NextResponse.json(body, {
    headers: { "Cache-Control": "no-store" },
  });
}
