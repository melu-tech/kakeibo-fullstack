import { describe, expect, test } from "vitest";

import {
  summarizeTransactions,
  type SummaryRow,
} from "@/lib/summary";

const tx = (
  type: "income" | "expense",
  amount: number,
  category: string,
): SummaryRow => ({ type, amount, category });

describe("summarizeTransactions（月次サマリーの集計）", () => {
  test("空の場合はすべて 0・空配列", () => {
    expect(summarizeTransactions([])).toEqual({
      totalIncome: 0,
      totalExpense: 0,
      balance: 0,
      count: 0,
      byCategory: [],
    });
  });

  test("収入・支出の合計と残高と件数が正しい", () => {
    const result = summarizeTransactions([
      tx("income", 100_000, "給与"),
      tx("income", 5_000, "バイト"),
      tx("expense", 30_000, "食費"),
      tx("expense", 2_000, "交通費"),
    ]);
    expect(result.totalIncome).toBe(105_000);
    expect(result.totalExpense).toBe(32_000);
    expect(result.balance).toBe(73_000);
    expect(result.count).toBe(4);
  });

  test("同じ type + カテゴリは合算され、type が違えば別枠になる", () => {
    const result = summarizeTransactions([
      tx("expense", 10_000, "食費"),
      tx("expense", 5_000, "食費"),
      tx("income", 3_000, "食費"),
    ]);
    expect(result.byCategory).toEqual([
      { category: "食費", type: "expense", total: 15_000 },
      { category: "食費", type: "income", total: 3_000 },
    ]);
  });

  test("カテゴリ別は合計の大きい順に並ぶ", () => {
    const result = summarizeTransactions([
      tx("expense", 1_000, "日用品"),
      tx("expense", 50_000, "家賃"),
      tx("expense", 8_000, "光熱費"),
    ]);
    expect(result.byCategory.map((c) => c.category)).toEqual([
      "家賃",
      "光熱費",
      "日用品",
    ]);
  });

  test("支出だけの月は残高がマイナスになる", () => {
    const result = summarizeTransactions([tx("expense", 81_630, "家賃")]);
    expect(result.balance).toBe(-81_630);
    expect(result.totalIncome).toBe(0);
  });
});
