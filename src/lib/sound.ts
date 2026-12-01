// 効果音（効果音ラボの音源、静的版と同じ割り当て）
// 収入 = お金がジャラジャラ / 支出 = レジスターで精算 / エラー = コインが飛んでいく音 / 達成 = ファンファーレ
type SoundKind = "income" | "expense" | "error" | "fanfare";

const SOURCES: Record<SoundKind, string> = {
  income: "/coins-jarajara.mp3",
  expense: "/register-checkout.mp3",
  error: "/coin-flyaway.mp3",
  fanfare: "/fanfare.mp3",
};

let audios: Record<SoundKind, HTMLAudioElement> | null = null;
let unlocked = false;
let config = { enabled: true, volume: 0.8 };

// 設定画面から効果音のオン/オフと音量を反映する
export function setSoundConfig(next: { enabled: boolean; volume: number }) {
  config = next;
  if (audios) {
    for (const a of Object.values(audios)) a.volume = next.volume;
  }
}

function ensure(): Record<SoundKind, HTMLAudioElement> | null {
  if (typeof window === "undefined") return null;
  if (!audios) {
    audios = {
      income: new Audio(SOURCES.income),
      expense: new Audio(SOURCES.expense),
      error: new Audio(SOURCES.error),
      fanfare: new Audio(SOURCES.fanfare),
    };
    for (const a of Object.values(audios)) {
      a.preload = "auto";
      a.volume = config.volume;
      a.load();
    }
  }
  return audios;
}

// ブラウザの自動再生制限を外すため、最初の操作で解放しておく。
// 解放のための再生は必ずミュート＋音量0で行う（音が鳴らないように）
export function unlockSounds() {
  const a = ensure();
  if (!a || unlocked) return;
  unlocked = true;
  for (const el of Object.values(a)) {
    el.muted = true;
    el.volume = 0;
    el.play()
      .then(() => {
        el.pause();
        el.currentTime = 0;
        el.muted = false;
        el.volume = config.volume;
      })
      .catch(() => {
        el.muted = false;
        el.volume = config.volume;
      });
  }
}

export function playSound(kind: SoundKind) {
  if (!config.enabled) return;
  const a = ensure();
  if (!a) return;
  const el = a[kind];
  try {
    el.currentTime = 0;
    void el.play().catch(() => {});
  } catch {
    // 再生できない環境では何もしない
  }
}

// 達成時のファンファーレ（専用音源を再生）
export function playFanfare() {
  if (!config.enabled) return;
  const a = ensure();
  if (!a) return;
  try {
    a.fanfare.currentTime = 0;
    void a.fanfare.play().catch(() => {});
  } catch {
    // 再生できない環境では何もしない
  }
}
