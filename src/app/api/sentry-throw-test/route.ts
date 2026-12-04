import { connection } from "next/server";

/**
 * 一時的な検証用エンドポイント（検証が終わったら削除すること）。
 *
 * あえて未処理の例外を投げ、Next.js の onRequestError
 * （src/instrumentation.ts の Sentry.captureRequestError）経由で
 * 捕捉されたときの Sentry イベントに、リクエスト情報や家計データが
 * 混入していないかを確認するために使う。
 * captureException で手動送信したイベントとは捕捉経路が違う点が要点。
 */
export async function GET() {
  // リクエスト時に必ず実行されるよう動的レンダリングを強制する
  await connection();
  throw new Error("Sentry throw test (unhandled) 2026-12-04");
}
