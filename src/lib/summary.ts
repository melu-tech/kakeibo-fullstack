/**
 * 月次サマリーの集計ロジック（純粋関数）。
 * API ルート src/app/api/summary/route.ts から切り出したもの。
 * 入力は取引行のうち集計に必要な項目だけ。
 */

export type SummaryRow = {
  type: "income" | "expense";
  amount: number;
  category: string;
};

export type CategorySummary = {
  category: string;
  type: "income" | "expense";
  total: number;
};

export type MonthlySummary = {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  count: number;
  byCategory: CategorySummary[];
};

export function summarizeTransactions(rows: SummaryRow[]): MonthlySummary {
  let totalIncome = 0;
  let totalExpense = 0;
  const byCategoryMap = new Map<string, CategorySummary>();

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

  // 合計の大きい順。同額の場合は初出順（Map の挿入順を保つ）。
  const byCategory = [...byCategoryMap.values()].sort(
    (a, b) => b.total - a.total,
  );

  return {
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    count: rows.length,
    byCategory,
  };
}
