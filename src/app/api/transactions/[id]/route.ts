import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { transactions } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";
import { transactionUpdateSchema } from "@/lib/validation";

function unauthorized() {
  return NextResponse.json(
    { error: "ログインが必要です" },
    { status: 401 },
  );
}

function notFound() {
  return NextResponse.json(
    { error: "取引が見つかりません" },
    { status: 404 },
  );
}

type RouteContext = { params: Promise<{ id: string }> };

/** 自分の取引だけを更新する（他人のIDは404） */
export async function PUT(request: Request, ctx: RouteContext) {
  const session = await getCurrentSession();
  if (!session) return unauthorized();
  const { id } = await ctx.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "リクエストボディが不正です" },
      { status: 400 },
    );
  }

  const parsed = transactionUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "入力が不正です" },
      { status: 400 },
    );
  }

  // タグは「キーが送られてきたらその値で更新（nullなら全消し）」、
  // キー自体が無いときだけ変更しない。?? undefined だと null で消せないため。
  const hasTagsKey =
    typeof body === "object" &&
    body !== null &&
    Object.prototype.hasOwnProperty.call(body, "tags");

  const [row] = await db
    .update(transactions)
    .set({
      ...parsed.data,
      memo: parsed.data.memo ?? undefined,
      tags: hasTagsKey ? (parsed.data.tags ?? null) : undefined,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(transactions.id, id),
        eq(transactions.userId, session.user.id),
      ),
    )
    .returning();

  if (!row) return notFound();
  return NextResponse.json({ transaction: row });
}

/** 自分の取引だけを削除する（他人のIDは404） */
export async function DELETE(_request: Request, ctx: RouteContext) {
  const session = await getCurrentSession();
  if (!session) return unauthorized();
  const { id } = await ctx.params;

  const [row] = await db
    .delete(transactions)
    .where(
      and(
        eq(transactions.id, id),
        eq(transactions.userId, session.user.id),
      ),
    )
    .returning();

  if (!row) return notFound();
  return NextResponse.json({ deleted: true, id: row.id });
}
