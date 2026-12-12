# CLAUDE.md

筋トレ記録アプリ「liftlog」。[Void](https://void.cloud)（Vite ベース。React のページ）を Cloudflare Workers で動かし、
DB は D1、認証は better-auth + Google OAuth。
技術構成・セットアップ手順は `README.md` を読む。

Void のページ・認証・D1 の書き方は `apps/kcalog/.claude/CLAUDE.md` の「Void のアプリを書くとき」と同じ
（このアプリは kcalog と同じ作り）。ここには liftlog 固有の約束だけを書く。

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

- **記録は持ち主で絞る**。読む・変える・消すクエリは必ず `user_id` を条件に入れる。
  `user_id` を持たない `menu_items` / `workout_sets` は親（`menus` / `workouts`）の持ち主で確かめる
- **「今日やること」の規則は `src/lib/training.ts` の純粋な関数に置く**（`nextMenu` / `nextWeight`）。
  DB に触らずテストできるようにするため
- **重量は 0.25kg 刻み**（`WEIGHT_STEP`）。この前提で浮動小数点の丸めをしていない
- **やった日（`performed_on`）は日付の文字列**。「今日」は `src/lib/date.ts` の `today()` で
  日本時間から決める。`new Date()` をそのまま使うと朝 9 時まで前日になる
- **入力の上限は `src/lib/limits.ts`**。入力欄（.tsx）と検証（サーバ）の両方から読むため、
  .server.ts には置かない（.tsx から .server.ts の値は import できない）
- 入力の検証は `src/lib/plan-input.ts`（目標）と `src/lib/workout-form.ts`（実績）。誤りは先頭のメッセージだけを
  422 のテキストで返し、画面（`form.error`）がそのまま出す
- ページアクションは `src/server/action.ts` の `withUser`（401）と `defineIdAction`（削除系。ID 不正は 400、JSON でなければ 415）を通す
- 実績の本文は欄名（`weight:<種目 ID>:<セット番号>`）をキーにした平らな文字列。記録できたらサーバが `/` へリダイレクトする

- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## Void のアプリを書くとき

### 画面

- 画面は `src/pages/<パス>.server.ts`（`loader` とアクション。DB 取得・`await` はここ）と
  `src/pages/<パス>.tsx`（同期の描画だけ）に分ける。`.tsx` の props の型は `InferProps<typeof loader>` を
  `.server.ts` から `import type` で受ける
- **`useForm` のフォームは、ハイドレーションが済むまで送信ボタンを無効にする**。JS で受ける作りのため、
  ハイドレーション前に送ると標準の GET 送信になり、入力が消える。`src/lib/use-hydrated.ts` の `useHydrated()` を使い、
  `disabled={!hydrated || form.pending}` にする（`src/components/form-footer.tsx`、`workout-form.tsx`）。新しいフォームにも写す
- `.tsx` から `.server.ts` の値を import しない（型の `import type` はよい）。サーバのコードがブラウザ用のバンドルに混ざる
- `.tsx` から辿れるモジュールに `@/lib/cloudflare`（`cloudflare:workers`）、`@/server/*`、`@/db` を入れない。
  ブラウザ用のバンドル（`/assets/`）はログイン無しで取れるので、秘密や内部の定数が漏れる。
  開発サーバでも、ブラウザが読みに行って失敗し、その画面の JavaScript が動かなくなる
- **`src/pages/`・`src/routes/`・`src/middleware/` に置いたファイルはすべて画面・ルート・ミドルウェアとして読まれる。**
  テストをここに置かない（ビルドが落ちる）。テストは `src/` 直下（`pages.test.ts`、`middleware.test.ts`）か
  `src/server/`、`src/lib/` に置く
- 画面の更新は、アクション（`export const actions = { add, delete }`。名前付きは `?add` の形で呼ぶ）が
  何も返さなければ Void が loader を読み直す。フォームは `useForm`、ボタンは `action()`（どちらも `@void/react`）
- アクションは本文を検証する（`defineHandler.withValidator` か、自分で JSON を確かめる）。入力の誤りは
  422 + 文言のテキストで返すと、`useForm`（`throwOnError: false`）の `form.error` に入る
- 全リクエストが先に Worker を通る（静的ファイルも）。404 は Void の既定のページ（英語）
- ログイン・ログアウトは Cookie を書き換えてリダイレクトするので、Void のフォームではなく素の `<form method="post">` で
  `/api/login/google`・`/api/logout` へ送る（`src/routes/api/`）

### 認証とガード

- **判定はグローバルミドルウェア `src/middleware/auth.ts`、通すパスは `src/server/guard.ts`。**
  `pages/` の中の `_middleware` は画面を守らない。ミドルウェアはユーザを context（`sessionUser`）に載せ、
  ブラウザへ渡す `shared`（`useShared()`）には表示に要るもの（名前・メール・画像）だけを載せる。`id` は載せない
- ガードの外に出すのは決まったパス（`/login`、`/robots.txt`、`/assets/`、`/api/auth/`、`/api/login/`、`/api/logout`、
  `/__void/`）だけ。`/api/` 全体や「拡張子が付いていれば通す」にはしない（足したルートが認証無しで公開される）
- **CSRF**: 書き込み（POST など）は `Origin` が自分のオリジンと同じものだけ通す（`isSameOriginWrite`）。
  Void のページアクションの既定のチェックに頼らず、ミドルウェアでも確かめる。ログイン・ログアウトの POST も同じ
- 未ログインの書き込みは 401（リダイレクトしない）、画面は `/login` へ 302
- ログインを確かめるのはミドルウェアだけでなく、記録を書き換えるアクションの中でも `requireUser(c)` でもう一度確かめる
- better-auth は DB を持たず、セッションを暗号化した Cookie（JWE）に載せる。ユーザの追加項目 `uid`（`users` 表の id）を
  セッションに載せ、D1 に書くのはログインのときだけ（`databaseHooks.user.create.before`）。
  許可リストはリクエストごとに見直す（Cookie は取り消せないため）
- 開発サーバでは、ログイン前のモジュール（`/src/...`、`/@vite/...`）の取得も `/login` へ飛ぶので、未ログインのログイン画面は
  JavaScript が動かない（素の form なので送信はできる）。本番は `/assets/` を通す
- Google の OAuth は手元では通せない。`better-auth/plugins` の `testUtils` で開発用のセッション Cookie を作るか
  （`AUTH_SECRET` が同じ鍵）、ログイン開始の 302（`/api/login/google`）の `Location` と state の Cookie だけ確かめる。
  Cookie を作ったときは、対応する `users` 行も手で入れる（無いと記録の作成が外部キー違反になる）

### 設定・D1・デプロイ

- Worker の設定は `void.config.ts`。実 ID（`D1_DATABASE_ID`）と公開ホスト名（`APP_HOSTNAME`）は
  `build` / `deploy` / `--remote` のコマンドのときだけ環境変数から読む。それ以外は仮の値
- **secret は `src/env.ts` に宣言する**（値は Terraform が Worker の secret に入れる）。平文の設定は
  `void.config.ts` の `cloudflare.vars`。同じ名前を両方に置くとデプロイで弾かれる。アプリは値を `cloudflare:workers` の
  env から読む（`src/lib/cloudflare.ts`）。型は `src/worker-env.d.ts`
- 手元の値は `.env`（Void は `.env` しか読まず、`.dev.vars` があると止まる）。雛形は置けないので、キーは `src/env.ts` を見る
- マイグレーションは `void deploy` が当てる（`cf:deploy` に `db:migrate:remote` を入れない）。
  `void.config.ts` の `migrations_dir: "src/db/migrations"`・`migrations_table: "d1_migrations"` で、旧版（wrangler / cf）と
  同じ表に続きから当たる。ローカルは `void db migrate`（`.void/` の下。記録の表は `_void_migrations` で、本番とは別）
- デプロイは既定の staged。`deploy.cloudflare.mode: "atomic"` は使わない。workers.dev を使わないので、
  新しい版は routes の最初のカスタムドメイン経由で `/__void/ready` を確かめてから切り替わる
- `cf:build` は CI のビルドとスモークテスト用。Workers Builds では `void deploy` も中でビルドするので 2 回ビルドになる
- Node は 24.22 以上が要る（Void の要件。`.node-version`）
- lint は `eslint-config-next` のまま（typescript-eslint を直接入れると TypeScript 7 と peer が合わない）
- **`public/.assetsignore` に `.vite` を書かない**。Void は実行時に静的アセットから `/.vite/manifest.json` を読み、CSS と JS のタグを HTML に入れる。
  外すと全ページの CSS と JS が消える。`src/server/assets.test.ts` が見張る
- `robots.txt` は静的ファイル

## テスト

- Vitest。拾うのは `src/**/*.test.ts(x)`
- D1 は Miniflare で本物を起動して検証する（`src/test/d1.ts`）。マイグレーションは
  `src/db/migrations/` の SQL をそのまま適用する
- loader・アクションは context の必要な部分だけ作って直接呼ぶ（`src/test/context.ts`、`src/pages.test.ts`、`src/plan.test.ts`）。
  ログインの確認（`@/server/auth`）は `vi.mock` で差し替える
- テストを `src/pages/`・`src/routes/`・`src/middleware/` に置かない（`src/` 直下か `src/lib/`・`src/server/` に置く）

## スキーマ変更

- `npm run db:generate`（`void db generate`）で生成する。`src/db/migrations/` の SQL とスナップショットは手で書かない
  （Prettier の対象外にしてある）。デプロイは、マイグレーションの無いスキーマの差分があると止まる
- **消す変更は 2 回に分ける**（expand / contract）
