# CLAUDE.md

同じカテゴリの商品をスペックと価格で比べるアプリ「spec-compare」。[Void](https://void.cloud)（Vite ベース。React のページ）を
Cloudflare Workers で動かし、DB は D1、画像は R2、認証は better-auth + Google OAuth。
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
export D1_DATABASE_ID=00000000-0000-4000-8000-000000000000 APP_HOSTNAME=placeholder.example.com \
  NEXT_PUBLIC_IMAGES_BASE_URL=https://images.example.com
npm run cf:build && ../../scripts/smoke-test.sh
```

## コードの約束

- **比較の計算（絞り込み・並べ替え・最良値・順位・コスパ）は `src/lib/compare.ts` に閉じ込める**。
  DB を触らない純粋な関数にしてテストする
- **スペック値はカテゴリの項目から読む**。フォームの `spec_<id>` を拾うときは `listFields` で
  そのカテゴリの項目を引いてから `parseSpecValues` に渡す。送られてきた id をそのまま信じない
- **D1 は 1 文のバインド変数が 100 まで**。商品 ID を `IN` で渡さず、カテゴリで絞って引く。
  まとめて入れるときは行を分ける（`products.ts` の `SPEC_INSERT_CHUNK`）
- **R2 の画像は DB を更新したあとに消す**。先に消すと、失敗したときに画像の無い商品が残る
- **日付は文字列**（`2026-10-12`）。「今日」は `src/lib/date.ts` の `today()` で日本時間から決める
- **ページアクションは `pageAction()` で包む**（`src/server/page-action.ts`）。ログインの再確認と、
  JSON / multipart の読み分け、入力の誤り（422）・画面の移動（redirect）への変換をそこで持つ。
  `src/server/actions/` の関数は `FormData` を受けて `ActionOutcome`（ok / error / redirect）を返すだけにする
- **loader にユーザの識別子（userId・メール）を載せない**。画面に要る列だけを詰め替えて返す
  （`src/pages.test.ts` が見ている）。`Map` は JSON に載らないので組の配列で渡す
- **`/api/` 配下は未ログインなら 401**（ログイン画面への 302 にしない）。ログインのガードの例外は
  `GET /api/auth/callback/google` と、ログイン前に要る静的ファイルだけ（`src/server/guard.ts`）
- **フォームの送信ボタンは `useHydrated()` が true になるまで無効にする**
  （JS が載る前に押すと、ページごと再読み込みされて入力が消えるため）

- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## テスト

- Vitest。拾うのは `src/**/*.test.ts` のみ
- D1 / R2 は Miniflare で本物を起動して検証する（`src/test/d1.ts`）。マイグレーションは
  `src/db/migrations/` の SQL をそのまま適用する

## スキーマ変更

- `npm run db:generate` で生成する。`src/db/migrations/` の SQL とスナップショットは手で書かない
- **消す変更は 2 回に分ける**（expand / contract）
