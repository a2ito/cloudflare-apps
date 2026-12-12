# warikan

ログイン不要の割り勘アプリ（walica 相当）。旅行やイベントの立替を記録して、誰が誰にいくら払えばいいかを **最小回数** で自動精算します。

- **Stack**: [Void](https://void.cloud)（Vite ベース。React のページ） on Cloudflare Workers / Cloudflare D1 + Drizzle ORM / better-auth（管理画面のみ） / Tailwind CSS
- **本番ドメイン**: warikan.a2ito.work
- **多通貨対応**（JPY / USD / EUR / GBP / KRW / CNY / TWD / THB / VND / MNT / AUD）。グループで複数の通貨を使え、精算通貨へ為替レートで換算して精算する。レートは自動取得

## 機能

- グループ作成（イベント名 + 精算通貨 + ほかに使う通貨、URL 共有）
- メンバー追加・削除
- 立替の記録・編集・削除（支払った人 / 通貨 / 金額 / 内容 / 割り勘対象の均等割り）
  - オプションで傾斜をつけられる。立替ごとに、割り勘対象の人へ 0.5〜10 倍（0.5 刻み）の倍率を付け、その比で負担を分ける
- 通貨の追加・削除と為替レート（グループ内で通貨ごとに 1 つ。変えると同じ通貨の立替がすべて換算し直される）
  - 通貨を追加すると最新のレートを自動取得する。「最新レートに更新」で取り直せる
  - 手入力で上書きもできる（カードや両替の実レートに合わせるとき）
- 合計金額・各メンバーの受取/支払残高
- 精算結果（最小回数の送金リスト）
- 最近のグループ（この端末で開いたグループをトップに並べる。localStorage に保存し、サーバには送らない）
- 管理画面（`/admin`）。許可した Google アカウントだけがログインでき、全グループの一覧と中身を見られる。
  編集はできず、グループの削除だけできる。グループの画面は今までどおりログイン不要

## インストール（PWA）

ブラウザの「ホーム画面に追加」「アプリをインストール」から、単独のアプリとして
起動できる。iOS Safari は共有メニューの「ホーム画面に追加」から。
ホーム画面のアイコンからはトップが開くので、グループにはトップの「最近のグループ」から戻る。

Service Worker は静的アセットとオフライン案内ページだけをキャッシュする。
立替は他のメンバーの記録で変わり、古い精算結果を見せると払い間違いにつながるため、
HTML と Server Actions はキャッシュしない。

アイコンは `node scripts/gen-icons.mjs` で `public/icon.svg` に合わせた PNG を生成している。

管理画面（`/admin`）は、一般向けとは別のアプリとしてインストールできる。`/admin` を開いた状態で
「ホーム画面に追加」「アプリをインストール」すると、紺地のアイコンの「warikan 管理」が入る。
`/admin` の下では manifest（`/admin/manifest.webmanifest`、id と scope が `/admin`）と
iOS 用のアイコン・名前を差し替えているため。Service Worker は一般向けと共有している。

## ローカル開発

このアプリはモノレポ [cloudflare-apps](../../README.md) の一部。**依存はリポジトリ
直下でまとめて入れる**（lockfile はルートに 1 つしかないため、このディレクトリで
`npm ci` は通らない）。Node は 24.22 以上（`.node-version`）。

```bash
# リポジトリ直下で
npm ci
```

以降はこのディレクトリで作業する。

```bash
npm run db:migrate:local   # ローカル D1（.void/ の下）にマイグレーション適用（初回・スキーマ変更時）
npm run db:generate        # schema.ts からマイグレーション SQL 生成（void db generate）

npm run dev                # http://localhost:3000
npm test                   # vitest（換算・レート取得・ページアクション・ガードなど）
```

管理画面（`/admin`）を手元で開くには、このディレクトリの `.env`（追跡しない。Void は `.env` しか読まず、`.dev.vars` があると起動が止まる）に
`AUTH_SECRET`・`AUTH_GOOGLE_ID`・`AUTH_GOOGLE_SECRET`・`ALLOWED_EMAILS`（キーは `src/env.ts`）を書く。
Google の OAuth クライアントに `http://localhost:3000/api/auth/callback/google` を登録していなければ、
ログインは通らない。グループの画面はこれらが無くても動く。

ログインのセッションは暗号化した Cookie だけで持つ（better-auth のステートレス構成。サーバ側に
セッションの表は無い）。使っていても延びず、ログインから 30 日で必ずログインし直しになる。

Workers ランタイムでの動作確認:

```bash
npm run build && npm start   # vite build && vite preview
```

## デプロイ（Cloudflare）

main への push を Cloudflare Workers Builds が検知し、ビルドしてデプロイする。
**通常のデプロイは手で流さない。** GitHub 側にデプロイ用の認証情報は置かない。

Workers Builds の設定は Cloudflare ダッシュボードの **Settings > Build** で行う。
モノレポなので **root directory にこのアプリのディレクトリを指す**。Worker 名は
`void.config.ts` の `cloudflare.name`（`warikan`）と一致していなければビルドが落ちる。

| 項目              | 値                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Root directory    | `apps/warikan`                                                                                                           |
| Build command     | `npm run cf:build`                                                                                                       |
| Deploy command    | `npm run cf:deploy`                                                                                                      |
| Git branch        | `main`                                                                                                                   |
| Build watch paths | `apps/warikan/*`、`package-lock.json`                                                                                    |
| Build variables   | `D1_DATABASE_ID`, `APP_HOSTNAME`                                                                                         |
| Secrets           | `ALLOWED_EMAILS`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_SECRET`（管理画面のログイン用。`terraform/` で登録する） |

Worker の設定は `void.config.ts`。実 ID と公開ホスト名はリポジトリに含めず、Build variables から読む。
読むのは `vite build`・`void deploy`・`void db ... --remote` のときだけで、手元の開発ではシェルに入っていても使わない。
未設定のまま `cf:build` / `cf:deploy` を流すと、最初に止まる（`../../scripts/check-cf-env.mjs`）。
Secret の名前は `src/env.ts` に宣言してある（`void deploy` は宣言した secret が Worker に無いと止まる）。
平文の設定 `BETTER_AUTH_URL` は `void.config.ts` の `cloudflare.vars`。同じ名前を `env.ts` と `vars` の両方に置くとデプロイで弾かれる。

- **マイグレーションは `void deploy` が当てる**（コードを切り替える前。適用前に D1 の復元点を保存する）。SQL は `src/db/migrations/` に置く。
  適用の記録は旧版と同じ `d1_migrations` 表（`migrations_table`）なので、これまで当ててきた本番の D1 に続きから当たる。
  適用からデプロイ完了までの数分間は「新しいスキーマ + 古いコード」が同時に存在するため、
  カラムやテーブルを消す変更は 2 回に分けて出す（expand / contract）。
- **workers.dev とプレビュー URL は使わない**（Google の許可リダイレクト URI に含められずログインできない）。
  `void deploy` は新しい版に流量を回す前に `/__void/ready` を確かめる。workers.dev が無いので、
  `routes` の最初のカスタムドメイン経由で確かめ、確かめられなければ前の版に戻す。
  `deploy.cloudflare.mode: "atomic"` は使わない。
- Build command（`cf:build`）は CI のビルドとスモークテストでも使うので、ビルドするままにしてある。
  Workers Builds では `void deploy` も中でビルドするので、ビルドは 2 回走る。
- `void.lock.json` は `vite build` / `vite dev` のたびに書き換わりうる。実 ID が入ったものをコミットしない。

### マージしたのにデプロイされないとき

まれに、main への push に Workers Builds が反応しないことがある（2026-10 の #133 で起きた。
トリガーの設定は Terraform どおりで、Cloudflare にも push の記録が残っていなかった）。
CI はすべて通ったままなので、気づくにはマージコミットのチェックを見る。
ビルドが起きていれば `Workers Builds: warikan` のチェックが付いている。

付いていなければ、`apps/warikan/` の下を変える push でビルドを起こし直す。
ダッシュボードの「Retry build」は前回ビルドしたコミットを作り直すだけで、
main の最新は入らない。
`&&` で繋いでいるため、適用に失敗したらデプロイも行われず、古いコードが動き続ける。

### 本番 D1 を作り直すとき

```bash
npx cf d1 create --name warikan-db
```

出力された `database_id` を Build variables の `D1_DATABASE_ID` に設定し直す。

### カスタムドメイン

公開ホスト名は Build variables の `APP_HOSTNAME` で決まる。`void.config.ts` の `routes`（カスタムドメイン）に
入るので、デプロイ時に Cloudflare がドメインを割り当てる
（`a2ito.work` ゾーンが Cloudflare 管理下にある前提）。

## 構成

| パス                              | 役割                                                                                                      |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `src/db/schema.ts`                | Drizzle スキーマ（groups / members / expenses / expense_participants / exchange_rates）                   |
| `src/db/index.ts`                 | D1 バインディングから Drizzle クライアント取得                                                            |
| `src/lib/currency.ts`             | 通貨定義・最小単位(minor units)変換・整形                                                                 |
| `src/lib/exchange.ts`             | 為替レートの検証と精算通貨への換算（BigInt で計算）                                                       |
| `src/lib/rate-api.ts`             | 為替レートの自動取得（[fawazahmed0/exchange-api](https://github.com/fawazahmed0/exchange-api)、キー不要） |
| `src/lib/group-currencies.ts`     | グループへの通貨登録とレートの取得・更新                                                                  |
| `src/lib/recent-groups.ts`        | この端末で開いたグループの一覧（localStorage）                                                            |
| `src/lib/weight.ts`               | 傾斜の倍率の検証と表示（保存は 10 倍した整数）                                                            |
| `src/lib/settlement.ts`           | 重み付きの割り勘 + 最小送金の精算アルゴリズム（純粋関数）                                                 |
| `src/lib/group-data.ts`           | グループ 1 件の読み込みと精算の計算（公開ページと管理画面で共通。画面に要る列だけを返す）                 |
| `src/lib/group-input.ts`          | 画面から送られる本文（JSON）の検証                                                                        |
| `src/lib/head.ts`                 | 一般向けと管理画面の head（タイトル・manifest・アイコン・色）                                             |
| `src/server/groups.ts`            | グループ・メンバー・立替・レートの書き込み（すべて groupId で絞る）                                       |
| `src/server/auth.ts` / `guard.ts` | 管理画面の Google ログイン（better-auth）と、`/admin` のガード・CSRF の判定                               |
| `src/middleware/`                 | 全リクエストの CSRF 対策と `/admin` のログイン確認（auth.ts）、head の出し分け（head.ts）                 |
| `src/lib/allowlist.ts`            | 管理画面にログインできる Google アカウントの許可リスト                                                    |
| `src/lib/admin-summary.ts`        | 管理画面のグループ一覧の集計（純粋関数）                                                                  |
| `src/pages/index.*`               | トップ（グループ作成）                                                                                    |
| `src/pages/g/[id].*`              | グループ詳細ページ（loader・アクション・描画）。クライアント UI は `src/components/`                      |
| `src/pages/admin/`                | 管理画面（一覧・グループの中身と削除・ログイン）                                                          |

金額は通貨の最小単位の整数で保持し、精算計算を整数で行うことで丸め誤差を回避しています。
外貨の立替は元の通貨のまま保存し、表示のたびにグループのレートで精算通貨へ換算します
（1 件ごとに四捨五入）。レートは自動で更新し続けず、通貨の追加時と「最新レートに更新」を
押したときだけ取得します。表示のたびに精算額が変わらないようにするためです。
