// Sentry（エラー監視）のサーバー側初期化。
// src/instrumentation.ts の register() から、Node.js ランタイムのときだけ
// 読み込まれる。
//
// DSN は環境変数から読む（SENTRY_DSN、なければ NEXT_PUBLIC_SENTRY_DSN）。
// 未設定のときは dsn が undefined になり、SDK は無効化されたまま
// アプリは通常どおり動く（エラー送信だけが行われない）。
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,

  // 環境タグ（Vercel の環境名を優先し、なければ NODE_ENV）
  environment:
    process.env.NEXT_PUBLIC_VERCEL_ENV ??
    process.env.VERCEL_ENV ??
    process.env.NODE_ENV,

  // トレーシングのサンプリング（本番は 10%、開発時は全件）
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,

  // 開発時のみ SDK のデバッグログを出す
  debug: false,
});
