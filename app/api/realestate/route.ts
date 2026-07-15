// 국토부 아파트 실거래가 → 단지별 30평대(전용 84㎡) 최근 거래만 모아준다.
// 공공데이터포털(DATA_GO_KR_KEY). 느린 국토부라 월별 6시간 캐시 + 25초 타임아웃 + 최근 6개월만.
import { COMPLEXES, PYEONG_30 } from "@/lib/complexes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KEY = process.env.DATA_GO_KR_KEY || "";
const ENDPOINT =
  "https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev";
const TIMEOUT_MS = 25_000;

const pick = (xml: string, tag: string) => {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : "";
};

interface Deal {
  ym: string;
  day: number;
  apt: string;
  dong: string;
  amount: number; // 만원
  area: number; // 전용㎡
  floor: number;
}

// 같은 시군구·월은 안 바뀌니 캐시 (6시간)
const CACHE = new Map<string, { at: number; deals: Deal[] }>();
const TTL_MS = 6 * 60 * 60 * 1000;

async function fetchMonth(lawd: string, ym: string): Promise<Deal[]> {
  const ck = `${lawd}:${ym}`;
  const hit = CACHE.get(ck);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.deals;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const qs = new URLSearchParams({
      serviceKey: KEY,
      LAWD_CD: lawd,
      DEAL_YMD: ym,
      numOfRows: "1000",
      pageNo: "1",
    });
    const res = await fetch(`${ENDPOINT}?${qs.toString()}`, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "*/*" },
      cache: "no-store",
      signal: ctrl.signal,
    });
    const xml = await res.text();
    const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    const deals: Deal[] = items
      .map((it) => ({
        ym,
        day: Number(pick(it, "dealDay")),
        apt: pick(it, "aptNm"),
        dong: pick(it, "umdNm"),
        amount: Number(pick(it, "dealAmount").replace(/[^0-9]/g, "")),
        area: Number(pick(it, "excluUseAr")),
        floor: Number(pick(it, "floor")),
      }))
      .filter((x) => x.amount > 0);
    CACHE.set(ck, { at: Date.now(), deals });
    return deals;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function ymBack(n: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const sortKey = (x: Deal) => `${x.ym}${String(x.day).padStart(2, "0")}`;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get("key") || "";
  const cx = COMPLEXES.find((c) => c.key === key);
  if (!cx) return Response.json({ error: "알 수 없는 단지" }, { status: 400 });
  if (!KEY) return Response.json({ ok: false, noKey: true, label: cx.label });

  const found: Deal[] = [];
  for (let i = 0; i < 6 && found.length < 8; i++) {
    const deals = await fetchMonth(cx.lawd, ymBack(i));
    for (const x of deals) {
      const aptOk = cx.aptKeywords.some((k) => x.apt.includes(k));
      const dongOk = !cx.dong || x.dong.includes(cx.dong);
      const areaOk = x.area >= PYEONG_30.min && x.area < PYEONG_30.max;
      if (aptOk && dongOk && areaOk) found.push(x);
    }
  }
  found.sort((a, b) => sortKey(b).localeCompare(sortKey(a)));

  return Response.json({
    ok: true,
    label: cx.label,
    count: found.length,
    deals: found.slice(0, 6),
  });
}
