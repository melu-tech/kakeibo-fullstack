import { z } from "zod";

/** 支出カテゴリ（家計） */
export const EXPENSE_CATEGORIES = [
  "食費",
  "家賃",
  "光熱費",
  "通信費",
  "交通費",
  "日用品",
  "娯楽",
  "医療",
  "その他",
] as const;

/** 収入カテゴリ */
export const INCOME_CATEGORIES = ["バイト", "給与", "その他"] as const;

export const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日付は YYYY-MM-DD 形式で入力してください");

export const monthString = z
  .string()
  .regex(/^\d{4}-\d{2}$/, "月は YYYY-MM 形式で指定してください");

export const transactionCreateSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z
    .number()
    .int("金額は整数で入力してください")
    .positive("金額は1円以上で入力してください")
    .max(100_000_000, "金額が大きすぎます"),
  category: z.string().min(1, "カテゴリを選択してください").max(50),
  memo: z.string().max(200).nullable().optional(),
  // タグはカンマ区切りの文字列で受け取る（1件あたり最大200文字）
  tags: z.string().max(200).nullable().optional(),
  date: dateString,
});

export const transactionUpdateSchema = transactionCreateSchema.partial().refine(
  (v) => Object.keys(v).length > 0,
  { message: "更新する項目がありません" },
);

export type TransactionCreateInput = z.infer<typeof transactionCreateSchema>;
export type TransactionUpdateInput = z.infer<typeof transactionUpdateSchema>;
