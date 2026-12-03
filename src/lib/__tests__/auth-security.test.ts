/**
 * 認証まわりのセキュリティ前提を確認するテスト。
 *
 * 1. メール+パスワード登録したユーザーは emailVerified = false のまま
 *    であること（このアプリはメール配信をしておらず、検証フローが
 *    存在しないため）。アカウント統合の安全ゲート
 *    （requireLocalEmailVerified）はこの前提の上に成り立つ。
 * 2. レート制限のカウンタがメモリではなく DB（rate_limit テーブル）に
 *    保存され、上限を超えたリクエストが 429 で拒否されること。
 * 3. 実アプリの auth 設定（src/lib/auth.ts）で、リンクゲートの明示と
 *    レート制限の DB 保存が有効になっていること（設定ドリフト検知）。
 *
 * DB はインメモリ SQLite を使い、実 DB には一切触らない。
 */
import { createClient } from "@libsql/client";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/libsql";
import { describe, expect, test } from "vitest";

import { account, rateLimit, session, user, verification } from "@/db/schema";
import { auth as appAuth } from "@/lib/auth";

const CREATE_TABLES = `
CREATE TABLE user (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  email_verified INTEGER NOT NULL DEFAULT 0,
  image TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE session (
  id TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  token TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  user_id TEXT NOT NULL REFERENCES user(id)
);
CREATE TABLE account (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES user(id),
  access_token TEXT,
  refresh_token TEXT,
  id_token TEXT,
  access_token_expires_at INTEGER,
  refresh_token_expires_at INTEGER,
  scope TEXT,
  password TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE verification (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER,
  updated_at INTEGER
);
CREATE TABLE rate_limit (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  count INTEGER NOT NULL,
  last_request INTEGER NOT NULL
);
`;

async function createTestAuth() {
  const client = createClient({ url: ":memory:" });
  const testDb = drizzle(client);
  for (const stmt of CREATE_TABLES.split(";")) {
    const sql = stmt.trim();
    if (sql) await testDb.run(sql);
  }
  const testAuth = betterAuth({
    database: drizzleAdapter(testDb, {
      provider: "sqlite",
      schema: { user, session, account, verification, rateLimit },
    }),
    emailAndPassword: { enabled: true },
    secret: "vitest-test-secret-0123456789abcdef",
    baseURL: "http://localhost:3000",
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: {
        "/sign-in/email": { window: 60, max: 2 },
      },
    },
  });
  return { testAuth, testDb };
}

function post(path: string, body: unknown) {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("認証のセキュリティ前提", () => {
  test("メール+パスワード登録したユーザーは emailVerified = false のまま", async () => {
    const { testAuth, testDb } = await createTestAuth();
    const res = await testAuth.handler(
      post("/api/auth/sign-up/email", {
        name: "テストユーザー",
        email: "premise@example.com",
        password: "password-1234",
      }),
    );
    expect(res.status).toBe(200);

    const rows = await testDb.select().from(user);
    expect(rows).toHaveLength(1);
    // この前提があるからこそ、未検証の既存行へのソーシャルログイン
    // 自動統合がゲートで拒否され、「事前乗っ取り」が成立しない
    expect(rows[0]?.emailVerified).toBe(false);
  });

  test("レート制限は DB に保存され、上限超過で 429 になる", async () => {
    const { testAuth, testDb } = await createTestAuth();
    await testAuth.handler(
      post("/api/auth/sign-up/email", {
        name: "テストユーザー",
        email: "ratelimit@example.com",
        password: "password-1234",
      }),
    );

    const signIn = () =>
      testAuth.handler(
        post("/api/auth/sign-in/email", {
          email: "ratelimit@example.com",
          password: "wrong-password",
        }),
      );

    // customRules: /sign-in/email は 60 秒に 2 回まで
    expect((await signIn()).status).toBe(401);
    expect((await signIn()).status).toBe(401);
    expect((await signIn()).status).toBe(429);

    // カウンタが rate_limit テーブルに永続化されていること
    const rows = await testDb.select().from(rateLimit);
    const signInRow = rows.find((r) => r.key.includes("sign-in"));
    expect(signInRow).toBeDefined();
    expect(signInRow?.count).toBeGreaterThanOrEqual(2);
    expect(typeof signInRow?.lastRequest).toBe("number");
  });

  test("実アプリの auth 設定でリンクゲートと DB 保存が有効", () => {
    expect(
      appAuth.options.account?.accountLinking?.requireLocalEmailVerified,
    ).toBe(true);
    expect(appAuth.options.rateLimit?.storage).toBe("database");
  });
});
