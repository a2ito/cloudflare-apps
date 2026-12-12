# CLAUDE.md

自分専用の todo アプリ「todo」。[Void](https://void.cloud)（Vite ベース。React のページ）を Cloudflare Workers で動かし、
DB は D1、添付は R2（非公開）、認証は better-auth + Google OAuth。
技術構成・セットアップ手順は `README.md` を読む。

apps/kcalog を雛形にしている。Void のページ・認証・D1 の書き方は `apps/kcalog/.claude/CLAUDE.md` の
「Void のアプリを書くとき」に従う。

このファイルには、毎回思い出してほしい約束だけを書く。

## PR の出し方

- **下書きにしない**。最初から Ready で作る
- **ラベルを必ず付ける**
  - 種別（1 つだけ）: `feature`
  - サブ種別（1 つだけ・該当すれば）: `bugfix` / `refactoring`
  - `ai-assisted` は必ず。人がコードを手で直していなければ `ai-generated` も
  - 脆弱性対応のパッケージ更新は `security-dependency-update`
- コミットメッセージ・PR・コード内のコメントは日本語で書く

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

- **todo は持ち主で絞る**。`todos` を読む・書く・消すクエリは必ず `user_id` を条件に入れる。
  コメントと添付は `ownedTodoIds`（`src/db/queries.ts`）で持ち主の todo に絞る。URL の todo の ID と
  本文のコメント・添付の ID の両方を条件に入れる（自分の todo の URL から他人のコメントを消させない）
- **loader は画面に要るものだけを返す**（`src/server/views.ts`）。`userId` と R2 のキー（`r2Key`）を
  ブラウザに渡さない。`src/pages.test.ts` が戻り値のキーを見張る
- **添付の形式は中身で決める**（`sniffContentType`）。`File.type` は信じない。配信は
  `/api/attachments/[id]` だけで、R2 に公開ドメインを付けない
- **添付は、確かめてから書く**。`prepareUploads`（R2 にも D1 にも書かない）→ `storeUploads`。
  新規作成では todo を作る前に確かめる
- **R2 の実体は cascade で消えない**。todo・添付を消すアクションが `deleteObjects` で消す
- 「今日」は `src/lib/date.ts` の `today()`（日本時間）を loader で決めて props で渡す。
  コメントなどの時刻も loader で日本時間の文字列にしてから渡す（SSR とハイドレーションでずれないように）
- 入力の検証は `src/lib/todo-input.ts`（zod）。誤りは先頭のメッセージだけを 422 のテキストで返し、
  画面（`form.error`）がそのまま出す
- モバイルが主。押す場所は 44px 前後を確保し、入力欄の文字は 16px（`text-base`。iOS が拡大しないように）。
  画面の下に固定するものは `env(safe-area-inset-bottom)` を足す
- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない
