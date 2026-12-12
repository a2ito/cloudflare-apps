# CLAUDE.md

家系図アプリ「family-tree」。[Void](https://void.cloud)（Vite ベース。React のページ）を Cloudflare Workers で動かし、
DB は D1、認証は better-auth + Google OAuth。グラフは React Flow + dagre。
Void のアプリの書き方（ページ・認証・ガード・D1・デプロイ）は `apps/kcalog/.claude/CLAUDE.md` の「Void のアプリを書くとき」。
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
npm ci

# 以降はこのディレクトリで。typecheck は void prepare で型（.void/）を作ってから走る
npm run lint && npm run format && npm run typecheck && npm test
```

## コードの約束

- **家系図の中身に触るときは、必ず先に権限を確かめる**。ページのアクションは `accessFromBody`（treeId は本文ではなく URL の `[id]` で上書きされる）、
  ページの loader は `treeAccessFromParam` を通す（メンバーでなければ 404）。人物・つながりのクエリは `tree_id` を条件に入れ、
  別の家系図の人物の ID を混ぜられても触らない
- **権限はメール（小文字）で持つ**。`users.id` では判定しない
- **つながりを足す前に `src/lib/relations.ts` で確かめる**（親は 2 人まで・一周しない・先祖と配偶者にしない）
- **人物とつながりを一緒に作るときは 1 つの batch** にする（`createRelative`）。途中で失敗して
  つながりの無い人物が残らないように
- **D1 は 1 文 100 バインドまで**。`inArray` に件数の読めない配列を渡さない（Miniflare では落ちない）
- **loader の戻り値に持ち主の id（`userId` など）を入れない**。画面に要る列だけを返す（`src/pages.test.ts` が見張る）
- **React Flow の nodes は `useNodesState` で持つ**。作り直した配列を直接渡すと、測ったノードの大きさが
  捨てられ、更新のあとに線が一部描かれなくなる
- **フォームは `submitForm`（`src/components/ui.tsx`）で送り、送信ボタンは `useHydrated()` が true になるまで無効にする**。
  `<form action>` のままだとエラーのときも入力が初期値に戻る。ハイドレーション前に送ると標準の GET 送信になり入力が消える
- **アクションを呼ぶ画面は `useMutation`（`src/lib/use-mutation.ts`）を通す**。断られたときも通信に失敗したときも `role="alert"` に出す
- **親子・配偶者の INSERT は、親の人数と重複を SQL の中でも確かめる**（`addParentLink` / `createRelative`）。
  同時に操作されると、アプリ側で確かめた時点の状態が古くなる
- `.tsx` から辿れるモジュールに `@/server/*`・`@/db`・`@/lib/cloudflare` を入れない（ブラウザ用のバンドルは `/assets/` でログイン無しに取れる）。
  共有する定数は `src/lib/constants.ts` に置く
- **`public/.assetsignore` を置かない**（`.vite` を外すと全ページの CSS と JS が消える。`src/server/assets.test.ts` が見張る）
- **`void.config.ts` と `src/db/schema.ts` はアプリのフォルダの外を import しない**（`void deploy` がフォルダだけを写して読む。`src/server/void-config.test.ts` が見張る）

- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## テスト

- Vitest。拾うのは `src/**/*.test.ts(x)`。テストは `src/pages/`・`src/routes/`・`src/middleware/` に置かない
- D1 は Miniflare で本物を起動して検証する（`src/test/d1.ts`）。マイグレーションは
  `src/db/migrations/` の SQL をそのまま適用する
- 別の人として操作するときは `src/test/action-mocks.ts` の `actAs` を使う（アクションの第 1 引数に `currentUser()`）
- 画面の loader・アクションは `src/pages.test.ts` が context を作って直接呼ぶ（`src/test/context.ts`）

## スキーマ変更

- `npm run db:generate`（`void db generate`）で生成する。`src/db/migrations/` の SQL とスナップショットは手で書かない
- **消す変更は 2 回に分ける**（expand / contract）
