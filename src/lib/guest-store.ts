// ゲストモード（ログインなし）の記録保存先。
// 開いてすぐ使えるように、記録は端末の localStorage に保存する。
// ログインは任意で、メニューからいつでもできる（端末に残った記録は
// ログイン後にアカウントへ取り込める）。
export type GuestTx = {
  id: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  memo: string | null;
  tags: string | null;
  date: string; // YYYY-MM-DD
};

export type GuestTxBody = {
  type: "income" | "expense";
  amount: number;
  category: string;
  memo: string | null;
  tags: string | null;
  date: string;
};

const KEY = "kakeibo-fullstack-guest-v1";

export function loadAllGuest(): GuestTx[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as GuestTx[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAllGuest(list: GuestTx[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // 保存できない環境では何もしない
  }
}

export function guestCount(): number {
  return loadAllGuest().length;
}

export function clearGuest() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // 何もしない
  }
}

export function guestListByMonth(month: string): GuestTx[] {
  return loadAllGuest()
    .filter((tx) => tx.date.startsWith(month))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function guestSummary(month: string) {
  const rows = guestListByMonth(month);
  let totalIncome = 0;
  let totalExpense = 0;
  const byMap = new Map<
    string,
    { category: string; type: "income" | "expense"; total: number }
  >();
  for (const tx of rows) {
    if (tx.type === "income") totalIncome += tx.amount;
    else totalExpense += tx.amount;
    const key = `${tx.type}:${tx.category}`;
    const cur = byMap.get(key) ?? {
      category: tx.category,
      type: tx.type,
      total: 0,
    };
    cur.total += tx.amount;
    byMap.set(key, cur);
  }
  return {
    month,
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    count: rows.length,
    byCategory: [...byMap.values()],
  };
}

export function guestCreate(body: GuestTxBody): GuestTx {
  const tx: GuestTx = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    ...body,
  };
  saveAllGuest([...loadAllGuest(), tx]);
  return tx;
}

export function guestUpdate(id: string, body: GuestTxBody): GuestTx | null {
  const list = loadAllGuest();
  const idx = list.findIndex((tx) => tx.id === id);
  if (idx < 0) return null;
  list[idx] = { ...list[idx], ...body };
  saveAllGuest(list);
  return list[idx];
}

export function guestDelete(id: string): boolean {
  const list = loadAllGuest();
  const next = list.filter((tx) => tx.id !== id);
  if (next.length === list.length) return false;
  saveAllGuest(next);
  return true;
}
