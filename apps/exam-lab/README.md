# Exam-Lab

[Void](https://void.cloud) + Cloudflare Workers + D1 を使った
**資格試験向けの問題管理・学習支援アプリ**です。

- 試験（資格）・試験日程を管理
- 問題を試験・日程単位で登録
- Google 認証（許可ユーザのみ利用可）
- 管理者向け UI を中心に設計

---

## 主な機能

### 認証

- Google 認証（better-auth。kcalog などと同じ認可コード方式）
- `ALLOWED_EMAILS` に載っているアカウントだけログインできる
- グローバルミドルウェア（`src/middleware/auth.ts`）が全リクエストのセッションを確かめる。
  未ログインなら画面はログイン画面（`/`）へ、API（`/api/*`）は 401 を返す。API は入り口でも
  `requireApiUser()` でもう一度確かめる
- 書き込み（POST・PUT・DELETE）は、自分のオリジンから来たものだけ通す（別オリジンは 403）
- ログインのセッションは暗号化した Cookie だけで持つ（better-auth のステートレス構成。サーバ側に
  セッションの表は無い）。使っていても延びず、ログインから 30 日で必ずログインし直しになる

Secret（`AUTH_SECRET`・`AUTH_GOOGLE_ID`・`AUTH_GOOGLE_SECRET`・`ALLOWED_EMAILS`）はリポジトリ直下の
[terraform/](../../terraform) で管理する。名前は `src/env.ts` に宣言してある（`void deploy` は
宣言した secret が Worker に無いと止まる）。平文の設定 `BETTER_AUTH_URL` は `void.config.ts` の
`cloudflare.vars`。同じ名前を `env.ts` と `vars` の両方に置くとデプロイで弾かれる。
Google の OAuth クライアントには、承認済みのリダイレクト URI として
`https://<ホスト名>/api/auth/callback/google`（ローカルは `http://localhost:3000/api/auth/callback/google`）を登録する。

### 問題管理

- 問題の登録 / 編集 / 削除
- 問題一覧・問題詳細表示
- 試験（資格）・試験日程と紐づけ

### 試験・日程管理

- 試験一覧管理（例：基本情報技術者試験）
- 試験日程（回次）管理（例：2025年 春期）
- 試験 → 日程 → 問題 の階層構造

### UI

- ダークモード対応
- 管理画面向けシンプル UI

---

## 技術構成

| 領域           | 採用技術                                                  |
| -------------- | --------------------------------------------------------- |
| フレームワーク | [Void](https://void.cloud)（Vite ベース。React のページ） |
| 実行環境       | Cloudflare Workers（`void deploy`）                       |
| DB             | Cloudflare D1 + Drizzle ORM                               |
| 認証           | better-auth + Google OAuth + 許可メールリスト             |
| UI             | Tailwind CSS v4（`@tailwindcss/vite`）                    |
| テスト         | Vitest + Miniflare（本物の D1 を起動して検証）            |

## ディレクトリ構成

```
src/
├─ pages/        画面。全て同期の描画で、データは /api/* から fetch で取る（旧版と同じ）。ログイン画面（index）だけ loader を持つ
├─ routes/api/   データの API（exams・categories・exam-sessions・questions）、better-auth の入口（auth）、ログイン開始・ログアウト
├─ middleware/   全リクエストのログイン確認と CSRF 対策（auth.ts）
├─ server/       認証（auth.ts）、ガードの判定（guard.ts）、API の共通処理（api.ts）、入力の検査
├─ db/           schema.ts・migrations/（drizzle-kit の出力）
├─ components/   ヘッダなど
├─ lib/          純粋な関数（allowlist など）
└─ env.ts        secret の宣言
public/          robots.txt（検索避け）、favicon、テーマ切り替えのアイコン（.assetsignore は置かない。Void が実行時に .vite/manifest.json を読むため）
```

## セットアップ

このアプリはモノレポ [cloudflare-apps](../../README.md) の一部。**依存はリポジトリ
直下でまとめて入れる**（lockfile はルートに 1 つしかないため、このディレクトリで
`npm ci` は通らない）。Node は 24.22 以上（`.node-version`）。

```bash
# リポジトリ直下で
npm ci

# 以降はこのディレクトリで

# 環境変数。Void は .env しか読まない（.dev.vars があると起動が止まる）。キーは src/env.ts
#   AUTH_SECRET         openssl rand -base64 32 で生成
#   AUTH_GOOGLE_ID      Google Cloud Console で発行
#   AUTH_GOOGLE_SECRET  同上
#   ALLOWED_EMAILS      ログインを許可するメールアドレス（カンマ区切り）
$EDITOR .env

# ローカル D1（.void/ の下）にマイグレーションを適用
npm run db:migrate:local

npm run dev
```

## よく使うコマンド

| コマンド                                | 用途                                                              |
| --------------------------------------- | ----------------------------------------------------------------- |
| `npm run dev`                           | 開発サーバ                                                        |
| `npm test`                              | テスト（Miniflare で D1 を起動）                                  |
| `npm run lint` / `typecheck` / `format` | 静的チェック（typecheck は `void prepare` で型を作ってから走る）  |
| `npm run db:generate`                   | スキーマ変更からマイグレーション SQL を生成（`void db generate`） |
| `npm run db:migrate:local`              | ローカル D1 にマイグレーションを適用                              |
| `npm run build` / `npm start`           | ビルドして Workers ランタイムでローカル確認                       |
| `npm run cf:deploy`                     | Cloudflare へデプロイ（本番の環境変数が要る）                     |

## デプロイ

main への push を Cloudflare の [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
が検知し、ビルドしてデプロイする。設定は [terraform/](../../terraform) が持つ。

| 項目              | 値                                     |
| ----------------- | -------------------------------------- |
| Root directory    | `apps/exam-lab`                        |
| Build command     | `npm run cf:build`                     |
| Deploy command    | `npm run cf:deploy`                    |
| Git branch        | `main`                                 |
| Build watch paths | `apps/exam-lab/*`、`package-lock.json` |
| Build variables   | `APP_HOSTNAME`                         |

Worker の設定は `void.config.ts`。公開ホスト名はリポジトリに含めず、Build variables の `APP_HOSTNAME` から読む。
本番 D1 の ID は旧版と同じく `void.config.ts` に直接書いている（秘密ではない。Build variables に足すと
Terraform の apply が先に要り、自動マージと噛み合わない）。`D1_DATABASE_ID` があればそちらを使う。
環境変数を読むのは `vite build`・`void deploy`・`void db ... --remote` のときだけで、手元の開発（`vite dev`）では
シェルに入っていても使わず、ローカルの値に固定する。
未設定のまま `cf:build` / `cf:deploy` を流すと、最初に止まる（`../../scripts/check-cf-env.mjs`）。

- **マイグレーションは `void deploy` が当てる**（コードを切り替える前。適用前に D1 の復元点を保存する）。
  適用の記録は旧版と同じ `d1_migrations` 表（`void.config.ts` の `migrations_table`）なので、
  wrangler（cf）で当ててきた本番の D1 に続きから当たる。適用からデプロイ完了までの数分間は
  「新しいスキーマ + 古いコード」が同時に存在するため、カラムやテーブルを消す変更は
  2 回に分けて出す（expand / contract）。
- `0002_drop_allowed_users.sql` は `DROP TABLE` を含み、本番では適用済み。Void は破壊的な SQL を止めるので
  先頭に `-- void:allow-destructive` を足してある（適用済みかどうかはファイル名で判定するので、当て直されない）。
- **workers.dev とプレビュー URL は使わない**（Google の許可リダイレクト URI に含められずログインできない）。
  `void deploy` は新しい版に流量を回す前に `/__void/ready` を確かめる。workers.dev が無いので、
  `routes` の最初のカスタムドメイン経由で確かめ、確かめられなければ前の版に戻す。
  `deploy.cloudflare.mode: "atomic"` は使わない。
- Build command（`cf:build`）は CI のビルドとスモークテストでも使うので、ビルドするままにしてある。
  Workers Builds では `void deploy` も中でビルドするので、ビルドは 2 回走る。
- `void.lock.json` は `vite build` / `vite dev` のたびに書き換わりうる。実 ID が入ったものをコミットしない。
