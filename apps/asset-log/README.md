# asset-log（資産ログ）

口座ごとの残高を毎月記録して、純資産と投資の含み益の推移を見る、自分専用の資産管理アプリ。
モバイルから月に 1 回入れることを前提にしている。

公開 URL: https://asset-log.a2ito.work （許可された Google アカウントのみログイン可）

## できること

- **口座** … 預金・証券・投資信託・年金/iDeCo・暗号資産・不動産・その他・ローン/負債。並び順を変えられる。
  使わなくなった口座は記録を残したまま入力画面から外せる
- **月の残高の入力** … 口座が一覧で並び、前の記録が初期値に入っている。変わったところだけ直して保存する。
  空欄にして保存すると、その口座のその月の記録を消す
- **積立** … 投資の口座に毎月の積立額と引き落とし口座を設定すると、入力画面の初期値が
  「前の評価額 + 積立額」「前の元本 + 積立額」になり、引き落とし口座からは積立額を引く。積立で動いた欄には印が付く
- **ホーム** … いまの純資産・前月からの増減・資産と負債・投資の元本と含み益、純資産の推移のグラフ、種別ごとの資産の配分
- **口座の詳細** … 評価額と元本の推移のグラフと、月ごとの記録

## 設計メモ

- **自分専用**。口座は持ち主（`user_id`）で絞り、残高は口座を通して絞る。他人の ID を送られても、見えない・変わらない・消えない
- **残高は月に 1 件**（`snapshots` の `account_id` と `month` で一意）。月は `2026-12` の文字列。「今月」は日本時間で決める。未来の月には入れられない
- **金額は円の整数**。外貨は扱わない。負債は残っている額を正の数で持ち、純資産を出すときに引く
- **積立は書き込まない**。Cron で毎月記録を足すのではなく、入力画面を開いたときに前の記録から計算する（`src/lib/prefill.ts`）。
  書き込みのタイミングと入力が食い違わず、積立額を変えても過去の記録は動かない。記録の無い月が挟まったら、経った月数ぶん積み立てる
- **引き落とし口座から引く**。銀行から投信へお金が移っただけで、純資産が増えたように見えないようにするため
- **推移は記録の無い月を引き継ぐ**（`src/lib/summary.ts`）。年金のように時々しか見ない口座でも、その月だけ落ちないように。
  使わなくなった口座は最後の記録の月までしか数えない
- **グラフはライブラリを使わず SVG で描く**（`src/components/line-chart.tsx`）。Worker のバンドルを軽くするため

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
├─ pages/        画面。index（ホーム）、months/[month]（残高の入力）、accounts（一覧・new・[id]・[id]/edit）
├─ routes/api/   better-auth の入口、ログイン開始、ログアウト
├─ middleware/   全リクエストのログイン確認と CSRF 対策（auth.ts）
├─ server/       認証、ガードの判定、画面へ渡す形（views.ts）
├─ db/           schema.ts・queries.ts・migrations/（void db generate の出力）
├─ components/   フォーム・グラフなどのクライアントコンポーネント
├─ lib/          純粋な関数（月・金額・入力の検証・積立の初期値・集計・グラフの目盛り）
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
が検知し、ビルドしてデプロイする。設定は [terraform/](../../terraform) が持つ。

| 項目              | 値                                      |
| ----------------- | --------------------------------------- |
| Root directory    | `apps/asset-log`                        |
| Build command     | `npm run cf:build`                      |
| Deploy command    | `npm run cf:deploy`                     |
| Git branch        | `main`                                  |
| Build watch paths | `apps/asset-log/*`、`package-lock.json` |
| Build variables   | `D1_DATABASE_ID`, `APP_HOSTNAME`        |

| リソース | 名前           | 管理                                                   |
| -------- | -------------- | ------------------------------------------------------ |
| Worker   | `asset-log`    | Terraform（Secret とビルドの設定、カスタムドメイン）   |
| D1       | `asset-log-db` | Terraform（入れ物）。スキーマは `void deploy` が当てる |

Worker の設定は `void.config.ts`。実 ID と公開ホスト名はリポジトリに含めず、これらの変数から読む。
読むのは `vite build`・`void deploy`・`void db ... --remote` のときだけで、手元の開発（`vite dev`）では
シェルに入っていても使わず、ローカルの値に固定する。
未設定のまま `cf:build` / `cf:deploy` を流すと、最初に止まる（`../../scripts/check-cf-env.mjs`）。

- **マイグレーションは `void deploy` が当てる**（コードを切り替える前）。適用の記録は `d1_migrations` 表。
  カラムやテーブルを消す変更は 2 回に分けて出す（expand / contract）。
- **workers.dev とプレビュー URL は使わない**（Google の許可リダイレクト URI に含められずログインできない）。
- `void.lock.json` は `vite build` / `vite dev` のたびに書き換わりうる。実 ID が入ったものをコミットしない。

ログインのセッションは暗号化した Cookie だけで持つ（better-auth のステートレス構成）。
ログインから 30 日で必ずログインし直しになる。

Secret（`AUTH_SECRET` / `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `ALLOWED_EMAILS`）は
Terraform が入れる（ルートの `terraform/`）。名前は `src/env.ts` に宣言してある。
