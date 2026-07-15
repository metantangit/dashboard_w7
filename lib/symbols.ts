import type { SymbolMeta } from "./types";

/**
 * 시장 현황판에 뜨는 모든 종목의 단일 소스.
 * 여기에 한 줄만 추가하면 화면 카드에 자동으로 나타난다.
 * (route.ts가 kind/region 을 보고 알맞은 네이버 엔드포인트를 고른다)
 */
export const SYMBOLS: SymbolMeta[] = [
  // ── 지수 (국내) ─────────────────────────────────────
  { key: "kospi", naverCode: "KOSPI", label: "코스피", kind: "index", region: "domestic", unit: "pt" },
  { key: "kosdaq", naverCode: "KOSDAQ", label: "코스닥", kind: "index", region: "domestic", unit: "pt" },

  // ── 지수 (해외) ─────────────────────────────────────
  { key: "nasdaq", naverCode: ".IXIC", label: "나스닥", kind: "index", region: "overseas", unit: "pt" },
  { key: "sp500", naverCode: ".INX", label: "S&P 500", kind: "index", region: "overseas", unit: "pt" },
  { key: "dow", naverCode: ".DJI", label: "다우존스", kind: "index", region: "overseas", unit: "pt" },
  { key: "nikkei", naverCode: ".N225", label: "닛케이 225", kind: "index", region: "overseas", unit: "pt" },

  // ── 환율 (원화 기준) ─────────────────────────────────
  { key: "usd", naverCode: "FX_USDKRW", label: "미국 달러", kind: "fx", unit: "$" },
  { key: "jpy", naverCode: "FX_JPYKRW", label: "일본 엔", kind: "fx", unit: "100¥" }, // 네이버가 이미 100엔 기준
  { key: "eur", naverCode: "FX_EURKRW", label: "유럽 유로", kind: "fx", unit: "€" },
  { key: "cny", naverCode: "FX_CNYKRW", label: "중국 위안", kind: "fx", unit: "元" },
  { key: "gbp", naverCode: "FX_GBPKRW", label: "영국 파운드", kind: "fx", unit: "£" },
  { key: "aud", naverCode: "FX_AUDKRW", label: "호주 달러", kind: "fx", unit: "A$" },
  { key: "cad", naverCode: "FX_CADKRW", label: "캐나다 달러", kind: "fx", unit: "C$" },
  { key: "chf", naverCode: "FX_CHFKRW", label: "스위스 프랑", kind: "fx", unit: "Fr" },
  { key: "hkd", naverCode: "FX_HKDKRW", label: "홍콩 달러", kind: "fx", unit: "HK$" },
  { key: "sgd", naverCode: "FX_SGDKRW", label: "싱가포르 달러", kind: "fx", unit: "S$" },
];

export const INDEX_SYMBOLS = SYMBOLS.filter((s) => s.kind === "index");
export const FX_SYMBOLS = SYMBOLS.filter((s) => s.kind === "fx");

export function getSymbolMeta(naverCode: string): SymbolMeta | undefined {
  return SYMBOLS.find((s) => s.naverCode === naverCode);
}

/** 친화 키(kospi) 또는 네이버 코드(KOSPI) 어느 쪽으로도 찾는다. */
export function getSymbolByKey(key: string): SymbolMeta | undefined {
  const k = key.toLowerCase();
  return SYMBOLS.find(
    (s) => s.key === k || s.naverCode.toLowerCase() === k,
  );
}
