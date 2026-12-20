# CLAUDE.md

自分専用の資産管理アプリ「資産ログ（asset-log）」。[Void](https://void.cloud)（Vite ベース。React のページ）を
Cloudflare Workers で動かし、DB は D1、認証は better-auth + Google OAuth。
技術構成・セットアップ手順は `README.md` を読む。

apps/todo を雛形にしている。Void のページ・認証・D1 の書き方は `apps/kcalog/.claude/CLAUDE.md` の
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

- **口座は持ち主で絞る**。`accounts` を読む・書く・消すクエリは必ず `user_id` を条件に入れる。
  残高（`snapshots`）は `ownedAccountIds`（`src/db/queries.ts`）で持ち主の口座に絞る。
  月の保存は `parseMonthEntries` が持ち主の口座の一覧と突き合わせてから書く
- **loader は画面に要るものだけを返す**（`src/server/views.ts`）。`userId` をブラウザに渡さない。
  `src/pages.test.ts` が戻り値のキーを見張る
- **金額は円の整数**。入力欄の文字列は `parseYen`（`src/lib/money.ts`）で読む（桁区切り・円記号・全角数字を受け付ける）。
  負債は正の数で持ち、純資産で引く
- **積立は記録として書き込まない**。入力画面の初期値を `prefillMonth`（`src/lib/prefill.ts`）が計算する。
  集計（推移・含み益・配分）は `summarize`（`src/lib/summary.ts`）。どちらも純粋な関数にしてテストで固める
- 「今月」は `src/lib/month.ts` の `currentMonth()`（日本時間）を loader で決めて props で渡す（SSR とハイドレーションでずれないように）
- 入力の検証は zod（`src/lib/account-input.ts`・`month-input.ts`）。誤りは先頭のメッセージだけを 422 のテキストで返し、
  画面（`form.error`）がそのまま出す
- Void は 1 ページに `action` と `actions` を同時に置けない。口座を使わなくする・消す操作は詳細ページ（`/accounts/[id]`）の `actions`
- モバイルが主。押す場所は 44px 前後を確保し、入力欄の文字は 16px（`text-base`。iOS が拡大しないように）。
  画面の下に固定するものは `env(safe-area-inset-bottom)` を足す
- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない
