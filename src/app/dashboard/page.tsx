import { Suspense } from "react";
import { redirect } from "next/navigation";

import { DashboardClient } from "@/components/dashboard-client";
import { getCurrentSession } from "@/lib/session";

async function DashboardInner() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <DashboardClient
      userName={session.user.name}
      userEmail={session.user.email}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
          <p className="text-sm text-neutral-400">読み込み中…</p>
        </main>
      }
    >
      <DashboardInner />
    </Suspense>
  );
}
