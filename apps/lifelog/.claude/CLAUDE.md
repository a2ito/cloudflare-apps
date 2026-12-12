# CLAUDE.md

写真付きの日記から始めるライフログアプリ「lifelog」。[Void](https://void.cloud)（Vite ベース。React のページ）を Cloudflare Workers で動かす。
DB は D1、写真は R2、認証は better-auth + Google OAuth を使う。
技術構成・セットアップ手順・設計の背景は `README.md` を読む。

このファイルには、毎回思い出してほしい約束だけを書く。

Void のページ・認証・D1・デプロイの約束は `apps/kcalog/.claude/CLAUDE.md` の「Void のアプリを書くとき」と同じ。
このアプリ固有の点だけをここに書く。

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

ビルドとスモークテストは CI と同じ仮の環境変数で流す。

```bash
export D1_DATABASE_ID=00000000-0000-4000-8000-000000000000 APP_HOSTNAME=placeholder.example.com
npm run cf:build && ../../scripts/smoke-test.sh
```

## コードの約束

- **日記は持ち主で絞る**。`entries` を読む・書く・消すクエリは必ず `user_id` を条件に入れる。
  写真は `entries` と結んで持ち主を確かめる（`getOwnedPhoto` / `getOwnedPhotoByKey`）
- **写真は公開しない**。`photoUrl()` は必ず `/api/photos` を返す。sakelog のように R2 の
  カスタムドメインから配ると、URL を知っていれば誰でも取れてしまう
- **日時（`happened_at`）は日本時間の壁時計時刻の文字列**。「いま」は `src/lib/datetime.ts` の
  `nowWallClock()` で決める。`new Date()` をそのまま使うと 9 時間ずれる
- **写真は日記を書き込む前に `validatePhotos` で確かめる**。本文だけ保存されて二重登録になるのを防ぐ
- **写真の実体は R2、DB にはキーのみ**。削除時はアクション側でキーを集めてから R2 を消す
- **ページアクション・写真の配信は、ミドルウェアに加えて `requireUser(c)`（`src/server/session.ts`）でもう一度ログインを確かめる**
- **loader の戻り値に持ち主の id（`userId`）や R2 のキーを入れない**。画面に要る列だけを `src/server/views.ts` で選ぶ
  （SSR の埋め込み JSON と JSON 取得でブラウザに渡る）。`src/pages.test.ts` が見張る
- **写真は `<form>` の素の multipart ではなく、`useForm` の `photos`（File の配列）で送る**。
  サーバは `withValidator` の本文から `readPhotoFiles` で File だけを拾う（`src/lib/entry-input.ts`）
- **`src/lib/` のうちクライアントから読むもの**（`photo-limits` / `limits` / `shrink-image` /
  `image-size` / `clipboard` / `form`）は env にも drizzle にも触れない
- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## テスト

- Vitest。拾うのは `src/**/*.test.ts(x)`。`src/pages/`・`src/routes/`・`src/middleware/` にはテストを置かない
- D1 / R2 は Miniflare で本物を起動して検証する（`src/test/d1.ts`）。マイグレーションは
  `src/db/migrations/` の SQL をそのまま適用する
- loader・アクションは context の必要な部分だけ作って直接呼ぶ（`src/test/context.ts`、`src/pages.test.ts`）。
  ログインの確認（`@/server/auth`）は `vi.mock` で差し替える
- DOM を動かすテストは持てない。コンポーネントは、壊れると気づきにくい約束だけを
  ソースを読む形のテストで守る（`photo-gallery.test.ts`、`confirm-action-button.test.ts`）

## スキーマ変更

- `npm run db:generate`（`void db generate`）で生成する。`src/db/migrations/` の SQL とスナップショットは手で書かない
- **消す変更は 2 回に分ける**（expand / contract）
