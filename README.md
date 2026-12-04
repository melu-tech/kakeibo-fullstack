# 家計管理アプリ（フルスタック版）

[![CI](https://github.com/melu-tech/kakeibo-fullstack/actions/workflows/ci.yml/badge.svg)](https://github.com/melu-tech/kakeibo-fullstack/actions/workflows/ci.yml)

収入と支出を記録し、月次サマリーとカテゴリ別の円グラフで家計を確認できる
Webサービスです。個人開発として、企画・設計・実装・公開・運用までを
一人で行っています。

**本番環境: https://kakeibo-fullstack.vercel.app**

ログインなしのゲストモードでも開いてすぐ使え、アカウントを作れば
どの端末からでも同じデータを扱えます。

## 機能

- 収支の記録・編集・削除（行内でのインライン編集、「今日も同じ内容で記録」のワンタップ複製）
- 月次サマリーとカテゴリ別ドーナツチャート（カテゴリはカスタム追加可）
- メモとは別のタグ付けと、検索・タグ・カテゴリによる一覧の絞り込み
- ゲストモード（記録は端末の localStorage に保存。ログイン後にアカウントへ取り込み可能）
- バックアップ（JSON）の書き出し・読み込み
- 記録時の効果音（Web Audio で再生し、収入・支出ごとに音量を調整可能）
- 利用規約（`/terms`）・プライバシーポリシー（`/privacy`）の公開
- アカウント削除（確認入力付き。記録もあわせて削除される）

## 技術スタック

| 領域 | 採用技術 |
|---|---|
| 言語 / フレームワーク | TypeScript / Next.js 16（App Router） |
| UI | React 19 / Tailwind CSS 4 |
| 認証 | Better Auth（セッションを DB に保存） |
| DB / ORM | Turso（libsql）/ Drizzle ORM（ローカル開発時は SQLite ファイルにフォールバック） |
| バリデーション | Zod |
| テスト / CI | Vitest（31件）/ GitHub Actions |
| エラー監視 | Sentry（`@sentry/nextjs`、DSN は環境変数で設定） |
| ホスティング | Vercel |

## 認証

- メールアドレス + パスワードで登録・ログインできます。メール認証（OTP）は
  行わず、登録したらそのまま利用を開始できます（経緯は「設計判断」参照）。
- ソーシャルログインは、環境変数に資格情報が設定されたプロバイダだけが
  有効になります（本番では Google / LINE）。
- セッションは30日間保持され、利用するたびに延長されます。

## アーキテクチャ

```
ブラウザ
  ├─ /login, /signup          … 認証フォーム
  ├─ /dashboard               … セッション確認後、記録の閲覧・操作
  ├─ /terms, /privacy         … 利用規約・プライバシーポリシー
  └─ fetch（要ログイン）
       ├─ /api/auth/[...all]   … Better Auth の Route Handler
       ├─ /api/transactions    … 取引の取得・作成
       ├─ /api/transactions/[id] … 取引の更新・削除
       └─ /api/summary         … 月次サマリー
                    │
              Drizzle ORM → Turso（libsql）
```

- 取引 API はすべてセッションを検証し、自分のレコードだけを対象にします
  （他人の ID を指定した場合は 404）。
- 入力は Zod スキーマで検証し、不正な入力は 400 を返します。

### API とテーブル

API は上の図の4系統（認証、取引の取得・作成、取引の更新・削除、月次
サマリー）です。DB スキーマは `src/db/schema.ts`、マイグレーションは
`drizzle/` にあります。主要テーブルは次のとおりです。

| テーブル | 役割 |
|---|---|
| `transactions` | 収支記録の本体（日付・金額・カテゴリ・メモ・タグ） |
| `user` / `session` / `account` / `verification` | Better Auth の認証用テーブル |
| `rate_limit` | レート制限のカウンタを永続化するテーブル |

## 設計判断

- **メール認証をやめた**: 以前は Resend 経由の認証コード方式でしたが、送信元
  ドメインの制限でほとんどの人にメールが届かず、登録の離脱原因になったため、
  登録後すぐ使える仕様に変えました。
- **アカウント復旧の手段を用意していない**: メール送信を廃止したため、
  パスワード再設定の経路がなく、パスワードを紛失したアカウントは復旧
  できません（記録も取り戻せません）。これは、メールがほとんどの人に
  届かなかった経緯を踏まえた意図的な判断で、独自ドメインとメール送信
  基盤の用意は現在の規模では見送っています。ソーシャルログインの
  アカウントは、プロバイダ側の認証で再ログインできます。
- **レート制限を DB に保存**: Better Auth の標準はメモリ保存ですが、
  サーバーレス環境ではインスタンスごとにカウンタが分かれて制限が効きません。
  `rate_limit` テーブルに永続化して共有しています。
- **ゲスト記録の取り込みは冪等に**: ログイン後の取り込みでは、内容
  （種別・金額・カテゴリ・メモ・タグ・日付）の一致件数を数える多重集合
  マッチで重複を判定し、同じ記録を二重に登録しません。取り込んだ分は
  端末側から削除されます。
- **効果音は Web Audio 経由**: iOS Safari では audio 要素の音量指定が
  効かないため、GainNode 経由の再生にして音量バーを反映させています。
- **ソーシャルログインの自動統合を制限**: 未検証メールの既存アカウントへ
  ソーシャルアカウントが暗黙に統合されないよう、Better Auth の
  `requireLocalEmailVerified` を明示的に有効にしています。

## テストと CI

自動テスト31件（Vitest）が、次を守っています。

- ユーザー分離（他人の取引を取得・更新・削除できないこと）
- 認証のセキュリティ前提（レート制限が DB 保存で効き、上限超過で 429 になること等）
- バックアップ取り込みの検証と重複防止
- 月次サマリーの集計

GitHub Actions の CI（`.github/workflows/ci.yml`）が push / pull request の
たびに lint・型チェック・テストを実行します。

## ローカルでの動かし方

```bash
npm install
cp .env.example .env.local   # 値を設定（BETTER_AUTH_SECRET はランダムな文字列）
npm run db:push              # 初回のみ: テーブル作成
npm run dev                  # http://localhost:3000
```

主なコマンド: `npm run build`（本番ビルド）/ `npm test`（テスト）/
`npm run lint`（ESLint）/ `npm run db:generate`（マイグレーション生成）。
本番デプロイの手順は [DEPLOY.md](./docs/DEPLOY.md) を参照してください。

## ディレクトリ構成（主要部分）

```
src/
  app/          … 画面と API Route Handlers（terms / privacy を含む）
  components/   … ダッシュボード、認証フォーム、ドーナツチャート
  db/           … Drizzle スキーマと DB 接続
  lib/          … 認証設定、集計、ゲスト保存、取り込み、効果音、テスト
  instrumentation.ts / sentry.*.config.ts … Sentry の初期化
drizzle/        … マイグレーション SQL
```
