import { readFileSync } from "fs";
import { join } from "path";

// 서버 전용 프록시 — 키는 env/.secrets 에서 서버에서만 읽고, 브라우저로 절대 안 보냄.
// 모의투자(mockapi.kiwoom.com) 키 사용: 시세는 실데이터, 주문은 가상 → 외부 배포 안전.
// 읽기 전용 시세 TR만 화이트리스트. 주문·계좌 TR은 이 파일에 아예 없음.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 본인 키움 계좌/앱 식별자. .env.local 에 KIWOOM_APP_ID 로 넣거나,
// .secrets/<APP_ID>_appkey.txt / <APP_ID>_secretkey.txt 파일명으로 맞춘다.
const APP_ID = process.env.KIWOOM_APP_ID || "YOUR_KIWOOM_APP_ID";
// 호스트 전환: 모의투자면 KIWOOM_HOST=https://mockapi.kiwoom.com, 실전이면 비워두면 api.kiwoom.com.
// 시세 조회(읽기)만 사용.
const HOST = process.env.KIWOOM_HOST || "https://api.kiwoom.com";

// 허용된 읽기 TR. 여기 없는 건 호출 불가 → 주문/계좌는 원천 차단.
const READ_TR = {
  quote: { apiId: "ka10001", path: "/api/dostk/stkinfo" }, // 현재가
  chartDay: { apiId: "ka10081", path: "/api/dostk/chart" }, // 일봉
  chartMin: { apiId: "ka10080", path: "/api/dostk/chart" }, // 분봉
  list: { apiId: "ka10099", path: "/api/dostk/stkinfo" }, // 종목 마스터
} as const;

let cachedToken: { token: string; exp: number } | null = null;
let cachedList: { at: number; items: Array<{ code: string; name: string }> } | null = null;

function readKey(kind: "appkey" | "secretkey"): string {
  // 로컬: .secrets/ 파일. 배포(Vercel): 환경변수 fallback. 둘 다 서버에서만 읽음.
  const envName = kind === "appkey" ? "KIWOOM_APPKEY" : "KIWOOM_SECRETKEY";
  const fromEnv = process.env[envName];
  if (fromEnv) return fromEnv.trim();
  return readFileSync(join(process.cwd(), ".secrets", `${APP_ID}_${kind}.txt`), "utf8").trim();
}
function today(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}
const num = (v: unknown) => Math.abs(Number(String(v ?? "").replace(/[+\-,]/g, ""))) || 0;

// expires_dt("YYYYMMDDHHMMSS", KST) → epoch ms. 파싱 실패 시 null.
function parseExpiry(s: unknown): number | null {
  const m = String(s ?? "").match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, se] = m.map(Number) as unknown as number[];
  const t = Date.parse(`${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}T${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}:${String(se).padStart(2, "0")}+09:00`);
  return Number.isFinite(t) ? t : null;
}

