# 家計簿アプリ

## 概要

**グループ（家族）単位で管理できる家計簿アプリ**。[Void](https://void.cloud)（Vite ベース。React のページ）を
Cloudflare Workers で動かす。

- Google 認証（事前登録ユーザのみ利用可）
- グループ単位での支出管理、カテゴリ・タグ
- 月別のカテゴリ集計（円グラフ）、年間サマリ
- サブスクの登録と、毎日 0:05（JST）の Cron での自動計上
- 支出へのレシート画像の添付（R2）

## 技術スタック

- **フレームワーク**: Void（`void` / `@void/react`）。画面は `src/pages/`、API は `src/routes/api/`、Cron は `src/crons/`
- **DB**: Cloudflare D1 + Drizzle ORM（マイグレーションは `void deploy` が当てる）
- **画像**: Cloudflare R2（`account-book-receipts-apac`、バインディング `RECEIPTS_BUCKET`。公開ドメインは付けない）
- **認証**: better-auth + Google OAuth（セッションは暗号化した Cookie）
- **グラフ**: Recharts

## デプロイ設定

| 項目                      | 値                                                                               |
| ------------------------- | -------------------------------------------------------------------------------- |
| Root directory            | `apps/account-book`                                                              |
| Build command             | `npm run cf:build`                                                               |
| Deploy command            | `npm run cf:deploy`（`void deploy --platform cloudflare`）                       |
| Build variables           | `D1_DATABASE_ID`、`APP_HOSTNAME`                                                 |
| Secret                    | `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`（Terraform が入れる）                 |
| 平文の変数                | `ORIGIN`（`void.config.ts` の `cloudflare.vars`。`APP_HOSTNAME` から組み立てる） |
| Cron                      | `5 15 * * *`（UTC。0:05 JST）                                                    |
| Google のリダイレクト URI | `https://<APP_HOSTNAME>/api/auth/google/callback`                                |

セッションの署名鍵は `GOOGLE_CLIENT_SECRET` から作る。Client secret を作り直すと全員ログアウトになる。

## ローカル開発

このアプリはモノレポ [cloudflare-apps](../../README.md) の一部。**依存はリポジトリ直下でまとめて入れる**
（lockfile はルートに 1 つしかないため、このディレクトリで `npm ci` は通らない）。

```bash
# リポジトリ直下で
npm ci
```

以降はこのディレクトリで作業する。手元の値は `.env` に書く（`src/env.ts` を見て `GOOGLE_CLIENT_ID` と
`GOOGLE_CLIENT_SECRET`）。承認済みリダイレクト URI は `http://localhost:3000/api/auth/google/callback`。

```bash
npm run db:migrate:local   # ローカルの模擬 D1 にスキーマを入れる（初回）
npm run dev
```

## DB マイグレーション

スキーマ（`src/db/schema.ts`）を変えたら `npm run db:generate`（`void db generate`）で `src/db/migrations/` に出す。
本番 D1 への適用は `void deploy`（Workers Builds の Deploy command）が行う。

## テスト・検証

```bash
npm run lint && npm run format && npm run typecheck && npm test
D1_DATABASE_ID=00000000-0000-4000-8000-000000000000 APP_HOSTNAME=placeholder.example.com npm run cf:build
```

## セキュリティ設計

- ログインできるのは、メール確認済みで、`users` に事前登録されたアカウントだけ
- 画面は `src/middleware/auth.ts` が守る。未ログインの `/api/` は 401 の JSON、グループ未所属の画面は `/unauthorized`
- 書き込み（POST・PUT・PATCH・DELETE）は同じオリジンから来たものだけ通す
- データはグループ単位。記録を触るクエリは必ず `groupId` で絞る
