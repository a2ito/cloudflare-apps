# 最安値メモ (price-tracker)

商品ごとに店舗別の価格を記録し、容量あたりの単価で最安値を比較する個人用 Web アプリ。

- [Void](https://void.cloud)（`void` / `@void/react`）+ Vite → Cloudflare Workers。画面は `src/pages/`、API は `src/routes/`
- D1 (Drizzle ORM) / R2（商品画像）
- better-auth + Google ログイン。`ALLOWED_EMAILS` に載せたアカウントだけ利用可

## 機能

- 商品の登録・編集・削除（メーカー・単位・画像・カテゴリ）
- 荷姿（容量・入数）の追加・編集・削除
- 別々に登録した同じ商品の統合（荷姿と価格記録を統合先へ移す。単位が同じ商品どうしに限る）
- カテゴリの追加・変更・削除
- 荷姿ごとの価格記録（価格・個数・容量の上書き・日付・リンク・写真・メモ）と、その編集・削除
- 同じ店の価格の更新。記録の行の「価格を更新」から、店舗・個数・容量の上書き・リンクを引き継いだ新しい記録を足す。元の記録は書き換えないので、最安値の更新履歴もたどれる
- 単価（g / ml は 100 あたり、それ以外は 1 あたり）で荷姿ごとに最安値を自動判定して一覧表示
- 同じ店で新しい価格を記録したら、その店の古い記録はアクティブでなくなる。店ごとに記録日の最も新しい記録（同じ日付なら後から登録したもの）だけで最安値を判定し、古い記録は「過去」の印を付けて表の下にまとめる。もう買えない昔の値段が最安値に居座らないようにするため。更新履歴は過去の記録も含めてたどる
- 荷姿ごとの最安値の更新履歴。記録日の古い順にたどり、単価がそれまでの最安値を下回った記録を、前回からの値下がり幅と並べて出す。価格記録から都度算出するので、記録を直せば履歴も追従する
- 単価とは別の比較軸を商品ごとに 1 つ（プロテインのタンパク質量など）。軸 1 単位あたりの価格を単価と並べて出す
- カテゴリ絞り込み・商品名検索
- 配色の切り替え（ライト / ダーク / システム追従）。選択は端末に保存し、描画前に適用するのでリロード時もちらつかない
- 画像はブラウザ側で JPEG に縮小してから R2 に保存。商品画像は長辺 600px（一覧と詳細の表示に足りる大きさ）、値札やレシートの写真は文字が読めるよう 1200px

### 商品と荷姿

容量と入数は荷姿が持ち、1 つの商品の下に荷姿を複数ぶら下げる。350ml × 6 缶のようなパッケージは、
1 個あたり 350ml・入数 6 の荷姿として登録し、合計 2,100ml で単価を出す。

同じ製品で荷姿（1000ml と 3000ml など）が違うものは、1 つの商品にまとめたうえで、
**最安値は荷姿ごとに別々に判定する**。荷姿をまたいで比べると、まとめ買いの割安さで大容量が
常に勝ってしまい、同じ荷姿どうしの比較ができなくなるため。単位は荷姿どうしで単価を比べられるよう
商品が持つ。

増量キャンペーンや内容量の変更（500g → 450g など）で、同じ荷姿でも容量が違う記録は、
価格記録の「1 個あたりの容量」に入力して上書きする。空欄なら荷姿の容量を継承する。
単価はその記録の容量で計算し、最安値は元の荷姿のなかで判定する。上書きするのは 1 個あたりの容量だけで、
入数は荷姿のまま。上書きした記録には「増量」「減量」の印が付く。

以前は荷姿が違えば別の商品として登録していた（マイグレーション 0005 で「リステリン 1000ml」の
ように名前の末尾へ容量を付けて分けた）。0008 で荷姿を切り出し、名前が「元の名前 + 空白 + 容量 + 単位」
で終わり、元の名前と単位が同じ商品が 2 件以上あるものを、id の最も小さい商品へまとめた。
画像・メモ・メーカー・カテゴリはまとめ先のものが残る。

この規則に当たらないもの（名前が同じで容量の付いていない商品など）は、商品ページの
「別の商品へ統合」でまとめる。同じ荷姿が重複して登録されている場合まで自動でまとめないよう、
移行では名前の一致だけを根拠にしていない。

### 比較軸

単価とは別に比べたい成分を、商品ごとに 1 つだけ持たせられる。栄養表示をそのまま写せるよう、
「基準量（商品の単位）あたり 含有量（軸の単位）」で入れる。プロテインなら「30g あたり タンパク質 21g」で、
「タンパク質 1g あたり ¥5.69」のように出す。

成分比は荷姿によらず同じとみなし、荷姿ではなく商品が持つ。そのため同じ商品の中では、軸の単価で並べても
単価で並べても順位は変わらない。効くのは別の商品どうし（銘柄違いのプロテインなど）を見比べるときで、
一覧のカードにも出している。1 あたりがごく安くなる軸（mg など）でもつぶれないよう、小数第 2 位まで表示する。

### 画像の配信

画像は R2 のカスタムドメインから CDN が直に返す。Worker を経由しない。

以前は Worker 上の Route Handler (`/api/images`) が認証を確かめてから R2 を読んでいた。
ただしトップページが商品数ぶんのサムネイルを並べるため、一覧を 1 回開くだけで商品数ぶんの
Worker が起動し、その全てでセッション復号が走っていた。

**引き換えに、画像は URL を知っていれば認証なしで取得できる。** キーが UUID v4 で推測できない
ことに依存している。バケットの一覧は公開されないため列挙もできない。商品名・価格・履歴は D1 に
あり、今まで通り認証の内側にある。

配信の基底 URL は `NEXT_PUBLIC_IMAGES_BASE_URL` で渡す。`imageUrl()` はクライアント
コンポーネントからも呼ぶため `NEXT_PUBLIC_` 付きで、`vite build` 時に値が埋め込まれる。
実行時の環境変数では差し替わらないので、変えたら再ビルドが要る。

基底 URL が無いときは `/api/images` へ落ちる。`src/routes/api/images/[...key].ts` が
その経路で、手元では画像が Miniflare のローカル R2 に入りカスタムドメインから取れないため
必ず要る。R2 は `IMAGES_BUCKET` バインディング（`void.config.ts` の `r2_buckets`）で読む。
この経路はログインが要り、未ログインは旧版どおり 302 ではなく **401** を返す
（`/api/` 配下は `src/middleware/auth.ts` が 401 にする）。本番でも基底 URL を渡し忘れたときは、
CPU 削減が効かないだけで画像は出る。

**以前はここで例外を投げていた。** 渡し忘れに気づかず Worker 経由へ戻るのを避ける意図
だったが、このアプリは全ページが動的レンダリングのため `imageUrl()` はビルド時に呼ばれず、
ビルドは通ってしまう。結果として本番のトップページが 500 になった。落とすより遅い方がよい。

`NEXT_PUBLIC_IMAGES_BASE_URL` という名前は Build variables のまま変えていない。`vite.config.ts` の
`define` が `process.env.NEXT_PUBLIC_IMAGES_BASE_URL` へ埋め込む。

### ログインのガード

全リクエストを `src/middleware/auth.ts` が見る。ガードの外は `src/server/guard.ts` の `PUBLIC_FILES`
（robots.txt・manifest・アイコン・sw.js）、`/login`、ログインの入口（`/api/auth/*` と
`/api/login/google`・`/api/logout`）、`/assets/`、`/__void/ready` だけ。未ログインは画面なら `/login`
へ 302、`/api/` と書き込みは 401。書き込みは Origin が同じものだけ通す（CSRF）。
Cron は無いので、`/__void/*` は `ready` 以外を通していない。

### 静的ファイル

`public/` に置く（`manifest.webmanifest`・`robots.txt`・アイコン・`sw.js`）。Service Worker は
`/assets/`（ビルドしたハッシュ付きの JS・CSS）だけをキャッシュする。

## CI / CD

Pull Request を作ると GitHub Actions で lint・型チェック・テスト・ビルドが走る。

自分が出した PR には自動マージが予約され、検証が通りしだい squash でマージされる。

fork からの PR と、リポジトリ所有者以外が出した PR は対象外にしている。外部の変更が
人の目を通さず本番へ出るのを防ぐため。あわせて、外部からの PR は検証の実行自体に
承認を必要とする設定にしている。

下書きの PR も対象外なので、まだ入れたくないものは Draft にしておく。

デプロイは Cloudflare の [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) が担う。
main への push を Cloudflare が検知し、ビルドしてデプロイする。GitHub 側にデプロイ用の
認証情報は置かない。

Workers Builds の設定は Cloudflare ダッシュボードの **Settings > Build** で行う。
モノレポなので **root directory にこのアプリのディレクトリを指す**。Worker 名は
`void.config.ts` の `cloudflare.name` と一致していなければビルドが落ちる。

| 項目              | 値                                                              |
| ----------------- | --------------------------------------------------------------- |
| Root directory    | `apps/price-tracker`                                            |
| Build command     | `npm run cf:build`                                              |
| Deploy command    | `npm run cf:deploy`                                             |
| Git branch        | `main`                                                          |
| Build watch paths | `apps/price-tracker/*`、`package-lock.json`                     |
| Build variables   | `D1_DATABASE_ID`, `APP_HOSTNAME`, `NEXT_PUBLIC_IMAGES_BASE_URL` |

Worker の設定は `void.config.ts`。実 ID と公開ホスト名はリポジトリに含めず、これらの変数から読む。
読むのは本番のビルド（`vite build` とデプロイ）のときだけで、手元の開発ではシェルに入っていても使わない。
未設定のまま `cf:build` / `cf:deploy` を流すと、最初に止まる（`../../scripts/check-cf-env.mjs`）。
`NEXT_PUBLIC_IMAGES_BASE_URL` も同じく検出する（渡し忘れても画像は出るが、Worker 経由に戻って CPU 削減が効かなくなるため）。

マイグレーション（`src/db/migrations/`）は `npm run cf:deploy`（`void deploy`）がデプロイの中で適用するので、
手で流す必要はない。適用に失敗したらデプロイも行われず、古いコードが動き続ける。適用の記録は
旧版と同じ `d1_migrations` 表（`migrations_table`）に残るので、既存の本番 DB へそのまま続けて流せる。

## セットアップ

依存はリポジトリ直下でまとめて入れる。lockfile はルートに 1 つしかないため、
このディレクトリで `npm ci` は通らない。

### 1. Google OAuth クライアントの作成

[Google Cloud Console](https://console.cloud.google.com/apis/credentials) で OAuth 2.0 クライアント ID（ウェブアプリケーション）を作成し、承認済みリダイレクト URI に以下を登録する。

- `http://localhost:3000/api/auth/callback/google`（ローカル開発）
- `https://<公開ホスト名>/api/auth/callback/google`（本番）

### 2. ローカル環境変数

```sh
openssl rand -base64 32   # AUTH_SECRET に貼る
```

`.env` に `AUTH_SECRET` / `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `ALLOWED_EMAILS` を記入する。

### 3. ローカル DB のマイグレーション

```sh
npm run db:migrate:local
```

### 4. 開発サーバ

```sh
npm run dev        # vite dev（D1・R2 は miniflare のローカル）
npm run build && npm start   # ビルドして Workers ランタイムで確認
```

## テスト

```sh
npm test             # Vitest 一括実行
npm run test:watch
npm run typecheck    # void prepare（型の生成）+ tsc
npm run lint
```

DB / R2 を使うテストは Miniflare（workerd）上の本物の D1 / R2 を起動し、`src/db/migrations/` のマイグレーション SQL をそのまま適用する。
アクションと loader は、ログインの確認と Cloudflare コンテキストだけをモックし、`src/test/context.ts` の
`fakeContext` で呼ぶ。ミドルウェア・ページ・ルートのテストは `src/pages` などに置けないので `src/` 直下と `src/server/` に置く。

## デプロイ

```sh
npm run cf:build
npm run cf:deploy   # void deploy（マイグレーション適用も含む）
```

ログインのセッションは暗号化した Cookie だけで持つ（better-auth のステートレス構成。サーバ側に
セッションの表は無い）。使っていても延びず、ログインから 30 日で必ずログインし直しになる。

Secret（`AUTH_SECRET` / `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `ALLOWED_EMAILS`）は
Terraform が入れる（ルートの `terraform/`）。名前は `src/env.ts` に宣言してある。宣言していない secret / 変数はデプロイで消える。

## スキーマ変更

`src/db/schema.ts` を編集して以下を実行する。

```sh
npm run db:generate          # src/db/migrations/ に SQL を生成（void db generate）
npm run db:migrate:local
```

本番への適用は main へのマージ後、Workers Builds の `npm run cf:deploy` が行う。

## リソース

| 種別   | 名前                                                         |
| ------ | ------------------------------------------------------------ |
| Worker | `price-tracker`                                              |
| D1     | `price-tracker-db`                                           |
| R2     | `price-tracker-images`（カスタムドメインを生やして公開配信） |
| ビルド | Cloudflare Workers Builds                                    |

ログインを許可するアカウントを増やすときは、`terraform.tfvars` の `ALLOWED_EMAILS` を
カンマ区切りで書き直して Terraform で入れる（`wrangler secret put` は使わない。Terraform の外で
変えた Secret は次の apply で戻る）。
