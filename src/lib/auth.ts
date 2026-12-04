import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import {
  account,
  rateLimit,
  session,
  transactions,
  user,
  verification,
} from "@/db/schema";
import { getSocialCredentials } from "@/lib/social";

const google = getSocialCredentials("google");
const line = getSocialCredentials("line");
const twitter = getSocialCredentials("twitter");
const apple = getSocialCredentials("apple");

/**
 * Better Auth（メールアドレス + パスワード認証）
 * セッションは DB に保存され、Route Handler 側で
 * auth.api.getSession() を使って検証する。
 *
 * メール認証（OTP）は行わない（2026-12-02 フィードバック対応）。
 * 以前は Resend 経由で認証コードを送っていたが、送信元ドメインの
 * 制限でほとんどの人にメールが届かず、「登録できない」と思って
 * 離脱する原因になっていた。そのため新規登録したら認証画面を
 * 出さず、そのままアプリに入れる仕様に変更した。
 */
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: { user, session, account, verification, rateLimit },
  }),
  emailAndPassword: {
    enabled: true,
    // パスワードの最小長。Better Auth のデフォルトも 8 だが、
    // ポリシーとして意図した値であることを明示する。
    minPasswordLength: 8,
  },
  account: {
    accountLinking: {
      // 「事前乗っ取り」対策: 既存のローカルユーザーのメールアドレスが
      // 未検証（emailVerified = false）の間は、Google / LINE ログインの
      // 自動統合（暗黙リンク）を許可しない。
      // このアプリはメール配信をしていないため、メール+パスワードで
      // 登録したユーザーは全員 emailVerified = false のままになる。
      // つまり、攻撃者が他人のメールアドレスで先にパスワード登録して
      // いても、本人が後から Google / LINE で入ってきたときにその
      // アカウントへ自動統合されることはなく、本人のソーシャル
      // アカウントが攻撃者のパスワードと結びつくこともない
      // （Better Auth 1.7.29 の実装で確認済み: requireLocalEmailVerified
      // が true の場合、未検証の既存行への暗黙リンクは
      // "account not linked" で拒否される）。
      // 1.7.29 のデフォルトも true だが、設定変更でうっかり外れない
      // よう明示する。将来このオプション自体が削除されても、ゲートは
      // 無条件に有効になる旨が型定義に記載されている。
      // なお、先にソーシャルログインで登録したユーザー
      // （プロバイダ側でメール検証済み = emailVerified = true）は、
      // 別プロバイダの自動統合が従来どおり可能。
      requireLocalEmailVerified: true,
    },
  },
  // レート制限（総当たり対策）のカウンタ保存先を DB にする。
  // デフォルトのメモリ保存では、サーバーレス環境でインスタンスが
  // 分かれるとカウンタが共有されず制限が効きにくいため、
  // rate_limit テーブル（src/db/schema.ts）に永続化する。
  // 有効化条件はデフォルトのまま（本番環境でのみ有効）。
  rateLimit: {
    storage: "database",
  },
  user: {
    // 退会（アカウント削除）を有効化する。
    // 確認メールは送らず、その場で削除する（sendDeleteAccountVerification
    // を設定しない場合の Better Auth の仕様）。
    // 削除時は Better Auth が user / session / account を消し、
    // transactions は DB の外部キー（onDelete: cascade）で消える。
    // 念のため afterDelete でも残った transactions を削除する。
    deleteUser: {
      enabled: true,
      afterDelete: async (deletedUser) => {
        await db
          .delete(transactions)
          .where(eq(transactions.userId, deletedUser.id));
      },
    },
  },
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
