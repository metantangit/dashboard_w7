"use client";

import { useState } from "react";
import Sidebar, { type TabKey } from "@/components/Sidebar";
import HomeView from "@/components/views/HomeView";
import InvestView from "@/components/views/InvestView";
import MessengerView from "@/components/views/MessengerView";

export default function Page() {
  const [tab, setTab] = useState<TabKey>("home");

  return (
    <div className="flex min-h-screen flex-col bg-[#0e0f13] sm:flex-row">
      <Sidebar active={tab} onChange={setTab} />
      <main className="min-w-0 flex-1">
        {tab === "home" && <HomeView />}
        {tab === "invest" && <InvestView />}
        {tab === "messenger" && <MessengerView />}
      </main>
    </div>
  );
}
