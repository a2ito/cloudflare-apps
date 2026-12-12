# CLAUDE.md

家計簿アプリ「account-book」。[Void](https://void.cloud)（Vite ベース。React のページ）を Cloudflare Workers で動かし、
DB は D1 + Drizzle ORM、認証は better-auth + Google OAuth。Worker の設定は `void.config.ts`。
画面は `src/pages/`（クライアントから `/api/` を fetch する）、API は `src/routes/api/`、Cron は `src/crons/`。
技術構成・セットアップ手順は `README.md` を読む。

このファイルには、毎回思い出してほしい約束だけを書く。

置き場所がアプリ直下ではなく `.claude/` なのは、直下の `CLAUDE.md` を
旧構成の Next.js が自動生成していたため `.gitignore` で無視しているから。

## PR の出し方

- **下書きにしない**。最初から Ready で作る
- **ラベルを必ず付ける**
  - 種別（1 つだけ）: `feature`
  - サブ種別（1 つだけ・該当すれば）: `bugfix` / `refactoring`
  - `ai-assisted` は必ず。人がコードを手で直していなければ `ai-generated` も
  - 脆弱性対応のパッケージ更新は `security-dependency-update`
- コミットメッセージ・PR・コード内のコメントは日本語で書く
- 表題は「何をしたか」、本文は「なぜそうしたか」を書く

## push する前に通すもの

```bash
# 依存はリポジトリ直下で入れる（lockfile はルートに 1 つ）
npm ci

# 以降はこのディレクトリで。typecheck は void prepare で型（.void/）を作ってから走る
npm run lint && npm run format && npm run typecheck && npm test
```

## コードの約束

- **データは家族（グループ）単位**。支出・カテゴリ・タグ・サブスクを読む・書く・消すクエリは、
  必ず `groupId` を条件に入れる。ID だけで引くと、別のグループのデータを触れてしまう
- **API の入口は `src/server/api.ts` の `authorize(c)`**。ログイン中のユーザと
  所属グループを解決し、失敗時は 401 / 403 の `response` を返す。認証なしの API を足さない
  （以前、集計 API が認証なしで全グループの合計を返していた）。ミドルウェアが未ログインの `/api/` を 401 で返すが、
  ハンドラでも確かめる（`requireUserId` は `!== undefined` のときミドルウェアの結果をそのまま使う）
- **ログインは better-auth**（`src/server/auth.ts`）。セッションは暗号化した Cookie に載せ、
  中身を読むときは必ず `getSessionUser(headers)` を通す（返すのは `users.id`）
  - ログインできるのは、メール確認済みで、事前登録済みの `users` にいるアカウントだけ
    （`databaseHooks.user.create.before` で弾く。判定は `src/lib/signIn.ts` の `resolveSignInUid`）
  - 署名の鍵は `GOOGLE_CLIENT_SECRET` から作る。作り直すと全員ログアウトになる
  - Google のリダイレクト URI は `/api/auth/google/callback`（`src/routes/api/auth/google/callback.ts` が better-auth の callback に中継）
  - ログイン・ログアウトは素の `<form method="post">` で `/api/login/google`・`/api/logout` へ送る
- **画面の保護は `src/middleware/auth.ts`、通すパスは `src/server/guard.ts`**。新しい画面は既定で守られる。
  `/api/` 全体は通さない。書き込みは `Origin` が自分のオリジンのものだけ通す
- 画面（`src/pages/*.tsx`）はブラウザから `/api/` を fetch する作り。loader は使っていない。
  loader を足すなら、戻り値に `userId` などの持ち主の id を入れない（画面に要る列だけ返す）
- `src/pages/`・`src/routes/`・`src/middleware/`・`src/crons/` に置いたファイルはすべて画面・ルート等として読まれる。テストを置かない
- **`void.config.ts` と `src/db/schema.ts` はアプリのフォルダの外を import しない**（`src/server/void-config.test.ts` が見張る）
- **`public/.assetsignore` に `.vite` を書かない**（`src/server/assets.test.ts` が見張る）
- **Cron（`src/crons/subscriptions.ts`）** は毎日 0:05 JST にサブスクを計上する。ローカルでは `/__void/scheduled` がログインのガードに阻まれるので、`src/crons.test.ts` で確かめる
- **マイグレーション**: `void db generate` で作る。手で足した SQL（`0001_categories-values.sql`）は `meta/_journal.json` に載せてある
- **金額は円の整数**（`amount` は integer）。浮動小数で計算しない

- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない
