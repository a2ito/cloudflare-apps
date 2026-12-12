# さけログ (sakelog)

飲んだお酒の「銘柄・造り手・値段・買った場所」と、軸ごとの評価・感想・写真を
1 本ずつ残していくメモアプリです。ワイン・ビール・日本酒・焼酎・ウイスキー・ジンを
同じ形で記録し、横断して見返せます。

公開 URL: https://sakelog.a2ito.work （許可された Google アカウントのみログイン可）

## できること

- **記録** … 種類、銘柄、造り手、分類、年、度数、材料、国・産地、価格、購入場所と店の URL、
  飲んだ日、感想、写真（複数枚・拡大とダウンロード）
- **種類ごとの項目** … 選んだ種類でだけ入力欄が出る
  （日本酒: 精米歩合・日本酒度・酸度 / ウイスキー: 熟成年数・樽 / ビール: IBU / 焼酎: 蒸留方法 /
  ワイン・ウイスキー: 年）
- **評価** … 総合 / 香り / 味 / 余韻 / コスパ の 5 軸をそれぞれ ★1〜5 で。付けなかった軸は表示しない
- **探す** … 種類のタブと、銘柄・造り手・産地・分類・購入場所・材料の横断検索。
  材料 / 総合評価での絞り込みと、飲んだ日・総合評価・価格の 3 通りの並べ替え
- **ガイド**（`/guide`） … 種類ごとの成り立ちと、品種・ホップ・酒米・ボタニカルの特性、
  数字（精米歩合・IBU など）の読み方
- **未開栓** … 飲んだ日を空欄にすると「まだ開けていない」として一覧の末尾に置く

旅行のような上位のまとまりは持たない。1 本 = 1 レコードで、見返すときは検索と絞り込みで辿る。

## インストール（PWA）

ブラウザの「ホーム画面に追加」「アプリをインストール」から、単独のアプリとして
起動できる。iOS Safari は共有メニューの「ホーム画面に追加」から。

Service Worker は静的アセットとオフライン案内ページだけをキャッシュする。
記録はログインした本人にしか見せられないため、HTML と API はキャッシュしない。

アイコンと `public/favicon.ico` は `node scripts/gen-icons.mjs` で生成する
（画像ライブラリには依存しない）。

## 技術構成

