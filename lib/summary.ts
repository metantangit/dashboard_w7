// 홈 시장 데이터(/api/market)로 카톡에 보낼 "오늘 시장 요약" 텍스트를 만든다.
interface Quote {
  key: string;
  label: string;
  kind: string;
  unit: string;
  price: number;
  changePercent: number;
}

const fmt = (n: number) =>
  n.toLocaleString("ko-KR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// 한국식: 상승 ▲ / 하락 ▼
const mark = (p: number) => (p > 0 ? "▲" : p < 0 ? "▼" : "-");

// 환율(fx)은 원화 표기, 지수는 그대로.
const label = (q: Quote) => (q.key === "usd" ? "원/달러" : q.label);
const value = (q: Quote) =>
  q.kind === "fx" ? `${fmt(q.price)}원` : fmt(q.price);

const line = (q: Quote) =>
  `${label(q)} ${value(q)} ${mark(q.changePercent)}${Math.abs(
    q.changePercent,
  ).toFixed(2)}%`;

// 요약에 넣을 순서 — 지수 먼저, 환율 뒤.
const ORDER = ["kospi", "kosdaq", "nasdaq", "sp500", "usd"];

export function buildSummary(quotes: Quote[], dateLabel: string): string {
  const byKey = new Map(quotes.map((q) => [q.key, q]));
  const picked: Quote[] = [];
  for (const k of ORDER) {
    const q = byKey.get(k);
    if (q) picked.push(q);
  }
  // ORDER에 없는 지수도 뒤에 붙인다. (환율은 usd만)
  for (const q of quotes) {
    if (!ORDER.includes(q.key) && q.kind === "index") {
      picked.push(q);
    }
  }
  const head = `📊 오늘 시장 요약 (${dateLabel})`;
  const body = picked.map(line).join("\n");
  return `${head}\n${body}`;
}
