# flash-english

日本文を見て英文を瞬間的に口に出す「瞬間英作文」の練習帳。

公開 URL: https://flash-english.a2ito.work （許可された Google アカウントのみログイン可）

## できること

- **セット** … 文を教材の章などでまとめる。練習はセットごとにも、全セットまとめてもできる
- **登録** … 日本文・英文・メモ（任意）を 1 文ずつ入れる。スプレッドシートの 2 列を貼り付けて
  まとめて登録もできる（1 行に「日本文 タブ 英文」）
- **練習** … 日本文だけを出す → 英文を口に出す → 「答えを見る」で英文を確かめる → ○×を自分で付ける。
  ×の文は同じ練習の最後にもう一度出る。キーボードでは Space で答え、→ で○、← で×
- **読み上げ** … 答えを見ると英文を読み上げる（練習画面のスイッチでオフにできる）。🔊 か R キーでもう一度聞ける。
  セットの文一覧にも 🔊 がある

## 設計メモ

- **答え合わせは自己採点**。瞬間英作文は口に出す練習で、言い回しが違っても言えていれば○にしてよい。
  タイピングで照合すると表記ゆれで×になり、練習の妨げになるため
- **出題は苦手優先の簡易な間隔反復**（`src/lib/srs.ts`）。○が続くと次に出すまでの間隔を
  1 → 3 → 7 → 14 → 30 → 60 日と伸ばし、×で連続○を 0 に戻してその日のうちにまた出す。
  1 回の練習は 10 問で、期限を過ぎた文を×の多い順・期限の古い順に選び、足りなければ期限の近い文で埋める
- **出題の状態は文の行に持つ**（`due_on`・`streak`・○×の回数）。1 人で使うので、
  練習の履歴を別テーブルに残すほどの用途が無い
- **読み上げはブラウザの音声合成（Web Speech API）**（`src/lib/speech.ts`）。端末の中で完結し、料金も鍵も要らない。
  ネット経由の声だと英文が外部に送られるため、端末内の英語の声を優先して選ぶ。自動読み上げのオン・オフは
  場面で変えるものなので、DB ではなくブラウザ（localStorage）に持つ
- **データは持ち主にしか見せない**。セットも文も `user_id` で絞り、他人の ID を送られても読めず消えない
- **日付は文字列で持つ**（`2026-10-12`）。「今日」だけは Workers が UTC で動くため日本時間で決める
  （`src/lib/date.ts`）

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
├─ pages/        画面。<パス>.server.ts（loader とアクション）と <パス>.tsx（同期の描画）
├─ routes/api/   better-auth の入口（auth）、ログイン開始（login/google）、ログアウト
├─ middleware/   全リクエストのログイン確認と CSRF 対策（auth.ts）
├─ server/       認証（auth.ts）、ガードの判定（guard.ts）、context のユーザ取得（session.ts）
├─ db/           schema.ts・queries.ts・migrations/（drizzle-kit の出力）
├─ components/   フォームなどのクライアントコンポーネント
├─ lib/          純粋な関数（srs・bulk・date・input・allowlist など）
└─ env.ts        secret の宣言
public/          robots.txt（検索避け）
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
が検知し、ビルドしてデプロイする。Workers Builds の設定と Worker の Secret は
[terraform/](../../terraform) で管理している。

| 項目              | 値                                          |
| ----------------- | ------------------------------------------- |
| Root directory    | `apps/flash-english`                        |
| Build command     | `npm run cf:build`                          |
| Deploy command    | `npm run cf:deploy`                         |
| Git branch        | `main`                                      |
| Build watch paths | `apps/flash-english/*`、`package-lock.json` |
| Build variables   | `D1_DATABASE_ID`, `APP_HOSTNAME`            |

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

### 初回だけ手でやること

1. `npx cf d1 create --name flash-english-db` で D1 を作る
2. Google OAuth の承認済みリダイレクト URI に本番の URI を足す
3. `terraform/terraform.tfvars` に Secret（`AUTH_SECRET` など 4 つ）と Build variables
   （`D1_DATABASE_ID`・`APP_HOSTNAME`）の値を書き、`terraform/` で `make plan` → `make apply`
4. main に push すると Workers Builds がビルドしてデプロイする

ログインのセッションは暗号化した Cookie だけで持つ（better-auth のステートレス構成。サーバ側に
セッションの表は無い）。使っていても延びず、ログインから 30 日で必ずログインし直しになる。

Secret（`AUTH_SECRET` / `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `ALLOWED_EMAILS`）は
Terraform が入れる（ルートの `terraform/`）。名前は `src/env.ts` に宣言してある（`void deploy` は
宣言した secret が Worker に無いと止まる）。平文の設定 `BETTER_AUTH_URL` は `void.config.ts` の
`cloudflare.vars`。同じ名前を `env.ts` と `vars` の両方に置くとデプロイで弾かれる。
