# DEPLOY — 家計管理アプリ フルスタック版 本番公開手順

対象: `kakeibo-fullstack`（Next.js 16 + Better Auth + Drizzle/libsql）
公開構成: **GitHub（ソース）→ Vercel（アプリ）+ Turso（DB）**

事前に必要なもの: GitHub アカウント `melu-tech` でログインできること。
Turso / Vercel のアカウントは GitHub ログインで新規作成する（手順内）。

---

## 手順A: GitHub リポジトリ作成とソースのアップロード

1. GitHub で新規リポジトリ **`kakeibo-fullstack`** をアカウント **melu-tech** の下に作成する
   （Public / Private どちらでも可。README 等の初期ファイルは作らない＝空のリポジトリにする）。
2. プロジェクトフォルダの中身をアップロードする（Web の「uploading an existing file」でも、
   git コマンドでも可）。

### アップロードするもの（全40ファイル）

ルート直下のファイル（12件）:

- `.env.example`
- `.gitignore`
- `AGENTS.md`
- `BUILD_REPORT.md`
- `DEPLOY.md`（このファイル）
- `README.md`
- `drizzle.config.ts`
- `eslint.config.mjs`
- `next.config.ts`
- `package.json`
- `package-lock.json`
- `tsconfig.json`

`drizzle/` フォルダ（3件）:

- `drizzle/0000_nosy_fixer.sql`
- `drizzle/meta/0000_snapshot.json`
- `drizzle/meta/_journal.json`

`public/` フォルダ（5件）:

- `public/file.svg` / `public/globe.svg` / `public/next.svg` / `public/vercel.svg` / `public/window.svg`

`src/` フォルダ（20件）:

- `src/app/layout.tsx` / `src/app/page.tsx` / `src/app/globals.css` / `src/app/favicon.ico`
- `src/app/login/page.tsx` / `src/app/signup/page.tsx` / `src/app/dashboard/page.tsx`
- `src/app/api/auth/[...all]/route.ts`
- `src/app/api/transactions/route.ts` / `src/app/api/transactions/[id]/route.ts`
- `src/app/api/summary/route.ts`
- `src/components/auth-form.tsx` / `src/components/category-donut.tsx` / `src/components/dashboard-client.tsx`
- `src/db/index.ts` / `src/db/schema.ts`
- `src/lib/auth.ts` / `src/lib/auth-client.ts` / `src/lib/session.ts` / `src/lib/validation.ts`

### アップロードしてはいけないもの（除外）

- `node_modules/`（依存パッケージ。Vercel が自動でインストールする）
- `.next/`（ビルド生成物）
- `local.db` / `local.db-journal`（ローカル開発用データベース）
- `.env.local` を含む `.env` / `.env.*` ファイル全般（**`.env.example` だけはアップロード可**）
  - 特に `.env.local` には本物の `BETTER_AUTH_SECRET` が入っているので絶対に上げない
- `next-env.d.ts`、`*.tsbuildinfo`（自動生成ファイル）
- `.vercel/`（あれば）

> `.gitignore` に上記が登録済みなので、git コマンドで push する場合は自動で除外される。
> Web アップロードの場合はこのリストと目視で照合すること。

---

## 手順B: Turso アカウントとデータベース作成

1. https://turso.tech にアクセスし、**GitHub アカウントでサインアップ/ログイン**する。
2. データベースを新規作成する:
   - データベース名: **`kakeibo`**
   - リージョン: **東京に最も近いもの**を選ぶ（表示名の例: Tokyo / Narita / `aws-ap-northeast-1` 等。
     選択肢に東京がなければ一番近いアジア太平洋リージョン）
3. 作成後、ダッシュボードで次の2つを取得して控える:
   - **データベースURL**: `libsql://kakeibo-<組織名>.turso.io` の形
   - **認証トークン（Auth Token）**: 「Create Token」等から発行した文字列
   - この2つは秘密情報。チャットや GitHub に貼らないこと（Vercel の環境変数にだけ入れる）。

