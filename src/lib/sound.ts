// 効果音（効果音ラボの音源、静的版と同じ割り当て）
// 収入 = お金がジャラジャラ / 支出 = レジスターで精算 / エラー = コインが飛んでいく音 / 達成 = ファンファーレ
//
// 音量バランス（2026-12-02 フィードバック対応）:
// 音源ファイル自体のラウドネスを実測して揃えた
// （収入 -24.1 LUFS / 支出 -15.4 LUFS だったので、支出を -8.8dB、
//   ファンファーレを -3.8dB 下げて全て約 -24 LUFS に正規化済み）。
//
// 再生方式（2026-12-02 追加対応）:
// iOS Safari では HTMLAudioElement の volume プロパティが効かない
// （端末の物理音量に固定される）ため、音量バーが反映されなかった。
// Web Audio API の GainNode 経由で再生することで、iOS でも
// バーの位置どおりに音量が上下するようにした。
// Web Audio が使えない環境では HTMLAudio にフォールバックする。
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

// 音量は収入と支出で別々に持つ（エラー音は支出、ファンファーレは収入に合わせる）
let config = {
  enabled: true,
  volumes: { income: 0.8, expense: 0.8 } as Record<SoundKind, number>,
};

function baseVolume(kind: SoundKind): number {
  if (kind === "income" || kind === "fanfare") return config.volumes.income;
  return config.volumes.expense;
}

function effectiveVolume(kind: SoundKind): number {
  return Math.min(1, Math.max(0, baseVolume(kind) * GAINS[kind]));
}

// 設定画面から効果音のオン/オフと音量を反映する
export function setSoundConfig(next: {
  enabled: boolean;
  incomeVolume: number;
  expenseVolume: number;
}) {
  config = {
    enabled: next.enabled,
    volumes: {
      income: next.incomeVolume,
      expense: next.expenseVolume,
      error: next.expenseVolume,
      fanfare: next.incomeVolume,
    },
  };
  // フォールバック用 Audio 要素にも反映しておく
  if (fallbackAudios) {
    (Object.keys(fallbackAudios) as SoundKind[]).forEach((kind) => {
      fallbackAudios![kind].volume = effectiveVolume(kind);
    });
  }
}

// ---- Web Audio 本体 ----
let ctx: AudioContext | null = null;
const buffers: Partial<Record<SoundKind, AudioBuffer>> = {};
const loading: Partial<Record<SoundKind, Promise<AudioBuffer | null>>> = {};

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

function decode(c: AudioContext, ab: ArrayBuffer): Promise<AudioBuffer> {
  // Safari の古い実装は Promise を返さないことがあるためコールバック形式も併用
  return new Promise<AudioBuffer>((resolve, reject) => {
    let settled = false;
    try {
      const p = c.decodeAudioData(
        ab,
        (buf) => {
          if (!settled) {
            settled = true;
            resolve(buf);
          }
        },
        (err) => {
          if (!settled) {
            settled = true;
            reject(err instanceof Error ? err : new Error("decode failed"));
          }
        },
      );
      if (p && typeof p.then === "function") {
        p.then(
          (buf) => {
            if (!settled) {
              settled = true;
              resolve(buf);
            }
          },
          (err) => {
            if (!settled) {
              settled = true;
              reject(err);
            }
          },
        );
      }
    } catch (e) {
      if (!settled) {
        settled = true;
        reject(e instanceof Error ? e : new Error("decode failed"));
      }
    }
  });
}

function loadBuffer(kind: SoundKind): Promise<AudioBuffer | null> {
  const c = ensureCtx();
  if (!c) return Promise.resolve(null);
  if (buffers[kind]) return Promise.resolve(buffers[kind]!);
  if (!loading[kind]) {
    loading[kind] = fetch(SOURCES[kind])
      .then((r) => {
        if (!r.ok) throw new Error(`fetch ${r.status}`);
        return r.arrayBuffer();
      })
      .then((ab) => decode(c, ab))
      .then((buf) => {
        buffers[kind] = buf;
        return buf;
      })
      .catch(() => {
        // 失敗をキャッシュすると二度と鳴らなくなるため、次回再試行できるよう消す
        delete loading[kind];
        return null;
      });
  }
  return loading[kind]!;
}

function playViaWebAudio(kind: SoundKind): boolean {
  const c = ensureCtx();
  if (!c) return false;
  // iOS では AudioContext が suspended のまま start() しても音が出ず、
  // 「再生できたつもり」になってしまう。running でない場合は
  // resume を試した上で、今回分はフォールバック再生に任せる。
  if (c.state !== "running") {
    void c.resume().catch(() => {});
    void loadBuffer(kind);
    return false;
  }
  const buf = buffers[kind];
  if (!buf) {
    // まだ読み込めていない場合は読み込みを開始し、今回分は
    // フォールバック再生に任せる（無音で終わらせない）
    void loadBuffer(kind);
    return false;
  }
  try {
    const src = c.createBufferSource();
    src.buffer = buf;
    const gain = c.createGain();
    // 再生のたびに現在の設定音量を GainNode に反映する（バー連動）
    gain.gain.value = effectiveVolume(kind);
    src.connect(gain);
    gain.connect(c.destination);
    src.start();
    return true;
  } catch {
    return false;
  }
}

// ---- HTMLAudio フォールバック（Web Audio が使えない環境用） ----
let fallbackAudios: Record<SoundKind, HTMLAudioElement> | null = null;

function ensureFallback(): Record<SoundKind, HTMLAudioElement> | null {
  if (typeof window === "undefined") return null;
  if (!fallbackAudios) {
    fallbackAudios = {
      income: new Audio(SOURCES.income),
      expense: new Audio(SOURCES.expense),
      error: new Audio(SOURCES.error),
      fanfare: new Audio(SOURCES.fanfare),
    };
    (Object.keys(fallbackAudios) as SoundKind[]).forEach((kind) => {
      const a = fallbackAudios![kind];
      a.preload = "auto";
      a.volume = effectiveVolume(kind);
      a.load();
    });
  }
  return fallbackAudios;
}

function playViaFallback(kind: SoundKind) {
  const a = ensureFallback();
  if (!a) return;
  const el = a[kind];
  try {
    el.muted = false;
    el.volume = effectiveVolume(kind);
    el.currentTime = 0;
    void el.play().catch(() => {});
  } catch {
    // 再生できない環境では何もしない
  }
}

function play(kind: SoundKind) {
  if (!playViaWebAudio(kind)) playViaFallback(kind);
}

// ブラウザの自動再生制限を外すため、最初の操作で AudioContext を
// 作って resume し、音源も先読みしておく
export function unlockSounds() {
  const c = ensureCtx();
  if (!c) {
    ensureFallback();
    return;
  }
  (Object.keys(SOURCES) as SoundKind[]).forEach((kind) => {
    void loadBuffer(kind);
  });
}

export function playSound(kind: SoundKind) {
  if (!config.enabled) return;
  play(kind);
}

// 設定画面の試聴専用：オン/オフ設定に関係なく、設定中の音量で鳴らす
export function previewSound(kind: SoundKind) {
  play(kind);
}

// 達成時のファンファーレ（専用音源を再生）
export function playFanfare() {
  playSound("fanfare");
}
