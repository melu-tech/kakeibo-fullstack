/**
 * バックアップJSONの取り込みバリデーション。
 * 取り込みファイルは外部入力のため、既存の取引作成スキーマ
 * （src/lib/validation.ts の transactionCreateSchema）で1件ずつ検証する。
 * 余計なキー（バックアップに含まれる id / userId / createdAt 等）は
 * zod の既定動作で除去される。
 */
import {
  transactionCreateSchema,
  type TransactionCreateInput,
} from "./validation";

/** 1件分の取り込みデータを検証する。通れば正規化済みデータ、ダメなら null。 */
export function validateImportItem(item: unknown): TransactionCreateInput | null {
  const parsed = transactionCreateSchema.safeParse(item);
  return parsed.success ? parsed.data : null;
}

/** 取り込みファイル全体を検証し、有効な件だけを返す（無効な件は除外）。 */
export function parseImportItems(value: unknown): TransactionCreateInput[] {
  if (!Array.isArray(value)) return [];
  const valid: TransactionCreateInput[] = [];
  for (const item of value) {
    const parsed = validateImportItem(item);
    if (parsed) valid.push(parsed);
  }
  return valid;
}

/** 取り込みの同一性判定に使う「内容」部分（id 等の識別子は含めない）。 */
export type ImportContent = {
  type: "income" | "expense";
  amount: number;
  category: string;
  memo?: string | null;
  tags?: string | null;
  date: string;
};

function importContentKey(item: ImportContent): string {
  // memo / tags の null と未設定（undefined）は同じものとして扱う
  return JSON.stringify([
    item.type,
    item.amount,
    item.category,
    item.memo ?? "",
    item.tags ?? "",
    item.date,
  ]);
}

/**
 * 既存レコードと内容が一致する分を、取り込み対象から振り分ける
 * （多重集合マッチによる再取り込みの重複防止）。
 *
 * - 同じバックアップを2回取り込んでも、2回目は全件 duplicates になり
 *   重複登録されない。
 * - 内容が同じ正当な複数記録（例: 同日の同じ交通費2件）は、既存件数を
 *   超えた分だけ fresh として追加される。
 * - 1件削除してからバックアップで戻すと、削除した分だけが fresh に
 *   なり、ちょうど復元できる。
 *
 * 割り切り: 「既にある内容と完全に同じ記録を、あえて新規として追加
 * したい」ケースは duplicates 側に倒れる（バックアップ取り込みは
 * 復元用途が主であり、冪等であることを優先する）。
 */
export function partitionByAlreadyImported<T extends ImportContent>(
  existing: readonly ImportContent[],
  items: readonly T[],
): { fresh: T[]; duplicates: T[] } {
  const counts = new Map<string, number>();
  for (const row of existing) {
    const key = importContentKey(row);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const fresh: T[] = [];
  const duplicates: T[] = [];
  for (const item of items) {
    const key = importContentKey(item);
    const remaining = counts.get(key) ?? 0;
    if (remaining > 0) {
      counts.set(key, remaining - 1);
      duplicates.push(item);
    } else {
      fresh.push(item);
    }
  }
  return { fresh, duplicates };
}
