# liftlog

目標を決めて、今日やるメニューの提案を受け、実際に挙げた重量と回数を残す筋トレ記録アプリ。

公開 URL: https://liftlog.a2ito.work （許可された Google アカウントのみログイン可）

## できること

- **目標** … 種目ごとに重量・回数・セット数と、1 回の上げ幅を決める
- **メニュー** … 種目をまとめたメニュー（A・B・C…）を作り、作った順に回す
- **今日のメニュー** … 前回の次のメニューを「今日はこれをやりましょう」と出す。
  予定の重量と回数が入っているので、できた回数に直して記録する。別のメニューにも切り替えられる
- **重量を上げる** … 全セットで目標回数に届いたら、次回の重量が上げ幅だけ増える
- **履歴** … やった日・メニュー・セットごとの重量と回数を振り返る。目標に届かなかったセットは赤で出す

## 設計メモ

- **重量はメニューではなく種目に持たせる**。スクワットを A と B の両方に入れたとき、
  どちらの日にやっても同じ重量から続けられるようにするため
- **次のメニューは「前回より後に作ったメニューのうち最初のもの。無ければ先頭」**
  （`src/lib/training.ts` の `nextMenu`）。前回のメニューを消しても、消えた位置の次から続く
- **重量を上げるのは、予定の重量以上で目標回数に届いたセットが目標のセット数ぶんあったとき**
  （`nextWeight`）。重量を下げてこなした日は据え置く。記録を保存したときに種目の重量を書き換える。
  記録を消しても重量は戻さないので、合わなければ目標の画面で直す
- **履歴には種目名・メニュー名を記録時の名前で写して残す**。種目やメニューを消しても履歴が読める
- **重量は 0.25kg 刻み**。1.25kg のプレートまで扱えれば足り、2 進数で割り切れるので足し続けても誤差が出ない。
  0kg は自重種目で使う。上げ幅 0 なら自動では上げない
- **記録は持ち主にしか見せない**。読む・変える・消すクエリはすべて `user_id` で絞る
- **やった日は日付の文字列で持つ**（`performed_on`、`2026-09-25`）。「今日」は日本時間で決める（`src/lib/date.ts`）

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
├─ pages/        画面（index・plan・history・login）。<パス>.server.ts（loader とアクション）と <パス>.tsx（同期の描画）
├─ routes/api/   better-auth の入口（auth）、ログイン開始（login/google）、ログアウト
├─ middleware/   全リクエストのログイン確認と CSRF 対策（auth.ts）
├─ server/       認証（auth.ts）、ガードの判定（guard.ts）、context のユーザ取得（session.ts）
├─ db/           schema.ts・queries.ts・migrations/（drizzle-kit の出力）
├─ components/   フォーム・削除ボタンなどのクライアントコンポーネント
├─ lib/          純粋な関数（training・workout-form・plan-input・date・allowlist など）
└─ env.ts        secret の宣言
public/          robots.txt（検索避け）、.assetsignore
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

Google OAuth の承認済みリダイレクト URI には以下を登録する。

- `http://localhost:3000/api/auth/callback/google`（ローカル）
- `https://<公開ホスト名>/api/auth/callback/google`（本番）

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

| 項目              | 値                                    |
| ----------------- | ------------------------------------- |
| Root directory    | `apps/liftlog`                        |
| Build command     | `npm run cf:build`                    |
| Deploy command    | `npm run cf:deploy`                   |
| Git branch        | `main`                                |
| Build watch paths | `apps/liftlog/*`、`package-lock.json` |
| Build variables   | `D1_DATABASE_ID`, `APP_HOSTNAME`      |

Worker の設定は `void.config.ts`。実 ID と公開ホスト名はリポジトリに含めず、これらの変数から読む。
読むのは `vite build`・`void deploy`・`void db ... --remote` のときだけで、手元の開発（`vite dev`）では
シェルに入っていても使わず、ローカルの値に固定する。
未設定のまま `cf:build` / `cf:deploy` を流すと、最初に止まる（`../../scripts/check-cf-env.mjs`）。

- **マイグレーションは `void deploy` が当てる**（コードを切り替える前。適用前に D1 の復元点を保存する）。
  適用の記録は旧版と同じ `d1_migrations` 表（`void.config.ts` の `migrations_table`）なので、
  wrangler（cf）で当ててきた本番の D1 に続きから当たる。適用からデプロイ完了までの数分間は
  「新しいスキーマ + 古いコード」が同時に存在するため、カラムやテーブルを消す変更は
  2 回に分けて出す（expand / contract）。
- **workers.dev とプレビュー URL は使わない**（Google の許可リダイレクト URI に含められずログインできない）。
  `void deploy` は新しい版に流量を回す前に `/__void/ready` を確かめる。workers.dev が無いので、
  `routes` の最初のカスタムドメイン経由で確かめ、確かめられなければ前の版に戻す。
  `deploy.cloudflare.mode: "atomic"` は使わない。
- Build command（`cf:build`）は CI のビルドとスモークテストでも使うので、ビルドするままにしてある。
  Workers Builds では `void deploy` も中でビルドするので、ビルドは 2 回走る。
- `void.lock.json` は `vite build` / `vite dev` のたびに書き換わりうる。実 ID が入ったものをコミットしない。

ログインのセッションは暗号化した Cookie だけで持つ（better-auth のステートレス構成。サーバ側に
セッションの表は無い）。使っていても延びず、ログインから 30 日で必ずログインし直しになる。

Secret（`AUTH_SECRET` / `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `ALLOWED_EMAILS`）は
Terraform が入れる（ルートの `terraform/`）。名前は `src/env.ts` に宣言してある（`void deploy` は
宣言した secret が Worker に無いと止まる）。平文の設定 `BETTER_AUTH_URL` は `void.config.ts` の
`cloudflare.vars`。同じ名前を `env.ts` と `vars` の両方に置くとデプロイで弾かれる。
