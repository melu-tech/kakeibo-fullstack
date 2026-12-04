import { defineConfig } from "drizzle-kit";

/**
 * TURSO_DATABASE_URL (+ TURSO_AUTH_TOKEN) が設定されていれば
 * Turso に対してマイグレーション/プッシュを行う。
 * 未設定ならローカルの file:local.db が対象（従来どおり）。
 * 使い方の詳細は docs/DEPLOY.md を参照。
 */
const tursoUrl = process.env.TURSO_DATABASE_URL;

export default defineConfig(
  tursoUrl
    ? {
        out: "./drizzle",
        schema: "./src/db/schema.ts",
        dialect: "turso",
        dbCredentials: {
          url: tursoUrl,
          authToken: process.env.TURSO_AUTH_TOKEN,
        },
      }
    : {
        out: "./drizzle",
        schema: "./src/db/schema.ts",
        dialect: "sqlite",
        dbCredentials: {
          url: process.env.DATABASE_URL ?? "file:local.db",
        },
      },
);
