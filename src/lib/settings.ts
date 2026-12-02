// アプリ設定（静的版の設定画面と同等）：効果音・文字・背景デザイン
// 端末ローカルに保存する（アカウントには紐づけない）
export type BgTheme =
  | "standard"
  | "sakura"
  | "summer"
  | "autumn"
  | "winter"
  | "sora"
  | "yoru";
export type FontFamilyKey = "gothic" | "maru" | "mincho" | "tegaki" | "mono";

export type AppSettings = {
  soundEnabled: boolean;
  volume: number; // 0〜1（旧・共通音量。収入/支出を分けた後も移行用に残す）
  incomeVolume: number; // 0〜1（収入の音の音量）
  expenseVolume: number; // 0〜1（支出の音の音量）
  fontSize: number; // html の font-size (px)
  fontFamily: FontFamilyKey;
  bgTheme: BgTheme;
  hiddenNames: string[]; // チップから消したメモ名
  // ユーザーが追加したカテゴリ（端末ローカル保存。デフォルトカテゴリと合わせて使う）
  customExpenseCategories: string[];
  customIncomeCategories: string[];
};

export const DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  volume: 0.8,
  incomeVolume: 0.8,
  expenseVolume: 0.8,
  fontSize: 16,
  fontFamily: "tegaki",
  bgTheme: "standard",
  hiddenNames: [],
  customExpenseCategories: [],
  customIncomeCategories: [],
};

const KEY = "kakeibo-fullstack-settings-v1";

export function loadSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = {
      ...DEFAULT_SETTINGS,
      ...(JSON.parse(raw) as Partial<AppSettings>),
    };
    // 旧バージョンの設定には無い項目が undefined にならないよう配列を保証する
    if (!Array.isArray(parsed.customExpenseCategories))
      parsed.customExpenseCategories = [];
    if (!Array.isArray(parsed.customIncomeCategories))
      parsed.customIncomeCategories = [];
    if (!Array.isArray(parsed.hiddenNames)) parsed.hiddenNames = [];
    // 収入/支出の音量が無い旧設定は、共通音量を引き継ぐ
    if (typeof parsed.incomeVolume !== "number")
      parsed.incomeVolume = parsed.volume;
    if (typeof parsed.expenseVolume !== "number")
      parsed.expenseVolume = parsed.volume;
    return parsed;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: AppSettings) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // 保存できない環境では何もしない
  }
}

export const FONT_STACKS: Record<FontFamilyKey, string> = {
  gothic:
    '"Zen Kaku Gothic New", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", sans-serif',
  maru: '"Zen Maru Gothic", "Hiragino Maru Gothic ProN", "Hiragino Maru Gothic Pro", "Noto Sans JP", sans-serif',
  mincho:
    '"Shippori Mincho", "Hiragino Mincho ProN", "Hiragino Mincho Pro", "Yu Mincho", "Noto Serif JP", serif',
  tegaki: '"Klee One", "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif',
  mono: '"SF Mono", Menlo, Consolas, "Noto Sans Mono", monospace',
};

export const FONT_LABELS: Record<FontFamilyKey, string> = {
  gothic: "おしゃれゴシック",
  maru: "まるゴシック",
  mincho: "上品な明朝",
  tegaki: "てがき風",
  mono: "等幅",
};

export const BG_LABELS: Record<BgTheme, string> = {
  standard: "デフォルト",
  sakura: "春（さくら）",
  summer: "夏（うみ）",
  autumn: "秋（もみじ）",
  winter: "冬（ゆき）",
  sora: "そら",
  yoru: "よる",
};

export const BG_STYLES: Record<BgTheme, string | undefined> = {
  standard: undefined,
  sakura: "linear-gradient(180deg, #fff5f7 0%, #ffeef3 100%)",
  summer: "linear-gradient(180deg, #dcf6ff 0%, #aee6ff 60%, #8fd8ff 100%)",
  autumn: "linear-gradient(180deg, #fff8ec 0%, #ffe9c4 100%)",
  winter: "linear-gradient(180deg, #f2f8ff 0%, #dfeefc 100%)",
  sora: "linear-gradient(180deg, #d9ecff 0%, #b7d7ff 100%)",
  yoru: "#111827",
};
