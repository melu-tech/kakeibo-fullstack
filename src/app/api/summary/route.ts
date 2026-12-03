import { and, eq, like } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { transactions } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";
import { summarizeTransactions } from "@/lib/summary";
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

  const summary = summarizeTransactions(rows);

  return NextResponse.json({
    month,
    ...summary,
  });
}
