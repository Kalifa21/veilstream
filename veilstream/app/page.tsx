"use client";

import dynamic from "next/dynamic";

const AppShell = dynamic(() => import("./components/AppShell").then((m) => m.AppShell), {
  ssr: false,
  loading: () => (
    <main className="page-shell">
      <div className="glass-card">Loading VeilStream…</div>
    </main>
  ),
});

export default function Page() {
  return <AppShell />;
}
