import { headers } from "next/headers";

import { auth } from "@/lib/auth";

/** Route Handler / Server Component 共通のセッション取得ヘルパー */
export async function getCurrentSession() {
  return auth.api.getSession({
    headers: await headers(),
  });
}
