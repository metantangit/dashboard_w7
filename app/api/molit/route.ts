// 국토부 아파트 실거래가 프록시 — 공공데이터포털(MOLIT). DATA_GO_KR_KEY 사용.
// data.go.kr 게이트웨이가 User-Agent 없는 요청을 막아서 UA 필수. XML → JSON.
//
// 유지보수 이력:
//  · 증상 — 국토부가 느릴 때 응답이 30초까지 매달려 화면이 멈춤.
//  · 원인 — fetch 에 시간제한이 없었고, 과거(안 바뀌는) 데이터를 매번 새로 받아옴.
//  · 고침 — ① AbortController 로 25초 넘으면 끊어 영영 매달리지 않게 ② 받은 건 캐시해 다음엔 즉시.
//    (국토부가 원래 16~30초 걸려서 끊는 시간은 넉넉히. 핵심은 '한 번만 느리고 다음은 캐시'.)
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KEY = process.env.DATA_GO_KR_KEY || "";
const ENDPOINT = "https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev";
const TIMEOUT_MS = 25_000;

const pick = (xml: string, tag: string) => {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : "";
};

// 같은 지역·월은 결과가 안 바뀌니 메모리에 저장해 재사용 (6시간).
type Cached = { at: number; body: unknown };
const CACHE = new Map<string, Cached>();
const TTL_MS = 6 * 60 * 60 * 1000;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lawd = (searchParams.get("lawd") || "").replace(/[^0-9]/g, "").slice(0, 5);
  const ym = (searchParams.get("ym") || "").replace(/[^0-9]/g, "").slice(0, 6);
  if (lawd.length !== 5 || ym.length !== 6) return Response.json({ error: "지역코드 5자리·년월 6자리 필요" }, { status: 400 });
  if (!KEY) return Response.json({ ok: false, noKey: true });

  // ① 캐시 먼저 — 있으면 즉시 (느린 바깥을 안 거침)
  const cacheKey = `${lawd}:${ym}`;
  const hit = CACHE.get(cacheKey);
  if (hit && Date.now() - hit.at < TTL_MS) {
    return Response.json({ ...(hit.body as object), cached: true });
  }

  // ② 시간제한 — 12초 넘으면 끊는다 (무한정 매달리지 않게)
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const qs = new URLSearchParams({ serviceKey: KEY, LAWD_CD: lawd, DEAL_YMD: ym, numOfRows: "200", pageNo: "1" });
    const started = Date.now();
    const res = await fetch(`${ENDPOINT}?${qs.toString()}`, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "*/*" },
      cache: "no-store",
      signal: ctrl.signal,
    });
    const xml = await res.text();
    const ms = Date.now() - started;
    const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    const deals = items
      .map((it) => ({
        apt: pick(it, "aptNm"),
        dong: pick(it, "umdNm"),
        amount: Number(pick(it, "dealAmount").replace(/[^0-9]/g, "")), // 만원
        area: Number(pick(it, "excluUseAr")),
        floor: Number(pick(it, "floor")),
        buildYear: Number(pick(it, "buildYear")),
        day: Number(pick(it, "dealDay")),
      }))
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    const body = { ok: true, ms, count: deals.length, deals };
    CACHE.set(cacheKey, { at: Date.now(), body }); // 받은 건 저장
    return Response.json(body);
  } catch (e) {
    // 시간초과(abort)는 흔한 정상 상황 — 깔끔한 메시지로 빠르게 돌려준다.
    const aborted = e instanceof Error && e.name === "AbortError";
    if (aborted) return Response.json({ ok: false, slow: true, error: "국토부 응답이 너무 느려(25초+) 멈췄습니다. 잠시 후 다시." }, { status: 504 });
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
