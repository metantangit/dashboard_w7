import { NextResponse } from "next/server";
import { SYMBOLS } from "@/lib/symbols";
import { getSampleQuote } from "@/lib/sample";
import { signedMagnitude, type DirectionSign } from "@/lib/market-direction";
import type { MarketResponse, Quote, SymbolMeta } from "@/lib/types";

export const dynamic = "force-dynamic";

// 네이버는 아래 두 헤더가 없으면 에러 HTML을 반환한다. 반드시 함께 보낸다.
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
  Referer: "https://m.stock.naver.com/",
  Accept: "application/json",
};

// 열린 시장을 fresh하게 유지하려 30초로 단축.
const CACHE_TTL_MS = 30_000;
// 종목별 in-memory 캐시. TTL 안에는 재호출하지 않아 네이버 부하를 줄인다.
const cache = new Map<string, { quote: Quote; ts: number }>();

/** "7,284.41" 같은 콤마 문자열 → 숫자. 실패 시 NaN. */
function parseNum(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return NaN;
  return Number(v.replace(/,/g, ""));
}

/** 지수 방향 코드 → 부호. "1","2"=상승(+1) / "4","5"=하락(-1) / "3"=보합(0) */
function signFromCode(code: unknown): DirectionSign {
  if (code === "1" || code === "2") return 1;
  if (code === "4" || code === "5") return -1;
  return 0;
}

async function fetchJson(url: string): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      headers: HEADERS,
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const text = await res.text();
    // 헤더 누락 등으로 에러 HTML이 오면 JSON.parse 가 던진다 → null.
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** history 실패 시 쓰는 장식용 직선 스파크(오래→최신). */
function lightSpark(prev: number, price: number, n = 8): number[] {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return Number((prev + (price - prev) * t).toFixed(4));
  });
}

function indexBasicUrl(meta: SymbolMeta): string {
  return meta.region === "overseas"
    ? `https://api.stock.naver.com/index/${meta.naverCode}/basic`
    : `https://m.stock.naver.com/api/index/${meta.naverCode}/basic`;
}

function indexHistoryUrl(meta: SymbolMeta): string {
  return meta.region === "overseas"
    ? `https://api.stock.naver.com/index/${meta.naverCode}/price?pageSize=12&page=1`
    : `https://m.stock.naver.com/api/index/${meta.naverCode}/price?pageSize=12&page=1`;
}

/** 지수: basic(현재가/방향) + price(스파크라인 시계열). */
async function fetchIndexQuote(meta: SymbolMeta): Promise<Quote | null> {
  const [basic, history] = await Promise.all([
    fetchJson(indexBasicUrl(meta)) as Promise<Record<string, unknown> | null>,
    fetchJson(indexHistoryUrl(meta)) as Promise<unknown[] | null>,
  ]);
  if (!basic) return null;

  const price = parseNum(basic.closePrice);
  const mag = parseNum(basic.compareToPreviousClosePrice);
  const ratio = parseNum(basic.fluctuationsRatio);
  const code = (basic.compareToPreviousPrice as { code?: string } | undefined)
    ?.code;
  if (!Number.isFinite(price)) return null;

  const sign = signFromCode(code);
  const change = signedMagnitude(mag, sign);
  const changePercent = signedMagnitude(ratio, sign);
  const previousClose = price - change;

  const marketStatus =
    typeof basic.marketStatus === "string" ? basic.marketStatus : "CLOSE";
  const tradedAt =
    typeof basic.localTradedAt === "string"
      ? basic.localTradedAt
      : new Date().toISOString();

  // history 는 최신이 [0] → 오래→최신 순으로 뒤집어 사용.
  let spark: number[] = [];
  if (Array.isArray(history)) {
    spark = history
      .map((d) => parseNum((d as { closePrice?: unknown }).closePrice))
      .filter((n) => Number.isFinite(n))
      .reverse();
  }
  if (spark.length < 2) spark = lightSpark(previousClose, price);

  return {
    ...meta,
    price,
    previousClose,
    change,
    changePercent,
    spark,
    source: "live",
    tradedAt,
    marketStatus,
    dataKind: marketStatus === "OPEN" ? "live" : "close",
  };
}

/**
 * 환율: 현재값은 은행 고시회차(exchange 엔드포인트, 더 fresh),
 * 스파크라인은 최근 10일 종가(prices 엔드포인트) 역순.
 */
async function fetchFxQuote(meta: SymbolMeta): Promise<Quote | null> {
  const exchangeUrl = `https://api.stock.naver.com/marketindex/exchange/${meta.naverCode}`;
  const pricesUrl = `https://m.stock.naver.com/front-api/marketIndex/prices?category=exchange&reutersCode=${meta.naverCode}&page=1&pageSize=10`;

  const [exchange, prices] = await Promise.all([
    fetchJson(exchangeUrl) as Promise<{
      exchangeInfo?: Record<string, unknown>;
    } | null>,
    fetchJson(pricesUrl) as Promise<{ result?: unknown[] } | null>,
  ]);

  const info = exchange?.exchangeInfo;
  if (!info) return null;

  // calcPrice(숫자 문자열) 우선, 없으면 closePrice(콤마 문자열).
  const price = Number.isFinite(parseNum(info.calcPrice))
    ? parseNum(info.calcPrice)
    : parseNum(info.closePrice);
  const change = parseNum(info.fluctuations); // 부호 있음
  if (!Number.isFinite(price) || !Number.isFinite(change)) return null;

  const previousClose = price - change;
  const ratio = parseNum(info.fluctuationsRatio); // 부호 있음
  const changePercent = Number.isFinite(ratio)
    ? ratio
    : previousClose !== 0
      ? (change / previousClose) * 100
      : 0;

  const tradedAt =
    typeof info.localTradedAt === "string"
      ? info.localTradedAt
      : new Date().toISOString();
  const marketStatus =
    typeof info.marketStatus === "string" ? info.marketStatus : "";

  // 최근 10일 종가를 오래→최신 순으로.
  let spark: number[] = [];
  if (Array.isArray(prices?.result)) {
    spark = prices.result
      .map((d) => parseNum((d as { closePrice?: unknown }).closePrice))
      .filter((n) => Number.isFinite(n))
      .reverse();
  }
  if (spark.length < 2) spark = lightSpark(previousClose, price);

  return {
    ...meta,
    price,
    previousClose,
    change,
    changePercent,
    spark,
    source: "live",
    tradedAt,
    marketStatus,
    dataKind: "notice",
  };
}

/** 캐시 우선 → 실패 시 sample. 절대 예외를 던지지 않는다. */
async function resolveQuote(meta: SymbolMeta): Promise<Quote> {
  const hit = cache.get(meta.naverCode);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return hit.quote;

  const live =
    meta.kind === "fx"
      ? await fetchFxQuote(meta)
      : await fetchIndexQuote(meta);

  if (live) {
    cache.set(meta.naverCode, { quote: live, ts: Date.now() });
    return live;
  }
  // 오래됐어도 캐시에 라이브 값이 있으면 sample 보다 낫다.
  if (hit) return hit.quote;
  return getSampleQuote(meta.naverCode);
}

export async function GET() {
  const quotes = await Promise.all(SYMBOLS.map(resolveQuote));

  const liveCount = quotes.filter((q) => q.source === "live").length;
  const source: MarketResponse["source"] =
    liveCount === 0 ? "sample" : liveCount === quotes.length ? "live" : "mixed";

  const body: MarketResponse = {
    quotes,
    updatedAt: new Date().toISOString(),
    source,
  };
  return NextResponse.json(body, {
    headers: { "Cache-Control": "no-store" },
  });
}
