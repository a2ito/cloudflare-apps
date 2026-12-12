# CLAUDE.md

Wi-Fi の通信状況を記録するアプリ「wifi-monitor」。[Void](https://void.cloud)（Vite ベース。React のページ）を
Cloudflare Workers で動かし、DB は D1、認証は better-auth + Google OAuth。
計測は端末のエージェントが行い、`POST /api/samples` に端末のトークンで送る。
技術構成・API・セットアップ手順は `README.md` を読む。

Void のページ・認証・D1・デプロイの書き方は `apps/kcalog/.claude/CLAUDE.md` の「Void のアプリを書くとき」と同じ。
このファイルには wifi-monitor 固有の約束だけを書く。

このファイルには、毎回思い出してほしい約束だけを書く。

置き場所がリポジトリ直下ではなく `.claude/` なのは、直下の `CLAUDE.md` を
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

- **端末は持ち主で絞る**。`devices` を読む・消すクエリは必ず `user_id` を条件に入れる。
  `samples` を端末単位で引くときは、先に `getDevice(db, userId, id)` で持ち主を確かめる
- **ネットワークも持ち主で絞る**。`networks` を読む・変えるクエリは `user_id` を条件に入れる。ネットワーク単位の計測は
  `getNetwork(db, userId, id)` で持ち主を確かめてから引く
- **トークンは保存しない**。DB にはハッシュ（`hashToken`）だけを書き、平文は発行した応答で 1 回だけ返す
- **計測時刻（`measured_at`）は UTC の ISO 文字列**（`toISOString()` の形）。文字列のまま比較・並べ替えするので、
  形をそろえずに入れると順序が狂う
- **受信 API の形は `src/lib/sample-schema.ts`**。エージェント（`agent/`）も同じものを使う。配った端末のエージェントは
  すぐには更新されないので、変えるときは後方互換にする（項目を足すなら省略可にする）
- **エージェントのテストの fixture に本物の SSID・BSSID を書かない**（リポジトリは公開）
- **D1 の 1 文のバインド変数は 100 個まで**。`samples` の一括挿入は `insertSamples` が 9 行ずつに分けている。
  列を足したら `ROWS_PER_INSERT` と、1 回の受信のクエリ数（Free プランは 1 起動 50 まで）を見直す
- **D1 は JS の数値を REAL で渡す**。SQL で整数の割り算をしたい値はバインドせず埋める（`getSeries` の区間幅）
- **`POST /api/samples` だけがログインのガードの外**（`src/server/guard.ts` の `isUnguarded`）。URL と認証方式（Bearer トークン）は
  配った端末のエージェントが使っているので変えない。ガードの外を増やすときはパスを 1 つずつ足し、`/api/` 全体は通さない
- **loader の戻り値に `user_id`・トークンのハッシュを入れない**。画面に要る列だけを選んで返す（`src/pages.test.ts` が見張る）
- トークンは端末の登録アクション（`src/pages/index.server.ts` の `create`、結果を返すので `reload: false`）が 1 回だけ返す
- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## テスト

- Vitest。拾うのは `src/**/*.test.ts(x)` と `agent/src/**/*.test.ts`。`src/pages/`・`src/routes/`・`src/middleware/` にはテストを置かない（画面・ルートとして読まれる）
- D1 は Miniflare で本物を起動して検証する（`src/test/d1.ts`）。マイグレーションは
  `src/db/migrations/` の SQL をそのまま適用する

## スキーマ変更

- `npm run db:generate`（`void db generate`）で生成する。`src/db/migrations/` の SQL とスナップショットは手で書かない
- **消す変更は 2 回に分ける**（expand / contract）
