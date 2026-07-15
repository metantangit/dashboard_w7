"use client";

// 메신저 탭 — 카카오톡(agent-messenger)만 연결한다.
// 내 로컬: 로그인된 계정으로 방을 고르고 "오늘 시장 요약"을 카톡으로 보낸다.
// 레포만 받은 사람: CLI 미설치 → 설치·로그인 안내가 뜬다.
import { useCallback, useEffect, useMemo, useState } from "react";
import { buildSummary } from "@/lib/summary";

type Conn =
  | { state: "loading" }
  | { state: "notInstalled" }
  | { state: "needLogin"; error?: string }
  | { state: "connected"; accountId: string };

interface Room {
  id: string;
  name: string;
}

const todayLabel = () => {
  const d = new Date();
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

function Dot({ tone }: { tone: "gray" | "green" | "amber" }) {
  const color =
    tone === "green" ? "#22c55e" : tone === "amber" ? "#f59e0b" : "#4b5058";
  return (
    <span
      className="inline-block h-2.5 w-2.5 rounded-full"
      style={{
        backgroundColor: color,
        boxShadow: tone === "green" ? "0 0 0 4px rgba(34,197,94,.15)" : "none",
      }}
    />
  );
}

function Code({ children }: { children: string }) {
  return (
    <code className="rounded bg-[#22242b] px-1.5 py-0.5 text-[12px] text-[#c9d1d9]">
      {children}
    </code>
  );
}

export default function MessengerView() {
  const [conn, setConn] = useState<Conn>({ state: "loading" });

  // 방 선택
  const [query, setQuery] = useState("");
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);

  // 메시지
  const [text, setText] = useState("");
  const [send, setSend] = useState<
    | { state: "idle" }
    | { state: "sending" }
    | { state: "done" }
    | { state: "error"; msg: string }
  >({ state: "idle" });

  const pickedRoom = useMemo(
    () => rooms?.find((r) => r.id === pickedId) ?? null,
    [rooms, pickedId],
  );

  // 연결 상태 확인
  const checkStatus = useCallback(async () => {
    setConn({ state: "loading" });
    try {
      const d = await (await fetch("/api/kakao?action=status")).json();
      if (!d.installed) setConn({ state: "notInstalled" });
      else if (d.connected)
        setConn({ state: "connected", accountId: d.accountId });
      else setConn({ state: "needLogin", error: d.error });
    } catch {
      setConn({ state: "needLogin", error: "상태 확인 실패" });
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  // 시장 요약 만들기
  const refreshSummary = useCallback(async () => {
    try {
      const d = await (await fetch("/api/market")).json();
      setText(buildSummary(d.quotes ?? [], todayLabel()));
    } catch {
      setText("");
    }
  }, []);

  // 연결되면 요약 자동 로드
  useEffect(() => {
    if (conn.state === "connected" && !text) refreshSummary();
  }, [conn.state, text, refreshSummary]);

  const loadRooms = useCallback(async () => {
    setRoomsLoading(true);
    setRoomsError(null);
    try {
      const q = query.trim() ? `&q=${encodeURIComponent(query.trim())}` : "";
      const d = await (await fetch(`/api/kakao?action=chats${q}`)).json();
      if (!d.ok) {
        setRoomsError(d.error || "방 목록을 불러오지 못했습니다.");
        setRooms([]);
      } else {
        setRooms(d.chats ?? []);
      }
    } catch {
      setRoomsError("방 목록을 불러오지 못했습니다.");
      setRooms([]);
    } finally {
      setRoomsLoading(false);
    }
  }, [query]);

  const doSend = useCallback(async () => {
    if (!pickedId || !text.trim()) return;
    setSend({ state: "sending" });
    try {
      const res = await fetch("/api/kakao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId: pickedId, text: text.trim() }),
      });
      const d = await res.json();
      if (d.ok) setSend({ state: "done" });
      else setSend({ state: "error", msg: d.error || "전송 실패" });
    } catch {
      setSend({ state: "error", msg: "전송 실패" });
    }
  }, [pickedId, text]);

  const connected = conn.state === "connected";

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-6 px-4 py-8 sm:px-8 sm:py-10">
      <div>
        <h1 className="text-[26px] font-extrabold tracking-tight text-[#eaecef] sm:text-[30px]">
          메신저
        </h1>
        <p className="mt-2 text-[14px] text-[#9aa1ac]">
          카카오톡으로 오늘 시장 요약을 보냅니다. — agent-messenger 연결.
        </p>
      </div>

      {/* 연결 상태 카드 */}
      <div className="rounded-2xl border border-[#24262e] bg-[#191b21] p-6">
        <div className="flex items-center gap-2.5">
          <Dot
            tone={
              connected ? "green" : conn.state === "needLogin" ? "amber" : "gray"
            }
          />
          <span className="text-[15px] font-bold text-[#eaecef]">카카오톡</span>
          <span className="ml-auto text-[12px] text-[#6a7280]">
            {conn.state === "loading"
              ? "확인 중…"
              : connected
                ? `연결됨 · ${conn.accountId}`
                : "연결 안 됨"}
          </span>
        </div>

        {conn.state === "notInstalled" && (
          <div className="mt-4 space-y-2 text-[13px] leading-relaxed text-[#9aa1ac]">
            <p>agent-messenger가 설치되어 있지 않습니다. 터미널에서:</p>
            <div className="space-y-1.5">
              <div>
                <Code>npm i -g agent-messenger</Code>
              </div>
              <div>
                <Code>agent-kakaotalk auth login</Code> → 휴대폰에서 기기 등록
                승인
              </div>
            </div>
            <button
              onClick={checkStatus}
              className="mt-2 rounded-lg bg-[#22242b] px-3 py-1.5 text-[12.5px] font-medium text-[#c9d1d9] hover:bg-[#2a2d35]"
            >
              다시 확인
            </button>
          </div>
        )}

        {conn.state === "needLogin" && (
          <div className="mt-4 space-y-2 text-[13px] leading-relaxed text-[#9aa1ac]">
            <p>
              CLI는 있는데 로그인이 안 되어 있습니다{conn.error ? ` (${conn.error})` : ""}. 터미널에서{" "}
              <Code>agent-kakaotalk auth login</Code> 후 휴대폰에서 승인하세요.
            </p>
            <button
              onClick={checkStatus}
              className="rounded-lg bg-[#22242b] px-3 py-1.5 text-[12.5px] font-medium text-[#c9d1d9] hover:bg-[#2a2d35]"
            >
              다시 확인
            </button>
          </div>
        )}
      </div>

      {/* 연결됐을 때만: 방 선택 + 메시지 전송 */}
      {connected && (
        <div className="rounded-2xl border border-[#24262e] bg-[#191b21] p-6">
          {/* 1. 방 고르기 */}
          <div className="flex items-baseline gap-2">
            <span className="text-[13px] font-bold uppercase tracking-wide text-[#9aa1ac]">
              1. 보낼 방 고르기
            </span>
            <span className="text-[12px] text-[#6a7280]">최신 5개</span>
          </div>
          <div className="mt-3 flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadRooms()}
              placeholder="방 이름 검색 (비우면 최신 5개)"
              className="min-w-0 flex-1 rounded-lg border border-[#2a2d35] bg-[#0e0f13] px-3 py-2 text-[13.5px] text-[#eaecef] placeholder:text-[#6a7280] focus:border-[#3a3f4a] focus:outline-none"
            />
            <button
              onClick={loadRooms}
              disabled={roomsLoading}
              className="shrink-0 rounded-lg bg-[#22242b] px-3.5 py-2 text-[13px] font-medium text-[#c9d1d9] hover:bg-[#2a2d35] disabled:opacity-50"
            >
              {roomsLoading ? "불러오는 중…" : "방 불러오기"}
            </button>
          </div>

          {roomsError && (
            <p className="mt-3 text-[12.5px] leading-relaxed text-[#f6465d]">
              {roomsError} — 세션이 끊겼으면 터미널에서{" "}
              <Code>agent-kakaotalk auth login</Code> 후 다시 시도하세요.
            </p>
          )}

          {rooms && rooms.length > 0 && (
            <div className="mt-3 max-h-52 space-y-1 overflow-y-auto rounded-lg border border-[#24262e] p-1">
              {rooms.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setPickedId(r.id)}
                  className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-[13.5px] ${
                    pickedId === r.id
                      ? "bg-[#2a2d35] text-[#eaecef]"
                      : "text-[#c9d1d9] hover:bg-[#22242b]"
                  }`}
                >
                  <span className="truncate">{r.name}</span>
                  {pickedId === r.id && (
                    <span className="ml-auto text-[11px] text-[#22c55e]">
                      선택됨
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
          {rooms && rooms.length === 0 && !roomsError && (
            <p className="mt-3 text-[12.5px] leading-relaxed text-[#6a7280]">
              방이 안 뜨면 세션이 잠깐 끊긴 겁니다. 터미널에서{" "}
              <Code>agent-kakaotalk auth login --force</Code> (폰 승인) 후 다시
              불러오세요.
            </p>
          )}

          {/* 2. 메시지 */}
          <div className="mt-6 flex items-center gap-2">
            <span className="text-[13px] font-bold uppercase tracking-wide text-[#9aa1ac]">
              2. 보낼 내용
            </span>
            <button
              onClick={refreshSummary}
              className="ml-auto text-[12px] font-medium text-[#4c82fb] hover:underline"
            >
              시장 요약 새로고침
            </button>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            className="mt-3 w-full resize-y rounded-lg border border-[#2a2d35] bg-[#0e0f13] px-3 py-2.5 text-[13px] leading-relaxed text-[#eaecef] placeholder:text-[#6a7280] focus:border-[#3a3f4a] focus:outline-none"
            placeholder="보낼 메시지"
          />

          {/* 3. 전송 */}
          <div className="mt-4 flex items-center gap-3">
            <button
              onClick={doSend}
              disabled={!pickedId || !text.trim() || send.state === "sending"}
              className="rounded-lg bg-[#f6465d] px-4 py-2.5 text-[13.5px] font-bold text-white hover:bg-[#e03d52] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {send.state === "sending" ? "보내는 중…" : "카톡으로 보내기"}
            </button>
            <span className="text-[12.5px] text-[#6a7280]">
              {pickedRoom
                ? `→ ${pickedRoom.name}`
                : "방을 먼저 선택하세요"}
            </span>
            {send.state === "done" && (
              <span className="text-[12.5px] font-medium text-[#22c55e]">
                보냈습니다 ✓
              </span>
            )}
            {send.state === "error" && (
              <span className="text-[12.5px] font-medium text-[#f6465d]">
                {send.msg}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
