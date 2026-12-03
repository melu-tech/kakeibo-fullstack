import { describe, expect, test } from "vitest";

import {
  parseImportItems,
  partitionByAlreadyImported,
  validateImportItem,
} from "@/lib/import";

const validItem = {
  type: "expense",
  amount: 1200,
  category: "食費",
  memo: "コンビニ",
  tags: "昼食",
  date: "2026-12-03",
};

describe("validateImportItem（取り込み1件の検証）", () => {
  test("正しいレコードはそのまま通る", () => {
    expect(validateImportItem(validItem)).toEqual(validItem);
  });

  test("バックアップ形式の余計なキー（id / userId / createdAt）は除去される", () => {
    const backupShaped = {
      ...validItem,
      id: "abc-123",
      userId: "user-a",
      createdAt: "2026-12-03T00:00:00.000Z",
      updatedAt: "2026-12-03T00:00:00.000Z",
    };
    expect(validateImportItem(backupShaped)).toEqual(validItem);
  });

  test("memo・tags が無くても通る", () => {
    const noMemoTags = {
      type: "expense" as const,
      amount: 1200,
      category: "食費",
      date: "2026-12-03",
    };
    expect(validateImportItem(noMemoTags)).toEqual({
      ...noMemoTags,
      memo: undefined,
      tags: undefined,
    });
  });

  test("金額が文字列の場合は弾く", () => {
    expect(validateImportItem({ ...validItem, amount: "1200" })).toBeNull();
  });

  test("金額が 0・負数・小数・上限超えの場合は弾く", () => {
    for (const amount of [0, -500, 100.5, 100_000_001]) {
      expect(validateImportItem({ ...validItem, amount })).toBeNull();
    }
  });

  test("type が income/expense 以外は弾く", () => {
    expect(validateImportItem({ ...validItem, type: "saving" })).toBeNull();
    expect(validateImportItem({ ...validItem, type: "支出" })).toBeNull();
  });

  test("日付の欠落・形式違いは弾く", () => {
    const noDate = {
      type: "expense" as const,
      amount: 1200,
      category: "食費",
      memo: "コンビニ",
      tags: "昼食",
    };
    expect(validateImportItem(noDate)).toBeNull();
    expect(validateImportItem({ ...validItem, date: "2026/12/03" })).toBeNull();
    expect(validateImportItem({ ...validItem, date: "2026-12-3" })).toBeNull();
  });

  test("カテゴリの欠落・空文字・51文字超は弾く", () => {
    const noCategory = {
      type: "expense" as const,
      amount: 1200,
      memo: "コンビニ",
      tags: "昼食",
      date: "2026-12-03",
    };
    expect(validateImportItem(noCategory)).toBeNull();
    expect(validateImportItem({ ...validItem, category: "" })).toBeNull();
    expect(
      validateImportItem({ ...validItem, category: "あ".repeat(51) }),
    ).toBeNull();
  });

  test("memo 201文字超・tags が配列の場合は弾く", () => {
    expect(
      validateImportItem({ ...validItem, memo: "あ".repeat(201) }),
    ).toBeNull();
    expect(validateImportItem({ ...validItem, tags: ["昼食"] })).toBeNull();
  });

  test("レコード自体が null・文字列・数値の場合は弾く", () => {
    expect(validateImportItem(null)).toBeNull();
    expect(validateImportItem("not an object")).toBeNull();
    expect(validateImportItem(42)).toBeNull();
  });
});

describe("parseImportItems（取り込みファイル全体の検証）", () => {
  test("有効な件だけが残り、無効な件は除外される", () => {
    const result = parseImportItems([
      validItem,
      { ...validItem, amount: -1 },
      { ...validItem, type: "income", amount: 50_000, category: "給与" },
      { ...validItem, date: "bad-date" },
    ]);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual(validItem);
    expect(result[1]?.category).toBe("給与");
  });

  test("配列でない入力は空配列になる", () => {
    expect(parseImportItems({})).toEqual([]);
    expect(parseImportItems("json")).toEqual([]);
    expect(parseImportItems(null)).toEqual([]);
  });

  test("空配列は空配列のまま", () => {
    expect(parseImportItems([])).toEqual([]);
  });
});

describe("partitionByAlreadyImported（再取り込みの重複防止）", () => {
  const item = {
    type: "expense" as const,
    amount: 1200,
    category: "食費",
    memo: "コンビニ",
    tags: "昼食",
    date: "2026-12-03",
  };

  test("既存が空なら全件 fresh", () => {
    const { fresh, duplicates } = partitionByAlreadyImported([], [item]);
    expect(fresh).toEqual([item]);
    expect(duplicates).toEqual([]);
  });

  test("同じバックアップの2回目の取り込みは全件 duplicates になる", () => {
    const items = [item, { ...item, amount: 800, memo: "スーパー" }];
    const { fresh, duplicates } = partitionByAlreadyImported(items, items);
    expect(fresh).toEqual([]);
    expect(duplicates).toEqual(items);
  });

  test("同内容の正当な複数記録は、既存件数を超えた分だけ fresh になる", () => {
    // 既存に同内容が1件、取り込み側に同内容が2件 → 1件だけ追加される
    const { fresh, duplicates } = partitionByAlreadyImported(
      [item],
      [item, item],
    );
    expect(fresh).toHaveLength(1);
    expect(duplicates).toHaveLength(1);
  });

  test("1件削除してから戻すと、削除した分だけ fresh になる", () => {
    const other = { ...item, amount: 500, category: "交通費", memo: null };
    // 既存には other だけが残っている（item は削除済み）
    const { fresh, duplicates } = partitionByAlreadyImported(
      [other],
      [item, other],
    );
    expect(fresh).toEqual([item]);
    expect(duplicates).toEqual([other]);
  });

  test("memo / tags の null と undefined は同じものとして扱う", () => {
    const existing = [{ ...item, memo: null, tags: null }];
    const incoming = [{ ...item, memo: undefined, tags: undefined }];
    const { fresh, duplicates } = partitionByAlreadyImported(
      existing,
      incoming,
    );
    expect(fresh).toEqual([]);
    expect(duplicates).toHaveLength(1);
  });

  test("金額や日付が違えば別の記録として fresh になる", () => {
    const { fresh, duplicates } = partitionByAlreadyImported(
      [item],
      [
        { ...item, amount: 1300 },
        { ...item, date: "2026-12-04" },
      ],
    );
    expect(fresh).toHaveLength(2);
    expect(duplicates).toEqual([]);
  });
});
