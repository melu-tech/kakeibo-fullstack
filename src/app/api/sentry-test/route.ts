// Sentry 到達確認用テストエンドポイント。
// 確認が終わったらこのファイルごと削除すること。
//
// GET で Sentry にテストエラーを送信し、送信完了（flush）を待ってから
// 500 を返す。本番でエラーが Sentry ダッシュボードに届くかを確認するため
// だけのもの。
import * as Sentry from "@sentry/nextjs";
import { connection, NextResponse} from "next/server";

export async function GET() {
// ビルド時のプリレンダリングでは実行されず、リクエスト時にだけ動くようにする。
// Cache Components 有効時は route segment config の dynamic が使えないため
// connection() を使う。
await connection();

Sentry.captureException(new Error("Sentry test error (server) 2026-12-04"));
// サーバーレス環境ではレスポンス後にプロセスが止まることがあるため、
// 送信が完了するまで待つ
await Sentry.flush(2000);

return NextResponse.json(
{ ok: false, message: "Sentry test error sent (server)"},
{ status: 500},
);
}