| 領域           | 採用技術                                                  |
| -------------- | --------------------------------------------------------- |
| フレームワーク | [Void](https://void.cloud)（Vite ベース。React のページ） |
| 実行環境       | Cloudflare Workers（`void deploy`）                       |
| DB             | Cloudflare D1 + Drizzle ORM                               |
| 写真           | Cloudflare R2                                             |
| 認証           | better-auth + Google OAuth + 許可メールリスト             |
| UI             | Tailwind CSS v4（`@tailwindcss/vite`）                    |
| テスト         | Vitest + Miniflare（本物の D1 / R2 を起動して検証）       |

## ディレクトリ構成

```
src/
├─ pages/        画面。<パス>.server.ts（loader とアクション）と <パス>.tsx（同期の描画）
├─ routes/api/   better-auth の入口（Google の戻りだけ）、写真の配信、ログイン開始、ログアウト
├─ middleware/   全リクエストのログイン確認と CSRF 対策（auth.ts）
├─ server/       認証・ガードの判定・context のユーザ取得・記録の保存と削除（drinks.ts）
├─ db/           schema.ts・queries.ts・migrations/（drizzle-kit の出力）
├─ components/   フォームや写真ビューアなどのクライアントコンポーネント
├─ lib/          純粋な関数（categories・ratings・money・drink-input など）
└─ env.ts        secret の宣言
public/          robots.txt・manifest.webmanifest・sw.js・favicon.ico・icons/
```

## 設計メモ

- **種類をまたいで 1 つの表に持つ**（`drinks`）。共通する項目のほうが多く、一覧も横断で
  見たいため。種類でしか意味を持たない項目（精米歩合・IBU など）は null 許容の列として並べ、
  どの種類でどれを出すかは `src/lib/categories.ts` が決める。**その種類で意味を持たない値は
  保存時に捨てる**ので、種類を変えても前の値が残らない。
- **種類の定義は `src/lib/categories.ts` の 1 か所**。保存する値・フォームの入力欄・
  一覧のタブ・詳細の表示・ガイド画面をすべてここから組み立てる。材料と分類に付けた説明は
  入力欄の候補とガイドの両方で使う（解説を別に持つと、候補を足したときに片方だけ古くなる）。
- **材料は 1 つの表にまとめる**（`drink_ingredients`）。ブドウ品種・ホップ・酒米・ボタニカルは
  どれも「1 本に複数ある」「名前で絞り込みたい」という扱いが同じなので分けない。
  呼び方だけ種類ごとに変える。
- **価格は最小通貨単位の整数で保存する**（`price_minor`）。浮動小数の誤差を持ち込まないため。
  通貨ごとの小数桁数は `src/lib/money.ts` が持つ。国内で買うことが多いので既定は円だが、
  旅行先や輸入元の値段をそのまま残せるよう通貨も選べる。価格が空なら通貨も残さない。
- **評価の軸は `src/lib/ratings.ts` に 1 か所だけ持つ**。DB の列 `rating_<軸>`、フォームの
  入力欄、詳細画面の表示をすべてこの一覧から組み立てる。軸を足すときはここと
  `src/db/schema.ts` を直す。未評価は `null`（0 は「未評価」としてフォームから来る値）。
- **日付は 2 種類に分けている**。`drunk_at` は飲んだ日（`2026-09-23`）でタイムゾーン変換を
  せず保持し、`created_at` / `updated_at` は監査用の UTC。`drunk_at` が `null` は
  「まだ開けていない」を意味し、一覧では末尾に置く（日付の前後で並べようがないため）。
- **知らない種類や分類が残っていても画面を壊さない**。`categoryDef()` は未知の値を
  「その他」の定義で受け、分類と材料は自由入力も許す（候補はあくまで候補）。
- **店の URL は https のものだけ受ける**（`src/lib/shop-url.ts`）。買う先は実店舗とは限らず
  通販サイトも入るのでホストは絞らないが、貼られた文字列をそのままリンクにすると
  `javascript:` を踏ませられるため、形を検証してから保存する。表示されるホストと
  飛び先が食い違う `user:pass@` 付きの URL も弾く。
- **写真の実体は R2**、DB にはキーのみ。外部キーの cascade では R2 は消えないので、
  削除時はアクション側でキーを集めてから消す。
- **Worker の設定は `void.config.ts`**。実 ID と公開ホスト名はリポジトリに含めず、
  本番のビルドのときだけ Build variables から読む（「デプロイ」を参照）。
- **ブラウザに記録者の id を渡さない**。画面の loader は `DrinkView` / `DrinkCardView`
  （`src/lib/drink-view.ts`）だけを返し、`authorId` は含めない（`pages.test.ts` が入れ子まで見る）。
- **PWA のファイルは静的ファイル**（`public/manifest.webmanifest`・`sw.js`）。ブラウザは Cookie を付けずに
  取りに来るので、ログインのガードの外に置く（`src/server/guard.ts`）。

## セットアップ

このアプリはモノレポ [cloudflare-apps](../../README.md) の一部。**依存はリポジトリ
直下でまとめて入れる**（lockfile はルートに 1 つしかないため、このディレクトリで
`npm ci` は通らない）。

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
| `npm test`                              | テスト（Miniflare で D1 / R2 を起動）                             |
| `npm run lint` / `typecheck` / `format` | 静的チェック（typecheck は `void prepare` で型を作ってから走る）  |
| `npm run db:generate`                   | スキーマ変更からマイグレーション SQL を生成（`void db generate`） |
| `npm run db:migrate:local`              | ローカル D1 にマイグレーションを適用                              |
| `npm run build` / `npm start`           | ビルドして Workers ランタイムでローカル確認                       |
| `npm run cf:deploy`                     | Cloudflare へデプロイ（本番の環境変数が要る）                     |

## CI / CD

Pull Request を作ると GitHub Actions で lint・型チェック・テスト・ビルドが走る。

自分が出した PR には自動マージが予約され、検証（`quality` と `build`）が通りしだい
squash でマージされる。main は保護しており、この 2 つのチェックを通らないと
マージできない。

## デプロイ

main への push を Cloudflare の [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
が検知し、ビルドしてデプロイする。GitHub 側にデプロイ用の認証情報は置かない。
設定は Cloudflare ダッシュボードの **Settings > Build** で行う。

| 項目            | 値                                                              |
| --------------- | --------------------------------------------------------------- |
| Root directory  | `apps/sakelog`                                                  |
| Build command   | `npm run cf:build`                                              |
| Deploy command  | `npm run cf:deploy`                                             |
| Git branch      | `main`                                                          |
| Build variables | `D1_DATABASE_ID`, `APP_HOSTNAME`, `NEXT_PUBLIC_PHOTOS_BASE_URL` |

Worker の設定は `void.config.ts`。実 ID と公開ホスト名はリポジトリに含めず、`D1_DATABASE_ID` と
`APP_HOSTNAME` から読む。読むのは `vite build`・`void deploy`・`void db ... --remote` のときだけで、手元の開発では
シェルに入っていても使わない。`NEXT_PUBLIC_PHOTOS_BASE_URL`（名前は旧版の名残。Build variables を変えずに済ませるため）は
Worker の var `PHOTOS_BASE_URL` になる（「写真の配信」）。
未設定のまま `cf:build` / `cf:deploy` を流すと、最初に止まる（`../../scripts/check-cf-env.mjs`）。

- **マイグレーションは `void deploy` が当てる**（コードを切り替える前。適用前に D1 の復元点を保存する）。
  適用の記録は旧版と同じ表（`void.config.ts` の `migrations_table`）なので、これまでの本番の D1 に続きから当たる。
  適用からデプロイ完了までの数分間は「新しいスキーマ + 古いコード」が同時に存在するため、
  カラムやテーブルを消す変更は 2 回に分けて出す（expand / contract）。
- **workers.dev とプレビュー URL は使わない**（Google の許可リダイレクト URI に含められずログインできない）。
  `void deploy` は `routes` の最初のカスタムドメイン経由で `/__void/ready` を確かめる。
  `deploy.cloudflare.mode: "atomic"` は使わない。
- `void.lock.json` は `vite build` / `vite dev` のたびに書き換わりうる。実 ID が入ったものをコミットしない。

ログインのセッションは暗号化した Cookie だけで持つ（better-auth のステートレス構成。サーバ側に
セッションの表は無い）。使っていても延びず、ログインから 30 日で必ずログインし直しになる。

Secret（`AUTH_SECRET` / `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `ALLOWED_EMAILS`）は
Terraform が入れる（ルートの `terraform/`）。名前は `src/env.ts` に宣言してある（`void deploy` は
宣言した secret が Worker に無いと止まる）。平文の設定 `BETTER_AUTH_URL` は `void.config.ts` の
`cloudflare.vars`。同じ名前を `env.ts` と `vars` の両方に置くとデプロイで弾かれる。
R2 のバケットは `cloudflare.r2_buckets` で `sakelog-photos` を `PHOTOS_BUCKET` に束ねる。

## 写真の配信

写真は R2 のカスタムドメインから CDN が直に返す。Worker を経由しない。

`/api/photos` 経由だと写真 1 枚につき Worker が 1 回起動し、その
すべてで better-auth のセッション復号が走る。CDN から直に返せば Worker は起動しない。

**引き換えに、写真は URL を知っていれば認証なしで取得できる。** キーが UUID v4 で
推測できないことに依存している。バケットの一覧は公開されないため列挙もできない。
記録の中身は D1 にあり、今まで通り認証の内側にある。

配信の基底 URL は `NEXT_PUBLIC_PHOTOS_BASE_URL` で渡し、`void.config.ts` が Worker の var
`PHOTOS_BASE_URL` に入れる。loader が URL を組み立てて画面に渡す（ビルド時に埋め込まないので、
変えても再ビルドは要らず再デプロイだけでよい）。渡さないときは `/api/photos`（Worker 経由・要ログイン）へ
落ちる。手元では写真が Miniflare のローカル R2 に入りカスタムドメインから取れないため、この経路が必ず要る。
