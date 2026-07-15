import type { Quote } from "./types";

const KST = "Asia/Seoul";

/** 한국 관례색: 상승=빨강, 하락=파랑, 보합=회색. (미국식 반대 아님) */
export const TREND = {
  up: "#f6465d",
  down: "#4c82fb",
  flat: "#6a7280",
} as const;

export type Trend = keyof typeof TREND;

export function trendOf(change: number): Trend {
  if (change > 0) return "up";
  if (change < 0) return "down";
  return "flat";
}

export function trendColor(change: number): string {
  return TREND[trendOf(change)];
}

/** 상승 ▲ / 하락 ▼ / 보합 · */
export function trendMark(change: number): string {
  if (change > 0) return "▲";
  if (change < 0) return "▼";
  return "·";
}

/** 표시 배율을 적용한 값 (엔화 등). */
export function scaled(q: Pick<Quote, "price" | "scale">): number {
  return q.price * (q.scale ?? 1);
}

/** 소수 자릿수: 지수·환율 모두 소수 2자리로 통일(토스 톤). */
function decimalsFor(_value: number, _kind: Quote["kind"]): number {
  return 2;
}

function fmt(value: number, decimals: number): string {
  return value.toLocaleString("ko-KR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** 현재가 (환율은 ₩ 접두). */
export function formatPrice(q: Quote): string {
  const v = scaled(q);
  const d = decimalsFor(v, q.kind);
  const num = fmt(v, d);
  return q.kind === "fx" ? `₩${num}` : num;
}

/** 등락 절대값 (부호 없음, 배율 적용). */
export function formatChange(q: Quote): string {
  const v = Math.abs(q.change * (q.scale ?? 1));
  const d = decimalsFor(v, q.kind);
  return fmt(v, d);
}

/** 등락률 문자열 (예: "0.42%"). 부호 없음. */
export function formatPercent(q: Quote): string {
  return `${Math.abs(q.changePercent).toFixed(2)}%`;
}

/** "HH:MM:SS" 형식 (한국 시간대 표시는 브라우저 로캘에 맡김). */
export function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

/** KST "HH:MM" */
export function kstHm(iso: string): string {
  return new Date(iso).toLocaleTimeString("ko-KR", {
    timeZone: KST,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** KST "M/D" */
export function kstMd(iso: string): string {
  return new Date(iso).toLocaleDateString("ko-KR", {
    timeZone: KST,
    month: "numeric",
    day: "numeric",
  });
}

/**
 * 카드에 다는 정직성 라벨.
 * 지수 live → "실시간 · HH:MM" / 지수 close → "종가 · M/D" / 환율 → "고시 · HH:MM"
 * 샘플이면 앞에 "샘플" 대신 값 성격만 보여준다(샘플 여부는 배지로 별도 표기).
 */
export function statusLabel(q: Quote): string {
  switch (q.dataKind) {
    case "live":
      return `실시간 · ${kstHm(q.tradedAt)}`;
    case "notice":
      return `고시 · ${kstHm(q.tradedAt)}`;
    case "close":
    default:
      return `종가 · ${kstMd(q.tradedAt)}`;
  }
}
