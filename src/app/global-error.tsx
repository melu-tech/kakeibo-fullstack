"use client";

// ルートレイアウトを含む全体で起きたエラーの受け皿。
// エラーを Sentry に送ってから、Next.js 標準のエラー画面を表示する。
// （global-error はルートレイアウトを置き換えるため、
//   自前で html / body を描く必要がある）
import * as Sentry from "@sentry/nextjs";
import NextError from "next/error";
import { useEffect } from "react";

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="ja">
      <body>
        {/* App Router ではステータスコードが公開されないため 0 を渡し、
            汎用のエラーメッセージを表示する */}
        <NextError statusCode={0} />
      </body>
    </html>
  );
}
