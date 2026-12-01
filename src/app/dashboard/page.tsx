import { Suspense } from "react";
import { redirect } from "next/navigation";

import { AppLoader } from "@/components/app-loader";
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
    <Suspense fallback={<AppLoader />}>
      <DashboardInner />
    </Suspense>
  );
}
