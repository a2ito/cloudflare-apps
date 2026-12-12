# todo

優先度・締切・GitHub の組織/リポジトリ・添付・コメント付きで管理する、自分専用の todo アプリ。
モバイルから入れて見ることを前提にしている。

公開 URL: https://todo.a2ito.work （許可された Google アカウントのみログイン可）

## できること

- **追加・編集** … タイトル・優先度（高/中/低）・締切・GitHub・内容を入れる。タイトル以外は空でよい
  - 締切は「今日」「明日」「1 週間後」のボタンで 1 回で入れられる
  - GitHub は `組織`・`組織/リポジトリ`・GitHub の URL のどれでも入る（URL は組織/リポジトリに直す）。
    使ったことのあるものが候補に出る
- **添付** … 画像（JPEG・PNG・WebP・GIF）と PDF。1 件 10MB まで、一度に 5 件、1 つの todo に 20 件まで
- **コメント** … 経過のメモを時系列に残す。本文とコメントの URL はリンクになる
- **状態** … 未着手・進行中・完了。一覧の左の丸を押すと完了になる
- **一覧** … 未完了・完了・すべてで切り替え、GitHub の組織・リポジトリで絞り込む

## 設計メモ

- **自分専用**。todo は持ち主（`user_id`）で絞り、コメントと添付は todo を通して絞る。
  他人の ID を送られても、見えない・変わらない・消えない
- **並び順**: 進行中 → 未着手、その中で締切の近い順（締切なしは後ろ）→ 優先度 → 新しい順。
  完了は完了にした新しい順（`src/lib/sort.ts`）
- **締切は日付の文字列**（`due_on`、`2026-12-24`）。時刻までは要らないため。「今日」は日本時間で決める
- **GitHub は組織とリポジトリを別の列に持つ**（`github_owner`・`github_repo`）。組織だけの todo もあり、
  組織で絞るとその組織のどのリポジトリの todo も出るようにするため
- **本文は Markdown にしない**。文字のまま出し、URL だけリンクにする（HTML として解釈しないので、書いた内容でスクリプトが動かない）
- **添付は公開しない**。R2 に公開ドメインを付けず、`/api/attachments/[id]` がログインと持ち主を確かめてから返す。
  形式は送り手の申告ではなく中身の先頭のバイト列で決める（画像と言って HTML を置かれても、HTML として開かせない）
- **添付は R2 に置いてから D1 に行を足す**。D1 で失敗したら置いた実体を消す。新規作成では、添付を全部確かめてから
  todo を作る（添付で断ったのに todo だけ残ると、送り直しで 2 件になるため）
- todo を消すと、コメントと添付の行は cascade で消え、R2 の実体はアクションがまとめて消す

## 技術構成

| 領域           | 採用技術                                                  |
| -------------- | --------------------------------------------------------- |
| フレームワーク | [Void](https://void.cloud)（Vite ベース。React のページ） |
| 実行環境       | Cloudflare Workers（`void deploy`）                       |
| DB             | Cloudflare D1 + Drizzle ORM                               |
| 添付           | Cloudflare R2（非公開。Worker が認証して返す）            |
| 認証           | better-auth + Google OAuth + 許可メールリスト             |
| UI             | Tailwind CSS v4（`@tailwindcss/vite`）                    |
| テスト         | Vitest + Miniflare（本物の D1 と R2 を起動して検証）      |

## ディレクトリ構成

```
src/
├─ pages/        画面。index（一覧）、todos/new、todos/[id]（詳細）、todos/[id]/edit
├─ routes/api/   添付の配信（attachments/[id]）、better-auth の入口、ログイン開始、ログアウト
├─ middleware/   全リクエストのログイン確認と CSRF 対策（auth.ts）
├─ server/       認証、ガードの判定、添付の保存（attachments.ts）、画面へ渡す形（views.ts）
├─ db/           schema.ts・queries.ts・migrations/（void db generate の出力）
├─ components/   フォーム・ファイル選択などのクライアントコンポーネント
├─ lib/          純粋な関数（入力の検証・GitHub・添付の判定・並び順・日付）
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

手元の添付は Miniflare のローカル R2（`.void/` の下）に入る。

Google OAuth の承認済みリダイレクト URI には以下を登録する。

- `http://localhost:3000/api/auth/callback/google`（ローカル）
- `https://<公開ホスト名>/api/auth/callback/google`（本番）

## よく使うコマンド

| コマンド                                | 用途                                                              |
| --------------------------------------- | ----------------------------------------------------------------- |
| `npm run dev`                           | 開発サーバ                                                        |
| `npm test`                              | テスト（Miniflare で D1 と R2 を起動）                            |
| `npm run lint` / `typecheck` / `format` | 静的チェック（typecheck は `void prepare` で型を作ってから走る）  |
| `npm run db:generate`                   | スキーマ変更からマイグレーション SQL を生成（`void db generate`） |
| `npm run db:migrate:local`              | ローカル D1 にマイグレーションを適用                              |
| `npm run build` / `npm start`           | ビルドして Workers ランタイムでローカル確認                       |
| `npm run cf:deploy`                     | Cloudflare へデプロイ（本番の環境変数が要る）                     |

## デプロイ

main への push を Cloudflare の [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
が検知し、ビルドしてデプロイする。設定は [terraform/](../../terraform) が持つ。

| 項目              | 値                                 |
| ----------------- | ---------------------------------- |
| Root directory    | `apps/todo`                        |
| Build command     | `npm run cf:build`                 |
| Deploy command    | `npm run cf:deploy`                |
| Git branch        | `main`                             |
| Build watch paths | `apps/todo/*`、`package-lock.json` |
| Build variables   | `D1_DATABASE_ID`, `APP_HOSTNAME`   |

| リソース | 名前               | 管理                                                   |
| -------- | ------------------ | ------------------------------------------------------ |
| Worker   | `todo`             | Terraform（Secret とビルドの設定）                     |
| D1       | `todo-db`          | Terraform（入れ物）。スキーマは `void deploy` が当てる |
| R2       | `todo-attachments` | Terraform。公開ドメインは付けない                      |

Worker の設定は `void.config.ts`。実 ID と公開ホスト名はリポジトリに含めず、これらの変数から読む。
読むのは `vite build`・`void deploy`・`void db ... --remote` のときだけで、手元の開発（`vite dev`）では
シェルに入っていても使わず、ローカルの値に固定する。
未設定のまま `cf:build` / `cf:deploy` を流すと、最初に止まる（`../../scripts/check-cf-env.mjs`）。

- **マイグレーションは `void deploy` が当てる**（コードを切り替える前）。適用の記録は `d1_migrations` 表。
  適用からデプロイ完了までの数分間は「新しいスキーマ + 古いコード」が同時に存在するため、
  カラムやテーブルを消す変更は 2 回に分けて出す（expand / contract）。
- **workers.dev とプレビュー URL は使わない**（Google の許可リダイレクト URI に含められずログインできない）。
- `void.lock.json` は `vite build` / `vite dev` のたびに書き換わりうる。実 ID が入ったものをコミットしない。

ログインのセッションは暗号化した Cookie だけで持つ（better-auth のステートレス構成）。
ログインから 30 日で必ずログインし直しになる。

Secret（`AUTH_SECRET` / `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `ALLOWED_EMAILS`）は
Terraform が入れる（ルートの `terraform/`）。名前は `src/env.ts` に宣言してある。