---

## 手順C: Turso へのマイグレーション（テーブル作成）

アプリのテーブルは、生成済みマイグレーション
（`drizzle/0000_nosy_fixer.sql`）を Turso に適用して作る。

ターミナルで、リポジトリを clone したフォルダ内で実行する:

```bash
npm install
export TURSO_DATABASE_URL="libsql://kakeibo-<組織名>.turso.io"
export TURSO_AUTH_TOKEN="<手順Bで発行したトークン>"
npx drizzle-kit migrate
```

- ポイント: 環境変数 `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` が設定されていると、
  `drizzle.config.ts` が自動で Turso 向き（dialect: turso）に切り替わる。
  未設定だとローカルの `local.db` が対象になってしまうので、必ず設定してから実行する。
- 成功すると Turso 側に user / session / account / verification / transactions の
  5テーブルが作成される。
- 代替手段: Turso ダッシュボードの SQL コンソール（「SQL」タブ等）に
  `drizzle/0000_nosy_fixer.sql` の内容を貼って実行しても同じ結果になる。

---

## 手順D: Vercel へのデプロイ

1. https://vercel.com にアクセスし、**GitHub アカウントでサインアップ/ログイン**する。
2. 「Add New → Project」で、手順Aの GitHub リポジトリ **`kakeibo-fullstack`** を Import する。
   - Framework Preset は **Next.js**（自動検出されるはず）
   - Build / Install 設定はデフォルトのまま
3. デプロイ前に **Environment Variables** に次を登録する:

   | 変数名 | 値 |
   |---|---|
   | `TURSO_DATABASE_URL` | 手順BのデータベースURL |
   | `TURSO_AUTH_TOKEN` | 手順Bの認証トークン |
   | `BETTER_AUTH_SECRET` | **新規に生成したランダムな秘密**（下記参照） |
   | `BETTER_AUTH_URL` | 初回は未設定でよい（手順4で設定する） |

   - `BETTER_AUTH_SECRET` の生成方法: ターミナルで `openssl rand -base64 32` を実行し、
     出力された文字列を使う。パスワード生成ツール等で32文字以上のランダム文字列でも可。
     **ローカルの `.env.local` にある値を使い回さないこと。**
4. 「Deploy」を押して初回デプロイを実行する。完了すると公開URL
   （例: `https://kakeibo-fullstack.vercel.app`）が発行される。
5. 発行されたURLが分かったら、環境変数 **`BETTER_AUTH_URL`** にそのURLを正確に設定し
   （末尾のスラッシュなし）、**再デプロイ**する
   （Deployments タブ → 最新デプロイの「…」→ Redeploy）。
   - これを忘れるとログイン/新規登録が本番で正しく動かない。

---

## 手順E: 本番の動作確認

公開URLで次を確認する:

1. トップページが表示され、`/login`（ログインページ）が開ける
2. `/signup` からテスト用アカウントで**新規登録**できる
3. 登録後ダッシュボードが開き、テストの収支を1件追加できる
4. 一度ログアウトし、同じアカウントで再ログインできる
5. 追加した収支が Turso 側に保存されている（再ログイン後も残っている）こと

問題が起きた場合の確認ポイント:

- ログインだけ失敗する → `BETTER_AUTH_URL` が実際の公開URLと一致しているか、
  設定後に再デプロイしたか
- 画面は出るがデータ操作でエラー → `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` の
  設定ミス、または手順Cのマイグレーション未実施
- ビルド自体が失敗する → Vercel の Deploy ログを確認（ローカルでは
  `npm run build` 成功を確認済み）

---

## 補足: ローカル開発への影響

今回の本番対応で、ローカル開発の動きは変わらない。
`TURSO_DATABASE_URL` を設定しなければ、これまでどおり `local.db` を使う。
ローカルで Turso に繋いで試したいときだけ `.env.local` に Turso の2変数を追加する
（その場合ローカルと本番で同じDBを見るので注意）。
