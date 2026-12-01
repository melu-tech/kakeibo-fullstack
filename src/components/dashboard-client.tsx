"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { CategoryDonut } from "@/components/category-donut";
import { signOut } from "@/lib/auth-client";
import { playSound, unlockSounds } from "@/lib/sound";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/validation";

type Tx = {
  id: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  memo: string | null;
  date: string;
};

type Summary = {
  month: string;
  totalIncome: number;
  totalExpense: number;
  balance: number;
  count: number;
  byCategory: { category: string; type: "income" | "expense"; total: number }[];
};

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

const yen = (n: number) => `¥${n.toLocaleString()}`;

export function DashboardClient({
  userName,
  userEmail,
}: {
  userName: string;
  userEmail: string;
}) {
  const router = useRouter();
  const [month, setMonth] = useState(currentMonth);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 追加・編集フォーム
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(today);
  const [memo, setMemo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [burstId, setBurstId] = useState(0);

  const categories = useMemo(
    () => (type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES),
    [type],
  );

  const load = useCallback(async () => {
    try {
      const [txRes, sumRes] = await Promise.all([
        fetch(`/api/transactions?month=${month}`),
        fetch(`/api/summary?month=${month}`),
      ]);
      if (txRes.status === 401 || sumRes.status === 401) {
        router.push("/login");
        return;
      }
      if (!txRes.ok || !sumRes.ok) throw new Error("fetch failed");
      const txJson = await txRes.json();
      const sumJson = await sumRes.json();
      setTransactions(txJson.transactions);
      setSummary(sumJson);
    } catch {
      setError("データの取得に失敗しました");
    } finally {
      setLoading(false);
    }
  }, [month, router]);

  // 月が変わるたびにAPIから再取得する（外部システムとの同期なのでEffectが適切）
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // 最初の操作で効果音を再生可能にしておく（ブラウザの自動再生制限対策）
  useEffect(() => {
    const unlock = () => unlockSounds();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  function resetForm() {
    setEditingId(null);
    setAmount("");
    setMemo("");
    setDate(today());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amountNum = Number(amount);
    if (!Number.isInteger(amountNum) || amountNum <= 0) {
      playSound("error");
      setError("金額は1円以上の整数で入力してください");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const body = {
        type,
        amount: amountNum,
        category,
        memo: memo.trim() === "" ? null : memo.trim(),
        date,
      };
      const res = await fetch(
        editingId ? `/api/transactions/${editingId}` : "/api/transactions",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "保存に失敗しました");
      }
      // 登録成功：効果音＋コインエフェクト
      playSound(type);
      setBurstId((n) => n + 1);
      // 登録した取引の月へ表示を合わせる
      setMonth(date.slice(0, 7));
      resetForm();
      await load();
    } catch (err) {
      playSound("error");
      setError(err instanceof Error ? err.message : "保存に失敗しました");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("この記録を削除しますか？")) return;
    const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (editingId === id) resetForm();
      await load();
    } else {
      setError("削除に失敗しました");
    }
  }

  function startEdit(tx: Tx) {
    setEditingId(tx.id);
    setType(tx.type);
    setAmount(String(tx.amount));
    setCategory(tx.category);
    setDate(tx.date);
    setMemo(tx.memo ?? "");
  }

  async function handleSignOut() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  const expenseByCategory =
    summary?.byCategory
      .filter((c) => c.type === "expense")
      .map((c) => ({ category: c.category, total: c.total })) ?? [];

  const inputClass =
    "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900";

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">家計管理アプリ</h1>
          <p className="mt-0.5 text-xs text-neutral-500">
            {userName}（{userEmail}）
          </p>
        </div>
        <button
          onClick={handleSignOut}
          className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-sm text-neutral-700 hover:border-neutral-900 hover:bg-neutral-900 hover:text-white"
        >
          ログアウト
        </button>
      </header>

      <div className="mt-6 flex items-center gap-3">
        <label className="text-sm text-neutral-600">表示する月</label>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-sm"
        />
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {/* サマリー */}
      <section className="mt-6 grid grid-cols-3 gap-3">
        <div className="rounded-3xl bg-white p-4 shadow-sm">
          <p className="text-xs text-neutral-500">収入</p>
          <p className="mt-1 text-lg font-semibold text-emerald-600">
            {summary ? yen(summary.totalIncome) : "—"}
          </p>
        </div>
        <div className="rounded-3xl bg-white p-4 shadow-sm">
          <p className="text-xs text-neutral-500">支出</p>
          <p className="mt-1 text-lg font-semibold text-red-500">
            {summary ? yen(summary.totalExpense) : "—"}
          </p>
        </div>
        <div className="rounded-3xl bg-white p-4 shadow-sm">
          <p className="text-xs text-neutral-500">収支</p>
          <p className="mt-1 text-lg font-semibold">
            {summary ? yen(summary.balance) : "—"}
          </p>
        </div>
      </section>

      <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-medium text-neutral-700">
          支出のカテゴリ内訳
        </h2>
        <CategoryDonut data={expenseByCategory} />
      </section>

      {/* 追加・編集フォーム */}
      <section className="relative mt-4 rounded-3xl bg-white p-5 shadow-sm">
        {burstId > 0 && (
          <div
            key={burstId}
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0"
            aria-hidden="true"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <span
                key={i}
                className="coin-particle"
                style={{
                  left: `${6 + i * 7.6}%`,
                  animationDelay: `${(i % 5) * 0.05}s`,
                }}
              />
            ))}
          </div>
        )}
        <h2 className="text-sm font-medium text-neutral-700">
          {editingId ? "記録を編集" : "記録を追加"}
        </h2>
        <form
          onSubmit={handleSubmit}
          className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3"
        >
          <label className="block">
            <span className="mb-1 block text-xs text-neutral-500">種別</span>
            <select
              className={inputClass}
              value={type}
              onChange={(e) => {
                const next = e.target.value as "income" | "expense";
                setType(next);
                setCategory(
                  next === "expense"
                    ? EXPENSE_CATEGORIES[0]
                    : INCOME_CATEGORIES[0],
                );
              }}
            >
              <option value="expense">支出</option>
              <option value="income">収入</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-neutral-500">金額（円）</span>
            <input
              className={inputClass}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              placeholder="1000"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-neutral-500">カテゴリ</span>
            <select
              className={inputClass}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-neutral-500">日付</span>
            <input
              className={inputClass}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>
          <label className="col-span-2 block sm:col-span-2">
            <span className="mb-1 block text-xs text-neutral-500">メモ（任意）</span>
            <input
              className={inputClass}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              maxLength={200}
              placeholder="スーパーで買い物 など"
            />
          </label>
          <div className="col-span-2 flex gap-2 sm:col-span-3">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-neutral-900 px-6 py-2 text-sm font-medium text-white hover:bg-neutral-600 disabled:opacity-50"
            >
              {submitting ? "保存中…" : editingId ? "更新する" : "追加する"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-full border border-neutral-300 px-6 py-2 text-sm hover:bg-neutral-100"
              >
                キャンセル
              </button>
            )}
          </div>
        </form>
      </section>

      {/* 一覧 */}
      <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="text-sm font-medium text-neutral-700">
          {month} の記録（{transactions.length}件）
        </h2>
        {loading ? (
          <p className="mt-4 text-sm text-neutral-400">読み込み中…</p>
        ) : transactions.length === 0 ? (
          <p className="mt-4 text-sm text-neutral-400">
            この月の記録はまだありません
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-100">
            {transactions.map((tx) => (
              <li key={tx.id} className="flex items-center gap-3 py-3">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs ${
                    tx.type === "income"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-red-50 text-red-600"
                  }`}
                >
                  {tx.type === "income" ? "収入" : "支出"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {tx.category}
                    {tx.memo && (
                      <span className="ml-2 font-normal text-neutral-500">
                        {tx.memo}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-neutral-400">{tx.date}</p>
                </div>
                <span
                  className={`text-sm font-semibold ${
                    tx.type === "income" ? "text-emerald-600" : "text-neutral-900"
                  }`}
                >
                  {tx.type === "income" ? "+" : "-"}
                  {yen(tx.amount)}
                </span>
                <button
                  onClick={() => startEdit(tx)}
                  className="text-xs text-neutral-500 underline hover:text-neutral-900"
                >
                  編集
                </button>
                <button
                  onClick={() => handleDelete(tx.id)}
                  className="text-xs text-red-500 underline hover:text-red-700"
                >
                  削除
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
