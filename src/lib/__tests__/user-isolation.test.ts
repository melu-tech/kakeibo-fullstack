/**
 * ユーザー分離のテスト。
 * API ルートと同じ Drizzle の条件式（eq(transactions.userId, …)）を
 * インメモリ SQLite に対して実行し、他人のレコードが取れない・
 * 変更できないことを確認する。実 DB には一切触らない。
 */
import { createClient } from "@libsql/client";
import { and, eq, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { beforeEach, describe, expect, test } from "vitest";

import { transactions } from "@/db/schema";

const now = new Date("2026-12-03T00:00:00.000Z");

async function createTestDb() {
  const client = createClient({ url: ":memory:" });
  const db = drizzle(client);
  await db.run(`
    CREATE TABLE transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      category TEXT NOT NULL,
      memo TEXT,
      tags TEXT,
      date TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `);
  await db.insert(transactions).values([
    {
      id: "tx-a1",
      userId: "user-a",
      type: "expense",
      amount: 1000,
      category: "食費",
      memo: null,
      tags: null,
      date: "2026-12-01",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "tx-a2",
      userId: "user-a",
      type: "income",
      amount: 50000,
      category: "給与",
      memo: null,
      tags: null,
      date: "2026-11-30",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "tx-b1",
      userId: "user-b",
      type: "expense",
      amount: 99999,
      category: "娯楽",
      memo: null,
      tags: null,
      date: "2026-12-02",
      createdAt: now,
      updatedAt: now,
    },
  ]);
  return db;
}

describe("ユーザー分離（transactions の取得・更新・削除）", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;

  beforeEach(async () => {
    db = await createTestDb();
  });

  test("一覧取得は自分のレコードだけを返す（他人のレコードは混ざらない）", async () => {
    const rows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, "user-a"));
    expect(rows.map((r) => r.id).sort()).toEqual(["tx-a1", "tx-a2"]);
  });

  test("月絞り込みと組み合わせても他人のレコードは混ざらない", async () => {
    const rows = await db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, "user-a"),
          like(transactions.date, "2026-12%"),
        ),
      );
    expect(rows.map((r) => r.id)).toEqual(["tx-a1"]);
  });

  test("他人の取引IDを指定した更新条件は一致しない（PUT ルートと同じ条件式）", async () => {
    const rows = await db
      .update(transactions)
      .set({ amount: 1 })
      .where(
        and(
          eq(transactions.id, "tx-b1"),
          eq(transactions.userId, "user-a"),
        ),
      )
      .returning();
    expect(rows).toHaveLength(0);

    const untouched = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, "tx-b1"));
    expect(untouched[0]?.amount).toBe(99999);
  });

  test("他人の取引IDを指定した削除条件は一致しない（DELETE ルートと同じ条件式）", async () => {
    const rows = await db
      .delete(transactions)
      .where(
        and(
          eq(transactions.id, "tx-b1"),
          eq(transactions.userId, "user-a"),
        ),
      )
      .returning();
    expect(rows).toHaveLength(0);

    const remaining = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, "user-b"));
    expect(remaining).toHaveLength(1);
  });
});
