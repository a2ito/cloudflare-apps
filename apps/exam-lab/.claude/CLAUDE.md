# CLAUDE.md

資格試験の問題を試験・日程ごとに管理するアプリ「exam-lab」。[Void](https://void.cloud)（Vite ベース。React のページ）を
Cloudflare Workers で動かし、DB は D1 + Drizzle ORM、認証は better-auth + Google OAuth。
技術構成・セットアップ手順は `README.md` を読む。

このアプリは kcalog と同じ作りで、Void のアプリを書くときの約束（`apps/kcalog/.claude/CLAUDE.md` の
「Void のアプリを書くとき」）がそのまま当たる。ここには exam-lab 固有のことだけを書く。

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

ビルドとスモークテストは CI と同じ仮の環境変数で流す。

```bash
export APP_HOSTNAME=placeholder.example.com
npm run cf:build && ../../scripts/smoke-test.sh
```

## コードの約束

- **API の入り口で必ず `requireApiUser(c)` を呼ぶ**（`src/server/api.ts`）。グローバルミドルウェア
  （`src/middleware/auth.ts`）も見ているが、入り口ごとにもう一度確かめる。通すパスは `src/server/guard.ts`
- **画面は全て同期の描画で、データは `/api/*` から fetch で取る**（旧版のまま）。守りの本体は API 側
- **ログインできるのは `ALLOWED_EMAILS` のアカウントだけ**。判定は `src/server/auth.ts` が
  `src/lib/allowlist.ts` の `isSignInAllowed` で行う。メール未確認のアカウントは通さない
- **問題・試験・分類はユーザごとに分かれていない**。許可された全員で共有するデータなので、
  `user_id` で絞る作りにはなっていない
- `users.id` は Google の `sub`。users 行はログイン時（better-auth の `databaseHooks.session.create`）に
  だけ作り、id はセッションの追加項目 `uid` に載せる。毎リクエストで書き込まないため
- **API の応答に `created_by` などの内部の列を入れない**。drizzle の `select()` の行をそのまま返さず、列を選ぶ
- **D1 では `db.transaction()` が使えない**（`BEGIN` が弾かれる）。まとめて実行するなら `db.batch()`
- 新しい画面の `<form>` でログイン・ログアウトのように Cookie を書き換えるものは、素の `<form method="post">` で
  `src/routes/api/` へ送る
- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## テスト

- Vitest。拾うのは `src/**/*.test.ts(x)`。**`src/pages/`・`src/routes/`・`src/middleware/` には置かない**（ビルドが落ちる）
- 判定のような純粋関数は `src/lib/` に切り出してテストする（例: `allowlist.test.ts`）
- API は D1 を Miniflare で本物に起動して、handler を直接呼んで検証する（`src/api.test.ts`、`src/test/`）

## デプロイ設定

- Worker の設定は `void.config.ts`。`APP_HOSTNAME` は本番のビルド・デプロイのときだけ
  Build variables から読む。本番 D1 の ID は旧版と同じく `void.config.ts` に直書き（Build variables にしない。terraform の apply が先に要るため）。**`void.config.ts` と `src/db/schema.ts` はアプリのフォルダの外を import しない**
  （`src/server/void-config.test.ts` が確かめる）
- secret は `src/env.ts` に宣言する（値は Terraform）。平文の設定は `void.config.ts` の `cloudflare.vars`。ローカルは `.env`
- **`public/.assetsignore` に `.vite` を書かない**（`src/server/assets.test.ts` が確かめる）。Void は実行時に `/.vite/manifest.json` を読んで CSS と JS のタグを入れるので、外すと全ページの CSS と JS が消える
- マイグレーションは `void deploy` が当てる（`cf:deploy` に `db:migrate:remote` を入れない）

## スキーマ変更

- `src/db/schema.ts` を直し、`npm run db:generate` で生成する。
  `src/db/migrations/` の SQL とスナップショットは手で書かない
- 本番に当たる前に**消す変更は 2 回に分ける**（expand / contract）。消す SQL には先頭に `-- void:allow-destructive` が要る
- ローカル D1 へは `npm run db:migrate:local`
