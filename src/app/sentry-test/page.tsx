"use client";

// Sentry 到達確認用テストページ。
// 確認が終わったらこのファイル（src/app/sentry-test/）ごと削除すること。
//
// ボタンを押すとクライアント側から Sentry にテストエラーを送信する。
// 本番でエラーが Sentry ダッシュボードに届くかを確認するためだけのもの。
import * as Sentry from "@sentry/nextjs";
import { useState} from "react";

export default function SentryTestPage() {
const [sent, setSent] = useState(false);

const handleClick = () => {
Sentry.captureException(new Error("Sentry test error (client) 2026-12-04"));
setSent(true);
};

return (
<main>
<h1>Sentry 到達確認（テスト用）</h1>
<button type="button" onClick={handleClick}>
Sentryテストエラーを送信
</button>
{sent && <p>テストエラーを送信しました。Sentryダッシュボードで確認してください。</p>}
</main>
);
}
