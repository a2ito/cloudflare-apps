# CLAUDE.md

ログイン不要のプランニングポーカー「planning-porker」。[Void](https://void.cloud)（Vite ベース。React のページ）を
Cloudflare Workers で動かし、DB は D1 + Drizzle ORM。Durable Objects や WebSocket は使っていない
（複数人の同期は 3 秒ごとのポーリング）。
技術構成・セットアップ手順は `README.md` を読む。Void のページ・アクション・D1・デプロイの書き方は
`apps/kcalog/.claude/CLAUDE.md` の「Void のアプリを書くとき」に従う。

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

- **ルームの URL を知っていることが唯一の権限**。ログインは無い。
  参加者・投票を読む・書く・消すクエリは、必ず `roomId` を条件に入れる（`src/db/queries.ts`）。
  ID だけで引くと、別のルームのデータを URL 越しに触れてしまう
- **参加者は名前で識別する**。名前は `localStorage` の `planning-poker:<roomId>` に置くだけで、
  本人確認は無い（`src/lib/stored-name.ts`）。同じルームに同じ名前で入ると、新しい行は作らず既存の参加者になる
- **`participants` と `votes` は外部キーで繋がっていない**。`(room_id, 名前)` で紐づくだけなので、
  参加者を消すときは同じ条件で `votes` も消す（`leaveRoom`）。残すと幽霊の票が数えられる
- **90 日使われていないルームは消える**（`src/crons/expire-rooms.ts`。毎日 4:20 JST）。画面を開くと
  `getRoomData` が `rooms.last_used_at` を更新する（1 日 1 回まで）。ルームに紐づく表を足したら、ここでも消す
- 画面は loader が `RoomData`（`src/types/room.ts`）に整形した状態だけを見る。
  `votes` の `value` が null の行は未投票として返さない。`/api/room/[id]` も同じ整形を使う
- **票の値（`votes`）は Reveal するまで返さない**。それまでは誰が投票したか（`voted`）だけを返す。
  自分が選んだカードは `localStorage` に覚えて出す
- 他の人の操作は `PollingRefresher` の 3 秒ごとの `router.refresh()`（loader の読み直し）で拾う。
  ポーリングは参加者が 2 人以上で、タブが表示されているときだけ回す。自分の操作は、アクションが
  成功すると Void が loader を読み直すので、画面側で取り直さない
- ルームの操作（`src/pages/room/[id].server.ts` の `actions`）は本文が JSON。誤りは 422 のテキストで返す
  （`src/lib/room-input.ts`）。`useForm` を使うフォームは `useHydrated()` が true になるまで送信ボタンを無効にする
- テストは `src/` 直下（`pages.test.ts`）か `src/db/`、`src/lib/`、`src/server/` に置く。`src/pages/` や `src/crons/` に置かない
- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## デプロイ設定

- Worker の設定は `void.config.ts`。実 ID（`D1_DATABASE_ID`）と公開ホスト名（`APP_HOSTNAME`）は
  `build` / `deploy` / `--remote` のときだけ環境変数から読む。`void.config.ts` と `src/db/schema.ts` は
  アプリのフォルダの外を import しない（`src/server/void-config.test.ts` が確かめる）
- マイグレーションは `src/db/migrations`。`void deploy` が当てる（`cf:deploy` に `db:migrate:remote` を入れない）。
  ローカルは `npm run db:migrate:local`
- `deploy.cloudflare.mode: "atomic"` は使わない。workers.dev は無効

## スキーマ変更

- `npm run db:generate`（`void db generate`）で生成する。`src/db/migrations/` の SQL とスナップショットは手で書かない
  （Prettier の対象外にしてある）
- **消す変更は 2 回に分ける**（expand / contract）
