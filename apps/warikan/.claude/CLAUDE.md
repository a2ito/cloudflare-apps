# CLAUDE.md

ログイン不要の割り勘アプリ「warikan」。[Void](https://void.cloud)（Vite ベース。React のページ）を Cloudflare Workers で動かし、
DB は D1 + Drizzle ORM、管理画面（/admin）のログインは better-auth + Google OAuth。
技術構成・セットアップ手順は `README.md` を読む。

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
export D1_DATABASE_ID=00000000-0000-4000-8000-000000000000 APP_HOSTNAME=placeholder.example.com
npm run cf:build && ../../scripts/smoke-test.sh
```

## コードの約束

- **グループの URL を知っていることが唯一の権限**。ログインは無い。
  メンバー・立替・レートを読む・書く・消すクエリは、必ず `groupId` を条件に入れる。
  ID だけで引くと、別のグループのデータを URL 越しに触れてしまう
- **金額は通貨の最小単位の整数**（`src/lib/currency.ts`）。浮動小数で計算しない。
  外貨の換算は `src/lib/exchange.ts` に寄せる（BigInt で計算している）
- **為替レートは勝手に更新しない**。通貨の追加時と「最新レートに更新」を押したときだけ取る。
  表示のたびに精算額が変わると、払う額がぶれるため
- **ガードは管理画面（`/admin` の下）だけ**（`src/server/guard.ts` の `requiresAdmin`）。kcalog と逆で、
  足したルートは既定で公開になる。管理者向けの画面や API は必ず `/admin` の下に置く
- **書き込みはどの画面でも同じオリジンからだけ**（`isSameOriginWrite`）。ログインが無いので、
  別サイトのページから他人のグループを書き換えさせる経路をミドルウェアで塞いでいる
- **loader の戻り値はブラウザに渡る**。画面に要る列だけを返し（`src/lib/group-view.ts`）、DB の行をそのまま返さない。
  `src/pages.test.ts` が持ち主の ID（`userId`）の無いことを確かめる
- 利用者に見せてよい失敗は `UserError`（`src/lib/user-error.ts`）で投げる。ページアクションが
  422（入力の誤り）/ 404（対象が無い）/ 429（作成の回数の上限）のテキストにして、画面がそのまま出す。ボタンは `useRunner`（`src/lib/use-runner.ts`）で
  `role="alert"` に出し、通信の失敗で投げられても未処理にしない
- Service Worker（`public/sw.js`）は HTML をキャッシュしない。古い精算結果を見せないため

- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## テスト

- Vitest。拾うのは `src/**/*.test.ts(x)`
- 計算や変換は純粋関数として `src/lib/` に切り出し、そこをテストする
- D1 は Miniflare で本物を起動して検証する（`src/test/d1.ts`）。loader・アクションは context の必要な部分だけ作って直接呼ぶ（`src/pages.test.ts`）
- `src/pages/`・`src/routes/`・`src/middleware/` にテストを置かない（画面・ルートとして読まれる）

## Void のアプリを書くとき

詳しい作法は `apps/kcalog/.claude/CLAUDE.md` の「Void のアプリを書くとき」。このアプリで特に守ること。

- 画面は `src/pages/<パス>.server.ts`（`loader` とアクション）と `.tsx`（同期の描画）。`.tsx` から `@/server/*`・`@/db`・`@/lib/cloudflare` を辿らない
- クライアントからの操作は `action("/g/[id]?addMember", { params, data })`。本文は JSON。`useForm` のフォームでなくても、
  送信ボタンは `useHydrated()` が true になるまで無効にする（ハイドレーション前に送ると標準の GET 送信になり入力が消える）
- 管理画面のログイン・ログアウトは Cookie を書き換えてリダイレクトするので、素の `<form method="post">` で
  `/api/login/google`・`/api/logout` へ送る
- `/admin` と一般向けで head（タイトル・manifest・アイコン・色）が違う。layout からは返せないので `src/lib/head.ts` を
  `src/middleware/head.ts` が URL で出し分ける。link は設定と足し合わされる（差し替わらない）ので、設定側には書かない
- `robots.txt`・`icon.svg`・`apple-icon.png`・`sw.js` は `public/` の静的ファイル。**`public/.assetsignore` に `.vite` を書かない**
  （`src/server/assets.test.ts` が見張る）
- `/admin/g/[id]?delete` のような管理者の操作は、ミドルウェアに任せず `requireUser(c)`（`src/server/session.ts`）でもう一度確かめる。
  ミドルウェアが載せた結果は `null` でも信じる（`c.get("sessionUser") ?? ...` と書かない）
- Service Worker（`public/sw.js`）が静的アセットとして覚えるのは `/assets/` と `/icons/`。ビルドの出力先が変わったら `CACHE` の版を上げる

## デプロイ設定

- Worker の設定は `void.config.ts`（アプリの外を import しない。`src/server/void-config.test.ts` が確かめる）。
  実 ID と公開ホスト名はリポジトリに含めず、`build` / `deploy` / `--remote` のときだけ Build variables（`D1_DATABASE_ID`・`APP_HOSTNAME`）から読む
- 読む環境変数を足したら、`cf:check-env` の引数・README の表・`terraform/config_apps.tf` の
  `build_variables` をそろえる。どれかが欠けるとデプロイが落ちるか、仮の値のまま出ていく
- Secret は `src/env.ts` に宣言する（値は Terraform が入れる）。平文の設定は `void.config.ts` の `cloudflare.vars`。同じ名前を両方に置くとデプロイで弾かれる
- マイグレーションは `void deploy` が当てる（`cf:deploy` に `db:migrate:remote` を入れない）。`deploy.cloudflare.mode: "atomic"` は使わない

## スキーマ変更

- `npm run db:generate`（`void db generate`）で生成する。`src/db/migrations/` の SQL とスナップショットは手で書かない
  （Prettier の対象外にしてある）。デプロイは、マイグレーションの無いスキーマの差分があると止まる
- `0001_multi_currency.sql` の先頭の `-- void:allow-destructive` は、`UPDATE`（WHERE 無し）を Void が破壊的と見なすため。
  適用済みかどうかはファイル名で判定するので、本番に当て直されない
- **消す変更は 2 回に分ける**（expand / contract）
