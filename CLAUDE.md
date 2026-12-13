# CLAUDE.md

Cloudflare Workers で動く Void のアプリ群のモノレポ。アプリは `apps/<name>/` にあり、
アプリ固有の約束は `apps/<name>/.claude/CLAUDE.md` や各 README に書いてある。

このファイルには、どのアプリを触るときにも守ってほしい約束だけを書く。

## どのアプリの話かを決める

- 依頼にアプリ名（`apps/<name>`）が無いときは、README の「アプリ一覧」の概要と呼び名から当てる。
  `apps/` を一から探さない
- 候補が 2 つ以上残るときは、作業に入る前にどちらかを聞く（例: 「値段の比較」は price-tracker と spec-compare の両方に当たる）
- 決まったら、まず `apps/<name>/.claude/CLAUDE.md` と `apps/<name>/README.md` を読む
- アプリを足したり呼び名が増えたりしたら、アプリ一覧の行も直す

## PR の出し方

- **ローカルのテストが通ったら、確認を取らずにコミット・push・PR 作成まで進める**
  - ここでいうテストは、型チェック・lint・テスト。画面を変えたときはローカルでの動作確認も含む
  - テストが落ちたとき、または確認を省いたときは PR を出さずに報告する
  - ラベルなど判断が割れるところは、PR 本文と報告に書いておく
- **下書き（Draft）にしない**。最初から Ready for review で作る
- Ready にすると auto-merge（`.github/workflows/auto-merge.yml`）が予約され、
  CI が通りしだい squash でマージされる。Draft のままだと auto-merge が動かず止まる
- 人の目を通したいものだけ、依頼されたときに Draft にする

## 新しいアプリを足すとき

- **認証の要らないゲームはアプリを分けない**。`apps/games` に `/<name>` として足す
- **近い既存アプリを雛形にする**。D1 + Google ログインなら `apps/kcalog`（Void）。
  認証も DB も無いなら `apps/number-logic`（Void）。R2 に画像を置くなら `apps/sakelog`
- アプリに置くもの
  - `.claude/CLAUDE.md` と `README.md`。README にはデプロイ設定の表を載せる
    （直下の `CLAUDE.md` は Next.js が生成するため `.gitignore` で無視している）
  - Void のアプリ: `vite.config.ts` と `void.config.ts`（Worker の設定）、`src/env.ts`（secret の宣言）。
    実 ID と公開ホスト名はコミットせず、本番ビルドで Build variables から読む（ルート README の「void.config.ts」）。
    **`public/.assetsignore` に `.vite` を書かない**。Void は実行時に `/.vite/manifest.json` を静的アセットから読んで CSS と JS のタグを
    HTML に入れるので、外すと全ページの CSS と JS が消える。ビルドも CI も通り、本番の見た目で初めて分かる（number-logic・wordle・kcalog で踏んだ）。
    **`void.config.ts` と `src/db/schema.ts` はアプリのフォルダの外を import しない**（`../../scripts/d1.mjs` など）。`void deploy` は
    スキーマのずれを確かめるときにアプリのフォルダだけを `.void/deploy-drift-check/` に写して読むので、そこで見つからずにデプロイが止まる。
    `cf:build` も CI も通るので、マージ後の Workers Builds で初めて分かる（kcalog で踏んだ）。共有したい値は書き写し、テストで揃える。
    **テストを Void の規約のディレクトリ（`src/routes`・`src/pages`・`src/middleware`・`src/crons`・`src/queues`・`src/email`）の下に置かない**。
    Void はそこの `.ts` などを拡張子を問わずルートやジョブとして本番の Worker に入れ、`/api/auth/all.test` のような URL まで生える
    （lifelog・wifi-monitor で踏んだ。#226）。`src/routes` などを持つアプリには `src/server/route-files.test.ts` の見張りを置く。
    **better-auth の HTTP の入口（`src/routes/api/auth/[...all].ts` を置くなら）は Google からの戻り（`GET /api/auth/callback/google`）だけを通す**。
    ほかの入口（get-session など）は外に出さない。ログインの開始とログアウトは `auth.api` を直接呼ぶ
  - `.node-version`（いまは 24.23.0）。Workers Builds は Root directory（`apps/<name>`）のこれで Node を選ぶ。
    無いと古い Node（22.16）でビルドされ、設定ファイルを読めずに落ちる（`@cloudflare/vite-plugin` 2.0 と
    `cf` 1.0 は TypeScript の設定を Node の型の除去で読むため）。CI は Node 26 なので、この失敗は CI では見つからない
  - scripts の `cf:build` / `cf:deploy`。環境変数を読むなら `cf:check-env` も置き、両方の先頭で流す。
    Build command は全アプリ共通の `npm run cf:build`（Void でも `cf:check-env && vite build`）。
    Void の `cf:deploy` は `cf:check-env && void deploy --platform cloudflare`。`void deploy` が D1 のマイグレーションも当てるので、
    **`cf:deploy` に `db:migrate:remote` を入れない**
  - lint は eslint-config-next のまま使う（各アプリの `eslint.config.mjs`）。eslint-config-next は next を実行時に読むのに依存に宣言していないので、
    **ルートの `devDependencies` の `next` を消さない**。消すと CI の素の `npm ci` で全アプリの lint が落ちる（手元は古い node_modules が残っていて通る。#231）
  - Void のページ・認証・D1 の書き方は `apps/kcalog/.claude/CLAUDE.md` の「Void のアプリを書くとき」
  - `.gitignore` は `.env*`、`.void/`、`.void-wrangler.jsonc`、`.cloudflare/`。`void.lock.json` は無視しない（docs はコミットする前提）が、実 ID を入れたままコミットしない
