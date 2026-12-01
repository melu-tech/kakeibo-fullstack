import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import { db } from "@/db";
import { account, session, user, verification } from "@/db/schema";

/**
 * Better Auth（メールアドレス + パスワード認証）
 * セッションは DB に保存され、Route Handler 側で
 * auth.api.getSession() を使って検証する。
 */
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: { user, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
  },
  // 本番では必ず環境変数で設定する（.env.example 参照）。
  // ローカル開発では .env.local の値が使われ、BETTER_AUTH_URL が
  // 未設定の場合は localhost にフォールバックする。
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
});
