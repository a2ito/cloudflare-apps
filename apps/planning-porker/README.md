# planning-porker

ログイン不要のプランニングポーカー。ルームを作って URL を共有し、全員が見積もりを選んでから Reveal でそろって開く。

公開 URL: https://porker.a2ito.work

## 設計メモ

- **ルームの URL を知っていることが唯一の権限**。ログインは無い。参加者・票を読む・書く・消すクエリは必ず `roomId` を条件にする
- **参加者は名前で識別する**。名前はブラウザの `localStorage`（`planning-poker:<roomId>`）に置くだけで、本人確認は無い。
  同じ名前で入ると、新しい行は作らず既存の参加者になる
- **他の人の操作はポーリングで拾う**。参加者が 2 人以上で、タブが表示されているときだけ 3 秒ごとに画面（loader）を読み直す。
  Durable Object や WebSocket は使わない（D1 だけで動く）

## 技術構成

| 領域           | 採用技術                                                  |
| -------------- | --------------------------------------------------------- |
| フレームワーク | [Void](https://void.cloud)（Vite ベース。React のページ） |
| 実行環境       | Cloudflare Workers（`void deploy`）                       |
| DB             | Cloudflare D1 + Drizzle ORM                               |
| UI             | Tailwind CSS v4（`@tailwindcss/vite`）                    |
| テスト         | Vitest + Miniflare（本物の D1 を起動して検証）            |

## ディレクトリ構成

```
src/
├─ pages/        画面。index（ルームを作る）、room/[id]（<パス>.server.ts が loader とアクション）
├─ crons/        90 日使われていないルームを消す（毎日 4:20 JST）
├─ routes/api/   ルームの状態を JSON で返す（room/[id]）
├─ db/           schema.ts・queries.ts・migrations/（drizzle-kit の出力）
├─ components/   クライアントコンポーネント
└─ lib/          入力の検証（room-input）、参加者名の置き場所（stored-name）など
public/          robots.txt（AI クローラを断る）、_headers
```

## セットアップ

このアプリはモノレポ [cloudflare-apps](../../README.md) の一部。**依存はリポジトリ直下でまとめて入れる**
（lockfile はルートに 1 つしかないため、このディレクトリで `npm ci` は通らない）。Node は 24.22 以上（`.node-version`）。

```bash
# リポジトリ直下で
npm ci

# 以降はこのディレクトリで。ローカル D1（.void/ の下）にマイグレーションを適用
npm run db:migrate:local

npm run dev
```

## よく使うコマンド

| コマンド                                | 用途                                                              |
| --------------------------------------- | ----------------------------------------------------------------- |
| `npm run dev`                           | 開発サーバ                                                        |
| `npm test`                              | テスト（Miniflare で D1 を起動）                                  |
| `npm run lint` / `typecheck` / `format` | 静的チェック（typecheck は `void prepare` で型を作ってから走る）  |
| `npm run db:generate`                   | スキーマ変更からマイグレーション SQL を生成（`void db generate`） |
| `npm run db:migrate:local`              | ローカル D1 にマイグレーションを適用                              |
| `npm run build` / `npm start`           | ビルドして Workers ランタイムでローカル確認                       |
| `npm run cf:deploy`                     | Cloudflare へデプロイ（本番の環境変数が要る）                     |

## デプロイ

main への push を Cloudflare の [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
が検知し、ビルドしてデプロイする。設定は [terraform/](../../terraform) が持つ。

| 項目              | 値                                            |
| ----------------- | --------------------------------------------- |
| Root directory    | `apps/planning-porker`                        |
| Build command     | `npm run cf:build`                            |
| Deploy command    | `npm run cf:deploy`                           |
| Git branch        | `main`                                        |
| Build watch paths | `apps/planning-porker/*`、`package-lock.json` |
| Build variables   | `D1_DATABASE_ID`, `APP_HOSTNAME`              |

Worker の設定は `void.config.ts`。実 ID と公開ホスト名はリポジトリに含めず、これらの変数から読む。
読むのは `vite build`・`void deploy`・`void db ... --remote` のときだけで、手元の開発（`vite dev`）では
シェルに入っていても使わず、ローカルの値に固定する。
未設定のまま `cf:build` / `cf:deploy` を流すと、最初に止まる（`../../scripts/check-cf-env.mjs`）。
Secret は無い。

- **マイグレーションは `void deploy` が当てる**（コードを切り替える前。適用前に D1 の復元点を保存する）。
  適用の記録は旧版と同じ `d1_migrations` 表（`void.config.ts` の `migrations_table`）なので、
  wrangler（cf）で当ててきた本番の D1 に続きから当たる。適用からデプロイ完了までの数分間は
  「新しいスキーマ + 古いコード」が同時に存在するため、カラムやテーブルを消す変更は 2 回に分けて出す（expand / contract）。
- **workers.dev とプレビュー URL は使わない**。`void deploy` は新しい版に流量を回す前に `/__void/ready` を確かめる。
  workers.dev が無いので、`routes` の最初のカスタムドメイン経由で確かめ、確かめられなければ前の版に戻す。
  `deploy.cloudflare.mode: "atomic"` は使わない。
- Build command（`cf:build`）は CI のビルドとスモークテストでも使うので、ビルドするままにしてある。
  Workers Builds では `void deploy` も中でビルドするので、ビルドは 2 回走る。
- `void.lock.json` は `vite build` / `vite dev` のたびに書き換わりうる。実 ID が入ったものをコミットしない。
