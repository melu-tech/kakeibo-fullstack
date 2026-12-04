import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

// セキュリティヘッダー（全パス共通）。
// CSP はアプリの実挙動に合わせて絞っている:
// - script-src の 'unsafe-inline' は nonce 運用をしていない Next.js の
//   インラインスクリプトに必要（将来 nonce 化できれば外せる）。
// - style-src / font-src は layout.tsx が読み込む Google Fonts 用。
// - connect-src は同一オリジンの API と、ブラウザ側 Sentry SDK の
//   送信先（*.sentry.io 配下の ingest ホスト）のみ許可する。
//   認証 API は同一オリジンの Route Handler なので追加は不要で、
//   ソーシャルログインはトップレベル遷移のため CSP の対象外。
const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' data: blob:",
      "font-src 'self' data: https://fonts.gstatic.com",
      "connect-src 'self' https://*.sentry.io https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io",
      "media-src 'self'",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Sentry のビルド連携（ソースマップのアップロードなど）。
// org / project / authToken は環境変数（SENTRY_ORG / SENTRY_PROJECT /
// SENTRY_AUTH_TOKEN）から読まれる。未設定のときはアップロードが
// スキップされるだけで、ビルドとアプリの動作には影響しない。
export default withSentryConfig(nextConfig, {
  // CI 以外ではソースマップアップロード時のログを抑える
  silent: !process.env.CI,
  authToken: process.env.SENTRY_AUTH_TOKEN,
});
