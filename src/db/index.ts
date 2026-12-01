import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

import * as schema from "./schema";

/**
 * DB 接続先の切り替え:
 * - 本番: TURSO_DATABASE_URL (+ TURSO_AUTH_TOKEN) が設定されていれば
 *   Turso (libsql) に接続する。
 * - ローカル開発: 上記が未設定なら従来どおり file:local.db の
 *   SQLite ファイルを使う（DATABASE_URL で上書きも可能）。
 */
const tursoUrl = process.env.TURSO_DATABASE_URL;

const client = tursoUrl
  ? createClient({
      url: tursoUrl,
      authToken: process.env.TURSO_AUTH_TOKEN,
    })
  : createClient({
      url: process.env.DATABASE_URL ?? "file:local.db",
      authToken: process.env.DATABASE_AUTH_TOKEN,
    });

export const db = drizzle(client, { schema });
