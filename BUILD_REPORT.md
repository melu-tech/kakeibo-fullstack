# BUILD REPORT — 家計管理アプリ フルスタック化 フェーズ1

作成: 2026-12-01
場所: `~/workspace/projects/kakeibo-fullstack/`

## 作ったもの

- **Next.js 16.4.6（App Router / src-dir / Turbopack）+ React 19.3 + TypeScript + Tailwind CSS 4** の新規プロジェクト
- **認証**: Better Auth 1.7.29（メール+パスワード）を Drizzle アダプタ経由で統合。
  フォールバックは**使わず**、正規構成で動作した。ログイン/新規登録画面、セッションによる
  ダッシュボード保護、ログアウトまで実装
- **DB**: Drizzle ORM 0.45.4 + libsql/SQLite（`local.db`）。
  Better Auth 用4テーブル（user/session/account/verification）+ transactions テーブル。
  `drizzle-kit generate` でマイグレーションSQL（`drizzle/0000_nosy_fixer.sql`）も生成済み
- **API（Route Handlers・全て要セッション・自分のレコードのみ）**
  - `GET /api/transactions?month=YYYY-MM` / `POST /api/transactions`
  - `PUT /api/transactions/[id]` / `DELETE /api/transactions/[id]`
  - `GET /api/summary?month=YYYY-MM`（収入・支出・収支合計 + カテゴリ別合計）
  - 入力検証は Zod（金額は正の整数、日付は YYYY-MM-DD など）
- **UI（日本語）**: ログイン / 新規登録 / ダッシュボード
  （月切替、収入・支出・収支カード、支出カテゴリ別SVGドーナツ、追加・編集・削除フォーム付き一覧）。
  旧アプリの Apple 風ミニマルデザインに寄せた白基調のカードUI

## 検証したこと（実際の実行結果）

1. `npm install` 成功（create-next-app + drizzle-orm / @libsql/client / better-auth / zod / drizzle-kit）
2. `npx drizzle-kit generate` → 5テーブルのマイグレーション生成成功。
   `npx drizzle-kit push` → `local.db` にテーブル作成成功
3. `npm run build` 成功（初回は Next 16 の Cache Components 仕様で /dashboard の
   プリレンダリングがエラー → セッション確認を `<Suspense>` 内に移して解消。再ビルドで全ルート生成成功）
4. 開発サーバー + curl による実フロー検証（2026-12-01 17:51 JST 頃）
   - 未認証 `GET /api/transactions` → **401** `{"error":"ログインが必要です"}`
   - サインアップ（test@example.com）→ **200**、ユーザー作成を確認
   - 取引作成（支出 ¥1,200 食費 / 収入 ¥7,420 バイト）→ **201** で両件作成
   - 一覧取得 → 自分の2件のみ返却 **200**
   - サマリー → `totalIncome 7420 / totalExpense 1200 / balance 6220` とカテゴリ別合計が正しく返却
   - PUT で金額 1200→1500 に更新成功 **200**
   - 不正入力（金額 -5）→ **400** Zod のエラーメッセージ返却
   - 第2ユーザーを作り、他人の取引へ PUT → **404**（他人のレコードに触れないことを確認）、
     第2ユーザーの一覧は空
   - 新規クッキーでサインインし直し → **200**、一覧取得も **200**
   - DELETE で自分の取引を削除成功 **200**
   - 未認証で /dashboard を開くと /login へのリダイレクトが返ることを確認
     （Next 16 の Partial Prerendering のため、HTMLシェル+ストリーミングで
     リダイレクトが配信される形。API側は 401 で確実に保護）
5. `npm run lint` もエラーなし（React Compiler 系ルールに合わせ、ドーナツの
   offset 計算をイミュータブル化。データ取得 Effect には理由付きの
   eslint-disable コメントを1か所だけ使用）
6. 検証後、開発サーバーは停止済み

## フォールバックについて

- Better Auth の統合は一発で成功したため、代替の簡易セッション認証は実装していない。
- 唯一の仕様対応: Next 16 の Cache Components / Partial Prerendering に合わせ、
  /dashboard のセッション確認を Suspense 境界の内側に置いた。

## フェーズ2に残っていること

