import { randomUUID } from "node:crypto";

import { and, desc, eq, like } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { transactions } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";
import { monthString, transactionCreateSchema } from "@/lib/validation";

function unauthorized() {
  return NextResponse.json(
    { error: "ログインが必要です" },
    { status: 401 },
  );
}

/** 自分の取引一覧を取得（?month=YYYY-MM で月絞り込み、省略時は全件） */
export async function GET(request: Request) {
  const session = await getCurrentSession();
  if (!session) return unauthorized();

  const { searchParams } = new URL(request.url);
  const monthParam = searchParams.get("month");
  const conditions = [eq(transactions.userId, session.user.id)];

  if (monthParam !== null) {
    const parsed = monthString.safeParse(monthParam);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "月の指定が不正です" },
        { status: 400 },
      );
    }
    conditions.push(like(transactions.date, `${parsed.data}%`));
  }

  const rows = await db
    .select()
    .from(transactions)
    .where(and(...conditions))
    .orderBy(desc(transactions.date), desc(transactions.createdAt));

  return NextResponse.json({ transactions: rows });
}

/** 取引を作成（自分のレコードとして保存） */
export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "リクエストボディが不正です" },
      { status: 400 },
    );
  }

  const parsed = transactionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "入力が不正です" },
      { status: 400 },
    );
  }

  const now = new Date();
  const [row] = await db
    .insert(transactions)
    .values({
      id: randomUUID(),
      userId: session.user.id,
      type: parsed.data.type,
      amount: parsed.data.amount,
      category: parsed.data.category,
      memo: parsed.data.memo ?? null,
      tags: parsed.data.tags ?? null,
      date: parsed.data.date,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return NextResponse.json({ transaction: row }, { status: 201 });
}
