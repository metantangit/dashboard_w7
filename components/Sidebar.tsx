"use client";

import type { ReactNode } from "react";

export type TabKey = "home" | "invest" | "messenger";

const ICON = {
  home: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20h14V9.5" />
    </svg>
  ),
  invest: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M16 7h5v5" />
    </svg>
  ),
  messenger: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 12a7 7 0 0 1-7 7H8l-4 3v-4.6A7 7 0 0 1 4 12a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7z" />
    </svg>
  ),
} satisfies Record<TabKey, ReactNode>;

const ITEMS: { key: TabKey; label: string }[] = [
  { key: "home", label: "홈" },
  { key: "invest", label: "투자" },
  { key: "messenger", label: "메신저" },
];

export default function Sidebar({
  active,
  onChange,
}: {
  active: TabKey;
  onChange: (k: TabKey) => void;
}) {
  return (
    <aside className="flex shrink-0 gap-1 border-b border-[#24262e] bg-[#111318] p-3 sm:sticky sm:top-0 sm:h-screen sm:w-[216px] sm:flex-col sm:border-b-0 sm:border-r sm:p-4">
      <div className="hidden px-2 pb-4 pt-1 sm:block">
        <div className="text-[15px] font-bold text-[#eaecef]">내 대시보드</div>
        <div className="mt-0.5 text-[11px] text-[#6a7280]">시장 · 투자 · 메신저</div>
      </div>

      <nav className="flex flex-1 gap-1 sm:flex-col">
        {ITEMS.map((it) => {
          const on = it.key === active;
          return (
            <button
              key={it.key}
              type="button"
              onClick={() => onChange(it.key)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition-colors sm:flex-none sm:justify-start ${
                on
                  ? "bg-[#1c1f26] text-[#eaecef]"
                  : "text-[#9aa1ac] hover:bg-[#181b21] hover:text-[#eaecef]"
              }`}
            >
              <span className={on ? "text-[#eaecef]" : "text-[#6a7280]"}>
                {ICON[it.key]}
              </span>
              {it.label}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
