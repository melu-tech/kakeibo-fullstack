// Next.js の instrumentation ファイル規約。
// サーバー起動時に register() が一度だけ呼ばれ、ランタイムごとに
// Sentry の設定ファイルを読み込む。
import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

// Server Component / Route Handler / middleware で起きた
// サーバー側エラーを Sentry に送る
export const onRequestError = Sentry.captureRequestError;