- ルート README のアプリ一覧に行を足す

### Terraform に足すもの

Worker の Secret と Workers Builds の設定は `terraform/` で管理する（`terraform/README.md`）。

- `terraform/config_apps.tf` の `apps` と `custom_domain_apps` に行を足す。Root directory・Build command・
  Deploy command（`npm run cf:deploy`）・watch paths は全アプリ共通で、`main.tf` が組み立てる
- Secret と Build variables の名前を `config_apps.tf` に書き、値は人に `terraform.tfvars` へ書いてもらう
- D1 や R2（画像）を Terraform で持たせるなら `config_apps.tf` の `d1_databases` / `r2_buckets` に足す。
  **R2 の画像のカスタムドメインはダッシュボードで付けない**（import できない）。キャッシュのルールは
  cloud-management が持つので、そちらにもホスト名を足す
- **`wrangler secret put` は使わない。** Terraform の外で変えた Secret は差分にならず、次の apply で戻る
- `make plan` までは自分で確かめてよいが、`make apply` は人が実行する

### ダッシュボードで人がやること

リポジトリに残らないので、コマンドや値を提示して手でやってもらう。

- `npx cf d1 create`（既存の D1 は作り直さない）、Google OAuth の承認済みリダイレクト URI の登録
- Worker 名は `void.config.ts` の `cloudflare.name` と一致させる

### 最初のデプロイ

- **Terraform で新しく作った Worker** は、カスタムドメインが無いと最初のデプロイが `/__void/ready` の確認で止まる
  （Void はドメイン経由で新しい版を確かめてからドメインを付けるため。apps/todo で踏んだ）。
  `terraform/config_apps.tf` の `custom_domain_apps` に足して、apply でドメインを付けておく（`terraform/README.md` の「最初のデプロイ（Void のアプリ）」）。
  それでも止まったら、人が手元から一度だけ `npm run cf:deploy` を流す（本番へのデプロイなので、人の了承を取ってから行う）
- `void.lock.json` は Void が資源 ID を記録するファイルで、docs ではコミットする前提のため `.gitignore` に入れていない。
  この構成では ID を Build variables で渡すので何も記録されない見込みだが、増えたら実 ID が無いことを確かめてからコミットする

### 最初のデプロイの後

- ビルドログで、Deploy command が `npm run cf:deploy` になっていること、
  D1 を使うならマイグレーションが適用されたことを確かめる
- 本番でログインして、記録の作成まで通す。設定漏れはビルドが成功していても起きる
