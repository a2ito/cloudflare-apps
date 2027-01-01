# wifi-monitor

端末で動くエージェントが計測した Wi-Fi の通信状況（受信強度・遅延・パケット損失・速度）を受け取って記録し、
グラフで振り返るアプリ。

公開 URL: https://wifi-monitor.a2ito.work （許可された Google アカウントのみログイン可）

## できること

- **端末の登録** … 端末名を入れるとトークンを発行する。トークンはその場で 1 回だけ表示する
- **端末一覧** … 端末ごとに、オンラインかどうか（最後の受信から 5 分以内か）と最新の計測値を並べる
- **グラフ** … 遅延・パケット損失・受信強度・リンク速度・ダウンロード速度を 24 時間 / 7 日で表示する。
  計測が途切れた時間帯は線を切る
- **ネットワーク** … 計測に付いてきた SSID ごとに、ネットワークを自動で登録する。名前は「自宅」などに付け替えられる。
  ネットワークの画面では、そこにつないだ全端末の計測をまとめたグラフを出す（端末を持ち歩いても場所ごとに比べられる）
- **端末の削除** … 計測の記録ごと消す

計測そのものは端末で常駐するエージェント（macOS / Linux）が行い、`POST /api/samples` に送る。
入れ方は [agent/README.md](agent/README.md)。

## 受信 API

```http
POST /api/samples
Authorization: Bearer wfm_...
Content-Type: application/json

{
  "samples": [
    {
      "measuredAt": "2026-11-15T12:00:00+09:00",
      "ssid": "home-5G",
      "rssi": -55,
      "noise": -92,
      "txRateMbps": 866,
      "latencyMs": 12.3,
      "packetLossPct": 0,
      "downloadMbps": null
    }
  ]
}
```

| 応答 | 意味                                                                              |
| ---- | --------------------------------------------------------------------------------- |
| 200  | `{ "accepted": n, "skipped": m }`。skipped は再送・古すぎる・未来すぎる計測の件数 |
| 400  | 本文が JSON でない、または形が違う。1 件でも壊れていれば全体を入れない            |
| 401  | トークンが無い・正しくない。または端末の持ち主が `ALLOWED_EMAILS` に無い          |
| 413  | 本文が 256 KiB を超えた                                                           |
| 429  | 1 台の端末からの受信が 1 分に 60 回（概算）を超えた                               |

形は `src/lib/sample-schema.ts`。`measuredAt` 以外は省略・`null` でよい。1 回に 300 件まで
（D1 のクエリ数の上限に収めるため。溜めた分は分けて送る）。トークンが正しくなければ本文を読まずに 401 を返す。

## 設計メモ

- **`POST /api/samples` だけは Google ログインのガードの外にある**（`src/server/guard.ts`）。エージェントはブラウザではないので、
  Cookie ではなく端末のトークンを受信 API の中で確かめる（`authenticateDevice`）。URL・認証・応答は旧版のまま。
  足したほかの `/api/` はガードが守る
- **エージェントはトークンで認証する**。Google ログインできないため、端末ごとに 32 バイトの乱数のトークンを発行する。
  DB には SHA-256 のハッシュしか残さないので、控え損ねたら端末を登録し直す
- **計測時刻は端末の時刻**（`measured_at`、UTC の ISO 文字列）。オフラインの間に溜めた分を後から送れるようにするため。
  「最新」も受信順ではなく計測時刻で決める
- **再送しても二重にならない**。`(device_id, measured_at)` を一意にしているので、送信が途中で切れたら丸ごと送り直してよい
- **計測は 30 日で消す**。Cron は使わず、受信のたびにその端末の 30 日より古い計測を消す
  （旧構成では Worker のエントリが fetch しか持たず Cron を足せなかった。Void では `crons/` に置けるが、いまの作りで困っていないのでそのままにしている）。
  送信が止まった端末の計測はそのまま残るので、使わなくなった端末は消す
- **端末の時計の狂いを許すのは 5 分まで**。それより未来の計測は飛ばす（グラフの先に点が出てしまうため）
- **Wi-Fi の情報はすべて省略できる**。macOS 14.4 以降は位置情報の権限が無いと SSID が取れないなど、OS によって取れる値が違うため
- **ネットワークは SSID で見分け、持ち主ごとに分ける**（`networks` の `(user_id, ssid)` が一意）。初めて見た SSID は
  受信のときに自動で作る。SSID が取れない計測（macOS で位置情報の権限が無い、有線など）はどのネットワークにも付かない。
  ネットワークを消す操作は無い（消しても同じ SSID が届けばまた作られるため）
- **`samples.network_id` には外部キーを付けていない**。既存の表への列の追加は ALTER TABLE になり、drizzle-kit がそこで
  `ON DELETE` を落とすため。ネットワークを消す操作が無く、ユーザを消すときは端末経由で計測も消えるので、宙に浮いた ID は残らない
- **グラフは区間ごとの平均**。24 時間は 5 分、7 日は 30 分にまとめる。1 分ごとの計測を 7 日分そのまま描くと 1 万点を超えて潰れるため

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
├─ routes/api/   better-auth の入口（auth）、ログイン開始（login/google）、ログアウト、計測値の受信（samples）
├─ middleware/   全リクエストのログイン確認と CSRF 対策（auth.ts）
├─ server/       認証（auth.ts）、ガードの判定（guard.ts）、context のユーザ取得（session.ts）、受信 API（samples.ts）
├─ db/           schema.ts・queries.ts・migrations/（drizzle-kit の出力）
├─ components/   フォームなどのクライアントコンポーネント
├─ lib/          純粋な関数（sample-schema・ingest・token・chart・allowlist など）
└─ env.ts        secret の宣言
public/          robots.txt（検索避け）
agent/           端末で動くエージェント（Void とは別のビルド。agent/README.md）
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
- `https://wifi-monitor.a2ito.work/api/auth/callback/google`（本番）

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

| 項目              | 値                                         |
| ----------------- | ------------------------------------------ |
| Root directory    | `apps/wifi-monitor`                        |
| Build command     | `npm run cf:build`                         |
| Deploy command    | `npm run cf:deploy`                        |
| Git branch        | `main`                                     |
| Build watch paths | `apps/wifi-monitor/*`、`package-lock.json` |
| Build variables   | `D1_DATABASE_ID`, `APP_HOSTNAME`           |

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

D1（`wifi-monitor-db`）は Terraform が作る（`terraform/config_apps.tf` の `d1_databases`）。
ID は apply のあとに `terraform state show 'cloudflare_d1_database.app["wifi-monitor"]'` で調べ、
Build variables の `D1_DATABASE_ID` に書いてもう一度 apply する（`terraform/README.md` の「アプリを足す」）。
