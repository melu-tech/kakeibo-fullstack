import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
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
