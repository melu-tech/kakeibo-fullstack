// 効果音（効果音ラボの音源、静的版と同じ割り当て）
// 収入 = お金がジャラジャラ / 支出 = レジスターで精算 / エラー = コインが飛んでいく音 / 達成 = ファンファーレ
//
// 音量バランス（2026-12-02 フィードバック対応）:
// 音源ファイル自体のラウドネスを実測して揃えた
// （収入 -24.1 LUFS / 支出 -15.4 LUFS だったので、支出を -8.8dB、
//   ファンファーレを -3.8dB 下げて全て約 -24 LUFS に正規化済み）。
// その上で、再生のたびに「設定音量 × 種類ごとの補正」を
// その場で設定してから鳴らす。これにより設定画面の試聴と
// 実際の入力時の音量が必ず同じになる。
type SoundKind = "income" | "expense" | "error" | "fanfare";

const SOURCES: Record<SoundKind, string> = {
  income: "/coins-jarajara.mp3?v=2",
  expense: "/register-checkout.mp3?v=2",
  error: "/coin-flyaway.mp3?v=2",
  fanfare: "/fanfare.mp3?v=2",
};

// 種類ごとの微補正（ファイル正規化後の残差調整用。通常は 1）
const GAINS: Record<SoundKind, number> = {
  income: 1,
  expense: 1,
  error: 1,
  fanfare: 1,
};

let audios: Record<SoundKind, HTMLAudioElement> | null = null;
// 種類ごとの「本番再生した時刻」。unlock の復元処理が本番音を止めないための判定に使う
const lastRealPlayAt: Record<SoundKind, number> = {
  income: 0,
  expense: 0,
  error: 0,
  fanfare: 0,
};
let unlocked = false;
let config = { enabled: true, volume: 0.8 };

function effectiveVolume(kind: SoundKind): number {
  return Math.min(1, Math.max(0, config.volume * GAINS[kind]));
}

// 設定画面から効果音のオン/オフと音量を反映する
export function setSoundConfig(next: { enabled: boolean; volume: number }) {
  config = next;
  if (audios) {
    (Object.keys(audios) as SoundKind[]).forEach((kind) => {
      audios![kind].volume = effectiveVolume(kind);
    });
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
  const unlockStartedAt = Date.now();
  (Object.keys(a) as SoundKind[]).forEach((kind) => {
    const el = a[kind];
    el.muted = true;
    el.volume = 0;
    el.play()
      .then(() => {
        el.muted = false;
        el.volume = effectiveVolume(kind);
        // unlock 開始後に本番再生が始まっていたら、その音は止めない
        // （復元側の pause が本番音を途中で切って「試聴と音量・鳴り方が違う」
        //   原因になっていたためのガード）
        if (lastRealPlayAt[kind] < unlockStartedAt) {
          el.pause();
          el.currentTime = 0;
        }
      })
      .catch(() => {
        el.muted = false;
        el.volume = effectiveVolume(kind);
      });
  });
}

export function playSound(kind: SoundKind) {
  if (!config.enabled) return;
  const a = ensure();
  if (!a) return;
  const el = a[kind];
  try {
    lastRealPlayAt[kind] = Date.now();
    // 再生直前に必ず現在の設定音量を反映する（試聴と本番で音量を一致させる）
    el.muted = false;
    el.volume = effectiveVolume(kind);
    el.currentTime = 0;
    void el.play().catch(() => {});
  } catch {
    // 再生できない環境では何もしない
  }
}

// 設定画面の試聴専用：オン/オフ設定に関係なく、設定中の音量で鳴らす。
// 収入と支出を別々に試聴できるようにして、音量差をその場で確認できる。
export function previewSound(kind: SoundKind) {
  const a = ensure();
  if (!a) return;
  const el = a[kind];
  try {
    lastRealPlayAt[kind] = Date.now();
    el.muted = false;
    el.volume = effectiveVolume(kind);
    el.currentTime = 0;
    void el.play().catch(() => {});
  } catch {
    // 再生できない環境では何もしない
  }
}

// 達成時のファンファーレ（専用音源を再生）
export function playFanfare() {
  playSound("fanfare");
}
