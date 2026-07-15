export type Kind = "index" | "fx";
/** 지수의 시장 구분 — 네이버가 국내/해외 엔드포인트가 다르다. */
export type Region = "domestic" | "overseas";

/**
 * 값의 성격 (정직성 표시용).
 * - live: 지수 장중 실시간
 * - close: 지수 종가(장 마감)
 * - notice: 환율 은행 고시회차
 */
export type DataKind = "live" | "close" | "notice";

/** 시장 종목 한 종류의 정적 메타. 종목을 추가하려면 lib/symbols.ts 한 줄만 늘리면 된다. */
export interface SymbolMeta {
  /** 친화 키 (예: "kospi", "nasdaq", "usd") — 차트 API 등 URL 파라미터용 */
  key: string;
  /** 네이버 코드 겸 고유 키 (예: "KOSPI", ".IXIC", "FX_USDKRW") */
  naverCode: string;
  /** 화면에 보일 한글 이름 */
  label: string;
  kind: Kind;
  /** 지수만 사용 — 국내/해외 엔드포인트 선택용 */
  region?: Region;
  /** 작게 붙는 단위/기호 (예: "$", "100¥", "pt") */
  unit: string;
  /** 표시용 배율 (기본 1). 네이버 엔화는 이미 100엔 기준이라 배율 불필요. */
  scale?: number;
}

/** 한 종목의 실시간(또는 샘플) 시세. API가 돌려주는 단위. */
export interface Quote extends SymbolMeta {
  /** 현재가(종가) */
  price: number;
  /** 전일 종가 */
  previousClose: number;
  /** 등락 = price - previousClose (부호 있음) */
  change: number;
  /** 등락률(%) (부호 있음) */
  changePercent: number;
  /** 스파크라인용 종가 포인트(오래→최신 순, 8~12개) */
  spark: number[];
  /** 데이터 출처: 네이버 실데이터(live) vs 폴백 샘플(sample) */
  source: "live" | "sample";
  /** 해당 값의 기준 시각 (네이버 localTradedAt, ISO 문자열) */
  tradedAt: string;
  /** 시장 상태 ('OPEN' | 'CLOSE' 등) */
  marketStatus: string;
  /** 값의 성격 (실시간/종가/고시) */
  dataKind: DataKind;
}

export interface MarketResponse {
  quotes: Quote[];
  /** 갱신 시각 ISO 문자열 */
  updatedAt: string;
  /** 전체 응답의 데이터 출처 요약 */
  source: "live" | "sample" | "mixed";
}

export type ChartPeriod = "1w" | "1m" | "3m" | "1y";

export interface ChartPoint {
  /** 날짜 라벨 (YYYYMMDD 또는 YYYY-MM-DD) */
  t: string;
  close: number;
}

export interface ChartResponse {
  key: string;
  period: ChartPeriod;
  points: ChartPoint[];
  source: "live" | "empty";
}
