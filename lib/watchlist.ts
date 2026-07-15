/**
 * 관심 종목 — 여기 한 줄만 바꾸면 투자 탭 카드가 바뀝니다.
 * code = 6자리 종목코드(키움), label = 화면에 보일 이름.
 */
export interface WatchItem {
  code: string;
  label: string;
}

export const WATCHLIST: WatchItem[] = [
  { code: "005930", label: "삼성전자" },
  { code: "000660", label: "SK하이닉스" },
  { code: "035420", label: "NAVER" },
  { code: "035720", label: "카카오" },
  { code: "005380", label: "현대차" },
  { code: "373220", label: "LG에너지솔루션" },
];
