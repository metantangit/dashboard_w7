// 카카오톡 연결 — agent-messenger(agent-kakaotalk CLI)를 그대로 감싼다.
// 내 로컬: 이미 로그인된 계정으로 방 목록/전송이 된다.
// 레포만 받은 사람: CLI가 없으면 notInstalled → 안내 화면이 뜬다.
//   설치:  npm i -g agent-messenger   로그인:  agent-kakaotalk auth login
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// npm에서 띄운 dev 서버 PATH에 homebrew bin이 없을 수 있어 후보를 직접 잡는다.
const CANDIDATES = [
  process.env.KAKAO_CLI, // 사용자가 지정하면 우선
  "/opt/homebrew/bin/agent-kakaotalk",
  "/usr/local/bin/agent-kakaotalk",
  "agent-kakaotalk", // PATH에 있으면
].filter(Boolean) as string[];

interface RunResult {
  ok: boolean;
  notInstalled?: boolean;
  stdout: string;
  stderr: string;
}

function run(args: string[], timeoutMs = 45_000): Promise<RunResult> {
  return new Promise((resolve) => {
    let idx = 0;
    const tryNext = () => {
      if (idx >= CANDIDATES.length) {
        resolve({ ok: false, notInstalled: true, stdout: "", stderr: "" });
        return;
      }
      const bin = CANDIDATES[idx++];
      execFile(
        bin,
        args,
        { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 },
        (err, stdout, stderr) => {
          // ENOENT면 다음 후보로
          if (err && (err as NodeJS.ErrnoException).code === "ENOENT") {
            tryNext();
            return;
          }
          resolve({
            ok: !err,
            stdout: stdout?.toString() ?? "",
            stderr: stderr?.toString() ?? "",
          });
        },
      );
    };
    tryNext();
  });
}

// CLI는 성공은 stdout, 오류는 stderr(JSON)로 준다. 둘 다에서 뽑는다.
function errorFrom(r: RunResult): string | null {
  for (const stream of [r.stdout, r.stderr]) {
    const d = parseJson(stream);
    if (d && typeof d === "object" && "error" in d) {
      return String((d as { error: unknown }).error);
    }
  }
  if (!r.ok) return r.stderr.trim() || "실행 실패";
  return null;
}

// CLI는 마지막 JSON 줄에 결과를 준다. 안전하게 JSON만 뽑는다.
function parseJson(stdout: string): unknown {
  const trimmed = stdout.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // 여러 줄이면 마지막 { 로 시작하는 줄
    const lines = trimmed.split("\n").reverse();
    for (const l of lines) {
      const s = l.trim();
      if (s.startsWith("{") || s.startsWith("[")) {
        try {
          return JSON.parse(s);
        } catch {
          /* 다음 줄 */
        }
      }
    }
    return null;
  }
}

interface ChatRoom {
  id: string;
  name: string;
}

// 방목록은 매 CLI 호출마다 새 LOCO 로그인이라 flaky(폰승인 직후 첫 호출만 확실).
// 한 번 잘 받으면 파일에 저장 → dev 재시작·빈응답에도 UI가 안 비게 서빙한다.
const CACHE_FILE = join(process.cwd(), ".cache", "kakao-rooms.json");

function readCacheFile(): ChatRoom[] {
  try {
    const arr = JSON.parse(readFileSync(CACHE_FILE, "utf8"));
    return Array.isArray(arr)
      ? arr.filter((c) => c && c.id && c.name).map((c) => ({ id: String(c.id), name: String(c.name) }))
      : [];
  } catch {
    return [];
  }
}

function writeCacheFile(rooms: ChatRoom[]): void {
  try {
    mkdirSync(dirname(CACHE_FILE), { recursive: true });
    writeFileSync(CACHE_FILE, JSON.stringify(rooms, null, 2));
  } catch {
    /* 캐시 저장 실패는 치명적 아님 */
  }
}

// 마지막으로 성공한 방 목록(메모리). 프로세스 시작 시 파일에서 복원.
let chatCache: ChatRoom[] = readCacheFile();

// chat list JSON은 버전마다 필드명이 달라 방어적으로 뽑는다.
function normalizeChats(data: unknown): ChatRoom[] {
  const arr = Array.isArray(data)
    ? data
    : Array.isArray((data as { chats?: unknown[] })?.chats)
      ? (data as { chats: unknown[] }).chats
      : [];
  return arr
    .map((c) => {
      const o = c as Record<string, unknown>;
      const id = String(o.chat_id ?? o.id ?? o.chatId ?? "");
      const name = String(
        o.display_name ??
          o.title ??
          o.name ??
          o.chat_name ??
          o.nickname ??
          "(제목 없음)",
      );
      return { id, name };
    })
    .filter((c) => c.id);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "status";

  if (action === "status") {
    const r = await run(["auth", "status"]);
    if (r.notInstalled) {
      return Response.json({ installed: false, connected: false });
    }
    const data = parseJson(r.stdout) as
      | { account_id?: string; error?: string }
      | null;
    const accountId = data?.account_id;
    return Response.json({
      installed: true,
      connected: Boolean(accountId),
      accountId: accountId ?? null,
      error: data?.error ?? (accountId ? null : "로그인 정보 없음"),
    });
  }

  if (action === "chats") {
    const q = searchParams.get("q")?.trim();
    // --all: 로그인 스냅샷이 비어도 LCHATLIST로 정식 목록을 받아온다.
    const args = ["chat", "list", "--all"];
    if (q) args.push("--search", q);
    const r = await run(args);
    if (r.notInstalled) {
      return Response.json({ ok: false, notInstalled: true });
    }
    // 메모리 캐시가 비었으면 파일에서 한번 더 시도(dev 재시작 대비).
    const fallback = chatCache.length ? chatCache : readCacheFile();
    const err = errorFrom(r);
    if (err) {
      // 세션이 끊겨도 직전에 받아둔 목록이 있으면 그걸 준다.
      if (!q && fallback.length)
        return Response.json({ ok: true, chats: fallback, cached: true, warn: err });
      return Response.json({ ok: false, error: err });
    }
    // getChats는 최근순(o) 정렬 → 앞에서 5개만. 검색은 매칭 상위 5개.
    const chats = normalizeChats(parseJson(r.stdout)).slice(0, 5);
    // 비어 있으면(레이트리밋/스냅샷 지연) 저장해둔 목록으로 대체.
    if (chats.length === 0) {
      if (!q && fallback.length)
        return Response.json({ ok: true, chats: fallback, cached: true });
      return Response.json({ ok: true, chats: [] });
    }
    // 잘 받았으면 메모리+파일에 써둔다(검색결과는 캐시 안 함).
    if (!q) {
      chatCache = chats;
      writeCacheFile(chats);
    }
    return Response.json({ ok: true, chats });
  }

  return Response.json({ error: "알 수 없는 action" }, { status: 400 });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    chatId?: string;
    text?: string;
  };
  const chatId = body.chatId?.trim();
  const text = body.text?.trim();
  if (!chatId || !text) {
    return Response.json(
      { ok: false, error: "chatId와 text가 필요합니다." },
      { status: 400 },
    );
  }
  // execFile은 인자 배열 → 셸 인젝션 없음. text는 그대로 한 인자로 전달.
  const r = await run(["message", "send", chatId, text]);
  if (r.notInstalled) {
    return Response.json({ ok: false, notInstalled: true });
  }
  const err = errorFrom(r);
  if (err) return Response.json({ ok: false, error: err });
  return Response.json({ ok: true });
}
