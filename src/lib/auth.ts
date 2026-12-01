import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins";

import { db } from "@/db";
import { account, session, user, verification } from "@/db/schema";
import { isEmailOtpEnabled, sendOtpEmail } from "@/lib/mail";
import { getSocialCredentials } from "@/lib/social";

const google = getSocialCredentials("google");
const line = getSocialCredentials("line");
const twitter = getSocialCredentials("twitter");
const apple = getSocialCredentials("apple");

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
  // メール認証コード（OTP）：RESEND_API_KEY があるときだけ有効。
  // 新規登録するとコードが自動で送られ、登録フォームの中で確認する。
  plugins: [
    ...(isEmailOtpEnabled()
      ? [
          emailOTP({
            sendVerificationOTP: async ({ email, otp }) => {
              await sendOtpEmail(email, otp);
            },
            sendVerificationOnSignUp: true,
            expiresIn: 300, // 5分
            allowedAttempts: 5,
          }),
        ]
      : []),
  ],
  // ソーシャルログイン：環境変数に鍵がそろっているものだけ有効になる
  socialProviders: {
    ...(google ? { google } : {}),
    ...(line ? { line } : {}),
    // Xは users.email スコープを要求すると認可エラーになる
    // （メール取得にはX側の追加設定が必要）ため、メールなしの
    // スコープに絞る。メールはプレースホルダーが使われる。
    // さらに認可エラーが続いたため、ログインに必要な最小の
    // users.read のみに絞って切り分ける（このアプリはログイン後に
    // X APIを叩かないので users.read で足りる）。
    ...(twitter
      ? {
          twitter: {
            ...twitter,
            disableDefaultScope: true,
            scope: ["users.read"],
          },
        }
      : {}),
    ...(apple ? { apple } : {}),
  },
  // 一度ログインしたら次回から自動でログインできるように、
  // セッションを30日間保持し、使うたびに延長する（ローリング更新）
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30日
    updateAge: 60 * 60 * 24, // 1日ごとに期限を延長
  },
  // 本番では必ず環境変数で設定する（.env.example 参照）。
  // ローカル開発では .env.local の値が使われ、BETTER_AUTH_URL が
  // 未設定の場合は localhost にフォールバックする。
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
});
