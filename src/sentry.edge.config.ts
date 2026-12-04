// Sentry（エラー監視）の Edge ランタイム側初期化。
// src/instrumentation.ts の register() から、Edge ランタイムのときだけ
// 読み込まれる。DSN の扱いはサーバー側と同じ（未設定なら無効）。
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,

  environment:
    process.env.NEXT_PUBLIC_VERCEL_ENV ??
    process.env.VERCEL_ENV ??
    process.env.NODE_ENV,

  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,

  debug: false,
});
