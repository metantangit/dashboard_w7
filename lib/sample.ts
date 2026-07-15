import type { Quote } from "./types";
import { getSymbolMeta } from "./symbols";

/**
 * previousClose → price 로 흐르는 그럴듯한 스파크라인 포인트를 만든다.
 * 난수를 쓰지 않고 고정 패턴(wiggle)을 써서 서버/클라이언트 값이 항상 일치한다(하이드레이션 안전).
 */
function makeSpark(prev: number, price: number, n = 10): number[] {
  // -1 ~ 1 사이 고정 흔들림 패턴. 실제 장중 그래프처럼 오르내린다.
  const wiggle = [0, 0.35, -0.2, 0.55, 0.15, 0.7, 0.4, 0.85, 0.6, 1];
  const span = price - prev;
  const amp = Math.max(Math.abs(span) * 0.35, prev * 0.0006);
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const base = prev + span * t;
    const noise = wiggle[i % wiggle.length] * amp - amp * 0.5;
    return Number((base + noise).toFixed(4));
  });
}

// 폴백 값의 기준 시각(2026-07-15 종가/고시 무렵, KST).
const SAMPLE_TRADED_AT = "2026-07-15T18:00:00+09:00";

/** 네이버 코드 + 현재가/전일종가만 주면 Quote 전체를 만들어 준다. */
function q(naverCode: string, price: number, previousClose: number): Quote {
  const meta = getSymbolMeta(naverCode);
  if (!meta) throw new Error(`sample: unknown code ${naverCode}`);
  const change = price - previousClose;
  return {
    ...meta,
    price,
    previousClose,
    change,
    changePercent: (change / previousClose) * 100,
    spark: makeSpark(previousClose, price),
    source: "sample",
    tradedAt: SAMPLE_TRADED_AT,
    marketStatus: "CLOSE",
    dataKind: meta.kind === "fx" ? "notice" : "close",
  };
}

/**
 * 네이버가 막혔을 때 쓰는 폴백 시세 (2026-07-15 종가 기준).
 * 값은 현실적인 참고치일 뿐 실시간이 아니다 — 화면이 절대 비지 않게 하는 안전망.
 */
export const SAMPLE_QUOTES: Quote[] = [
  // 지수 (전일종가는 종가·등락률로 역산)
  q("KOSPI", 7284.41, 6856.62), // ▲6.24%
  q("KOSDAQ", 829.43, 783.96), // ▲5.80%
  q(".IXIC", 26186.27, 26108.03), // ▲0.30%
  q(".INX", 7560.48, 7543.89), // ▲0.22%
  q(".DJI", 52678.04, 52510.15), // ▲0.32%
  q(".N225", 68751.51, 67742.53), // ▲1.49%

  // 환율 (원)
  q("FX_USDKRW", 1491.3, 1490.4),
  q("FX_JPYKRW", 919.7, 919.09), // 100엔 기준
  q("FX_EURKRW", 1706.05, 1702.98),
  q("FX_CNYKRW", 220.24, 220.09),
  q("FX_GBPKRW", 2010.35, 2005.0),
  q("FX_AUDKRW", 1043.84, 1046.0),
  q("FX_CADKRW", 1061.46, 1060.0),
  q("FX_CHFKRW", 1848.3, 1845.0),
  q("FX_HKDKRW", 190.24, 190.3),
  q("FX_SGDKRW", 1156.0, 1154.5),
];

export function getSampleQuote(naverCode: string): Quote {
  const found = SAMPLE_QUOTES.find((s) => s.naverCode === naverCode);
  if (found) return found;
  // 목록에 없어도 최소한의 안전 폴백을 준다.
  const meta = getSymbolMeta(naverCode);
  const base = 100;
  const resolved =
    meta ?? {
      key: naverCode.toLowerCase(),
      naverCode,
      label: naverCode,
      kind: "index" as const,
      unit: "",
    };
  return {
    ...resolved,
    price: base,
    previousClose: base,
    change: 0,
    changePercent: 0,
    spark: makeSpark(base, base),
    source: "sample",
    tradedAt: SAMPLE_TRADED_AT,
    marketStatus: "CLOSE",
    dataKind: resolved.kind === "fx" ? "notice" : "close",
  };
}
