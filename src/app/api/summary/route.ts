import { and, eq, like } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { transactions } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";
import { monthString } from "@/lib/validation";

/**
 * 月次サマリー: 収入合計・支出合計・収支と、
 * カテゴリ別（type × category）の合計を返す。
 * 集計は自分のレコードのみが対象。
 */
export async function GET(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "ログインが必要です" },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);
  const monthParam = searchParams.get("month");
  const parsed = monthString.safeParse(monthParam);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "月は YYYY-MM 形式で指定してください" },
      { status: 400 },
    );
  }
  const month = parsed.data;

  const rows = await db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, session.user.id),
        like(transactions.date, `${month}%`),
      ),
    );

  let totalIncome = 0;
  let totalExpense = 0;
  const byCategoryMap = new Map<
    string,
    { category: string; type: "income" | "expense"; total: number }
  >();

  for (const row of rows) {
    if (row.type === "income") totalIncome += row.amount;
    else totalExpense += row.amount;

    const key = `${row.type}:${row.category}`;
    const entry = byCategoryMap.get(key) ?? {
      category: row.category,
      type: row.type,
      total: 0,
    };
    entry.total += row.amount;
    byCategoryMap.set(key, entry);
  }

  const byCategory = [...byCategoryMap.values()].sort(
    (a, b) => b.total - a.total,
  );

  return NextResponse.json({
    month,
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    count: rows.length,
    byCategory,
  });
}