async function getToken(force = false): Promise<string> {
  const now = Date.now();
  if (!force && cachedToken && cachedToken.exp > now) return cachedToken.token;
  const res = await fetch(`${HOST}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json;charset=UTF-8" },
    body: JSON.stringify({ grant_type: "client_credentials", appkey: readKey("appkey"), secretkey: readKey("secretkey") }),
    cache: "no-store",
  });
  const d = await res.json();
  if (d?.return_code !== 0 || !d?.token) throw new Error(d?.return_msg || "토큰 발급 실패");
  // 실제 만료(expires_dt)를 60초 여유 두고 반영. 없으면 보수적으로 1시간만 캐시.
  const parsed = parseExpiry(d.expires_dt);
  const exp = parsed ? parsed - 60_000 : now + 3600_000;
  cachedToken = { token: d.token, exp };
  return d.token;
}

// 토큰이 무효(8005)라는 응답이면 캐시를 버리고 딱 한 번 재발급해 재시도한다.
const isTokenInvalid = (d: unknown): boolean => {
  const o = d as { return_code?: number; return_msg?: string } | null;
  return !!o && o.return_code !== 0 && /8005|Token|유효하지/i.test(String(o.return_msg ?? ""));
};

async function callTr(apiId: string, path: string, body: Record<string, string>, retry = false): Promise<{ d: any; ms: number }> {
  const token = await getToken(retry);
  const started = Date.now();
  const res = await fetch(`${HOST}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json;charset=UTF-8", Authorization: `Bearer ${token}`, "api-id": apiId },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const d = await res.json();
  if (!retry && isTokenInvalid(d)) {
    cachedToken = null;
    return callTr(apiId, path, body, true);
  }
  return { d, ms: Date.now() - started };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "quote";
  const code = (searchParams.get("code") || "").replace(/[^0-9]/g, "").slice(0, 6);

  try {
    // 종목 마스터 — 코스피+코스닥, 12h 캐시
    if (action === "list") {
      const now = Date.now();
      if (cachedList && now - cachedList.at < 12 * 3600 * 1000) {
        return Response.json({ ok: true, count: cachedList.items.length, items: cachedList.items, cached: true });
      }
      const out: Array<{ code: string; name: string }> = [];
      for (const mrkt of ["0", "10"]) {
        const { d } = await callTr(READ_TR.list.apiId, READ_TR.list.path, { mrkt_tp: mrkt });
        const arr: Array<Record<string, string>> = d?.list || [];
        for (const r of arr) if (r.code && r.name) out.push({ code: String(r.code).trim(), name: String(r.name).trim() });
      }
      cachedList = { at: now, items: out };
      return Response.json({ ok: true, count: out.length, items: out });
    }

    // 시세·차트 — 6자리 코드 필요
    if (!/^\d{6}$/.test(code)) return Response.json({ error: "종목코드 6자리 필요" }, { status: 400 });

    if (action === "quote") {
      const { d, ms } = await callTr(READ_TR.quote.apiId, READ_TR.quote.path, { stk_cd: code });
      return Response.json({
        ok: d.return_code === 0, ms, apiId: READ_TR.quote.apiId,
        name: d.stk_nm, price: num(d.cur_prc), changeRate: Number(String(d.flu_rt ?? "0").replace(/\+/g, "")),
        volume: num(d.trde_qty), msg: d.return_msg,
      });
    }

    if (action === "chart") {
      const tf = searchParams.get("tf") === "min" ? "min" : "day";
      if (tf === "min") {
        const tic = (searchParams.get("tic") || "1").replace(/[^0-9]/g, "") || "1";
        const { d, ms } = await callTr(READ_TR.chartMin.apiId, READ_TR.chartMin.path, { stk_cd: code, tic_scope: tic, upd_stkpc_tp: "1" });
        const raw: Array<Record<string, string>> = d.stk_min_pole_chart_qry || [];
        const candles = raw.slice(0, 300).reverse().map((r) => ({ t: r.cntr_tm, o: num(r.open_pric), h: num(r.high_pric), l: num(r.low_pric), c: num(r.cur_prc), v: num(r.trde_qty) }));
        return Response.json({ ok: d.return_code === 0, ms, tf, apiId: READ_TR.chartMin.apiId, candles, msg: d.return_msg });
      }
      const { d, ms } = await callTr(READ_TR.chartDay.apiId, READ_TR.chartDay.path, { stk_cd: code, base_dt: today(), upd_stkpc_tp: "1" });
      const raw: Array<Record<string, string>> = d.stk_dt_pole_chart_qry || [];
      const candles = raw.slice(0, 250).reverse().map((r) => ({ t: r.dt, o: num(r.open_pric), h: num(r.high_pric), l: num(r.low_pric), c: num(r.cur_prc), v: num(r.trde_qty) }));
      return Response.json({ ok: d.return_code === 0, ms, tf: "day", apiId: READ_TR.chartDay.apiId, candles, msg: d.return_msg });
    }

    return Response.json({ error: "허용되지 않은 요청" }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}

// 주문·계좌 기능은 이 파일에 존재하지 않는다(설계상 제거). 시세·차트 조회(GET) 전용.
// 주문 TR(kt1000x)·주문 경로(/api/dostk/ordr)는 어디에도 없으므로 실전 키로도 주문이 나갈 수 없다.
