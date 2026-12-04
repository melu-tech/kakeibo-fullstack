// Sentry（エラー監視）のクライアント側初期化。
// Next.js の instrumentation-client ファイル規約により、
// アプリが対話可能になる前に読み込まれる。
//
// DSN は公開用環境変数 NEXT_PUBLIC_SENTRY_DSN から読む。
// 未設定のときは SDK は無効化され、アプリは通常どおり動く。
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // 環境タグ（Vercel の環境名を優先し、なければ NODE_ENV）
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,

  // トレーシングのサンプリング（本番は 10%、開発時は全件）
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,

  debug: false,
});

// App Router の画面遷移をトレースに紐付ける
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
