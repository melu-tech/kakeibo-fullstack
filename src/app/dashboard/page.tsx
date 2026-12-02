import { Suspense } from "react";

import { AppLoader } from "@/components/app-loader";
import { DashboardClient } from "@/components/dashboard-client";
import { getCurrentSession } from "@/lib/session";

async function DashboardInner() {
  // ログインなし（ゲスト）でも開いてすぐ使える。
  // ログインは任意で、メニューからいつでもできる。
  const session = await getCurrentSession();

  return (
    <DashboardClient
      userName={session?.user.name ?? null}
      userEmail={session?.user.email ?? null}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<AppLoader />}>
      <DashboardInner />
    </Suspense>
  );
}