- 本番デプロイ（Vercel + Turso もしくは Neon/Supabase Postgres への dialect 切替）
  → ひろき側で Vercel と DB サービスのアカウント作成が必要
- GitHub への push（新規リポジトリ作成を含む）※フェーズ1では未実施
- 旧アプリとの機能パリティ: 記録の複製・クイック金額ボタン・Undo・JSONバックアップ
  （エクスポート/インポート）・ダークモード・連続記録日数表示などは未移植
- doda 自己PR のポートフォリオ説明を「フルスタック版」へ更新すること
  （デプロイURLが決まってから）
- テスト用に作成したローカルDB（`local.db` 内の test@example.com 等）は
  ローカル専用で、外部には一切送信していない

---

## フェーズ2準備（本番デプロイ準備）— 2026-12-01 実施

デプロイ自体・GitHub への push・外部サービスへの登録は**未実施**。
本番に上げられる状態にするためのコード/設定変更と手順書の作成のみを行った。

### 変更したもの

- **`src/db/index.ts`**: DB 接続先を環境変数で切り替え。
  `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` が設定されていれば Turso (libsql) に接続し、
  未設定なら従来どおり `file:local.db`（`DATABASE_URL` で上書き可）にフォールバックする。
- **`src/lib/auth.ts`**: Better Auth の `secret` / `baseURL` を環境変数
  （`BETTER_AUTH_SECRET` / `BETTER_AUTH_URL`）から読む形を明示。
  `BETTER_AUTH_URL` 未設定時は `http://localhost:3000` にフォールバックするため
  ローカル開発は従来どおり（秘密はコードに一切書いていない）。
- **`drizzle.config.ts`**: Turso の環境変数が設定されていれば dialect が
  `turso` に切り替わり、`drizzle-kit migrate` が Turso に対して実行できる。
  未設定なら従来どおりローカル SQLite 向け。
- **`.env.example`**: 本番用変数（`TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` /
  `BETTER_AUTH_SECRET` / `BETTER_AUTH_URL`）とローカル用変数を、日本語コメント付きの
  ダミー値で全面整備。
- **`.gitignore`**: `.env*` / `.env*.local` を除外しつつ `!.env.example` の例外を追加
  （従来は `.env.example` まで除外されていた）。`node_modules` / `.next` / `local.db`
  の除外は従来どおり含まれていることを確認。
- **`DEPLOY.md`（新規）**: ブラウザ操作者向けの本番手順書。
  GitHub リポジトリ `kakeibo-fullstack`（melu-tech）作成とアップロード対象40ファイル・
  除外パスの明記、Turso アカウント/DB `kakeibo`（東京近傍リージョン）作成と
  URL/トークン取得、環境変数を設定した上での `npx drizzle-kit migrate`、
  Vercel への Import と環境変数登録（`BETTER_AUTH_SECRET` はランダム生成、
  `BETTER_AUTH_URL` は初回デプロイURL確定後に設定して再デプロイ）、
  本番URLでの確認手順までを記載。

### 検証結果（変更後）

1. `npm run build` 成功（全ルート生成、TypeScript チェック通過）
2. 変更した TS ファイルに `npx eslint` → エラーなし
3. `npx drizzle-kit generate` をローカルモード／Turso モード（ダミー変数）の
   両方で実行 → どちらの config も正常に読み込まれ「No schema changes」
   （generate は DB に接続しないため安全に確認できた）
4. 開発サーバー + curl のスモークテスト（ローカルDBフォールバック経路）:
   - 未認証 `GET /api/transactions` → **401**
   - サインアップ（phase2-smoke-*@example.com）→ **200**
   - 取引作成（支出 ¥980 食費）→ **201**
   - 一覧取得 → 作成した1件のみ返却 **200**
   - サマリー → `totalExpense 980 / balance -980 / 食費 980` と正しく返却
   - 検証後、開発サーバーは停止済み

### フェーズ2の残作業（ひろき側の操作が必要）

- DEPLOY.md の手順実施: GitHub リポジトリ作成とアップロード、Turso / Vercel の
  アカウント作成（GitHub ログイン）、環境変数の登録、本番確認
- 旧アプリの未移植機能（複製・Undo・JSONバックアップ等）の移植は引き続き未着手
