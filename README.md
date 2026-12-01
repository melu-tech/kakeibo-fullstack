# 家計管理アプリ（フルスタック版）

静的サイトとして公開していた家計管理アプリを、2025年現在の標準的な構成で
フルスタック化したものです。ログインしたユーザーごとに収入・支出を
サーバー側のデータベースへ保存し、どの端末からでも同じデータが見られます。

## 技術スタック

| 領域 | 採用技術 |
|---|---|
| 言語 | TypeScript |
| フレームワーク | Next.js 16（App Router）— フロントとAPIを1つのプロジェクトで実装 |
| UI | React 19 / Tailwind CSS 4（Apple風のミニマルなデザイン） |
| ORM | Drizzle ORM |
| DB（ローカル） | SQLite（libsql / ローカルファイル `local.db`） |
| 認証 | Better Auth（メールアドレス + パスワード、セッションをDBに保存） |
| バリデーション | Zod（APIの入力検証） |

## アーキテクチャ

```
ブラウザ
  ├─ /login, /signup        … Better Auth クライアントで認証
  ├─ /dashboard             … Server Component でセッション確認 → Client Component で操作
  └─ fetch
       ├─ /api/auth/[...all] … Better Auth の Route Handler
       ├─ /api/transactions  … 取引の取得・作成（要ログイン）
       ├─ /api/transactions/[id] … 取引の更新・削除（要ログイン）
       └─ /api/summary       … 月次サマリー（要ログイン）
                    │
              Drizzle ORM → libsql/SQLite（本番は Turso / PostgreSQL へ移行可能）
```

- すべての取引APIはセッションを検証し、**自分のレコードだけ**を
  取得・更新・削除します（他人のIDを指定した場合は 404 を返します）。
- 金額や日付などの入力は Zod スキーマで検証し、不正な入力は 400 を返します。

## DBスキーマ（`src/db/schema.ts`）

### transactions（本体）
| カラム | 型 | 説明 |
|---|---|---|
| id | text (UUID) | 主キー |
| userId | text | 所有ユーザー（user.id への外部キー、削除時カスケード） |
| type | text | `'income'`（収入）または `'expense'`（支出） |
| amount | integer | 金額（円） |
| category | text | 食費・家賃・光熱費・通信費・交通費など／収入はバイト・給与など |
| memo | text (nullable) | メモ |
| date | text | 取引日 `YYYY-MM-DD` |
| createdAt / updatedAt | timestamp | 作成・更新日時 |

### 認証用テーブル（Better Auth 標準）
`user` / `session` / `account` / `verification` — Better Auth が管理します。
パスワードは Better Auth 側でハッシュ化されて `account.password` に保存されます。

> PostgreSQL 移行について: スキーマは SQLite 固有の型に依存しない形で
> 書いてあります。移行時は Drizzle の dialect を `postgresql` に変え、
> テーブル定義を `pgTable` に置き換え、`DATABASE_URL` を差し替えます。
> Turso（libsql のホスティング）へは接続文字列の変更だけで移行できます。

## API一覧

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| POST | `/api/auth/sign-up/email` | 新規登録（Better Auth） | 不要 |
| POST | `/api/auth/sign-in/email` | ログイン（Better Auth） | 不要 |
| POST | `/api/auth/sign-out` | ログアウト（Better Auth） | 要 |
| GET | `/api/transactions?month=YYYY-MM` | 自分の取引一覧（月絞り込み可） | 要 |
| POST | `/api/transactions` | 取引を作成 | 要 |
| PUT | `/api/transactions/[id]` | 自分の取引を更新 | 要 |
| DELETE | `/api/transactions/[id]` | 自分の取引を削除 | 要 |
| GET | `/api/summary?month=YYYY-MM` | 月次サマリー（収入/支出/収支、カテゴリ別合計） | 要 |

## ローカルでの動かし方

```bash
npm install

# 環境変数（.env.example をコピーして値を設定）
cp .env.example .env.local
# BETTER_AUTH_SECRET にはランダムな文字列（例: openssl rand -base64 32）を設定

# DBのテーブル作成（初回のみ）
npm run db:push
# マイグレーションファイルを生成する場合
npm run db:generate

npm run dev
# http://localhost:3000 を開く → /signup から登録して利用開始
```

## 本番デプロイの道筋（フェーズ2）

1. **アプリ本体**: [Vercel](https://vercel.com) にこのリポジトリを接続してデプロイ
   （Next.js の標準ホスティング）。環境変数 `BETTER_AUTH_SECRET` /
   `BETTER_AUTH_URL`（公開URL）/ `DATABASE_URL` を Vercel 側に設定する。
2. **データベース**: 次のどちらか
   - **Turso**（libsql のホスティング）: 現在の構成のまま `DATABASE_URL` を
     `libsql://...` に変えるだけで移行できる（変更が最小）。
   - **Neon / Supabase（PostgreSQL）**: Drizzle の dialect を PostgreSQL に
     切り替えて移行する（より一般的な本番構成）。
3. **ひろき側で必要なアカウント作成**（フェーズ2で実施）
   - GitHub（既存の `melu-tech` アカウントで可・新規リポジトリ作成）
   - Vercel アカウント（GitHub ログインで作成可）
   - Turso アカウント、または Neon / Supabase アカウント（DB用）

## ディレクトリ構成（主要部分）

```
src/
  app/
    login/ signup/ dashboard/   … 画面
    api/                          … Route Handlers（API）
  components/                     … ダッシュボード、認証フォーム、ドーナツチャート
  db/                             … Drizzle スキーマとDB接続
  lib/                            … Better Auth 設定、Zod スキーマ、セッション取得
drizzle/                          … 生成されたマイグレーションSQL
```
