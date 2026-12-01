// 効果音（効果音ラボの音源、静的版と同じ割り当て）
// 収入 = お金がジャラジャラ / 支出 = レジスターで精算 / エラー = コインが飛んでいく音
type SoundKind = "income" | "expense" | "error";

const SOURCES: Record<SoundKind, string> = {
  income: "/coins-jarajara.mp3",
  expense: "/register-checkout.mp3",
  error: "/coin-flyaway.mp3",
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
    };
    for (const a of Object.values(audios)) {
      a.preload = "auto";
      a.volume = config.volume;
      a.load();
    }
  }
  return audios;
}

// ブラウザの自動再生制限を外すため、最初の操作で無音再生して解放しておく
export function unlockSounds() {
  const a = ensure();
  if (!a || unlocked) return;
  unlocked = true;
  for (const el of Object.values(a)) {
    el.play()
      .then(() => {
        el.pause();
        el.currentTime = 0;
      })
      .catch(() => {});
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

// 達成時のファンファーレ（WebAudioで合成する短いアルペジオ）
let audioCtx: AudioContext | null = null;

export function playFanfare() {
  if (!config.enabled) return;
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    if (ctx.state === "suspended") void ctx.resume();
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.11;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.25 * config.volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  } catch {
    // 鳴らせない環境では何もしない
  }
}
