# CLAUDE.md

商品ごとに店舗別の価格を記録し、単価で最安値を比べるアプリ「price-tracker（最安値メモ）」。
Void（`void` / `@void/react`）を Cloudflare Workers で動かし、DB は D1 + Drizzle ORM、画像は R2、
認証は better-auth + Google OAuth（`ALLOWED_EMAILS` の許可リスト）。ビルドは Vite、デプロイは `void deploy`。
技術構成・セットアップ手順は `README.md` を読む。

このファイルには、毎回思い出してほしい約束だけを書く。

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

# typecheck は void prepare で型（.void/*.d.ts）を作ってから走る
npm run lint && npm run typecheck && npm test
```

## コードの約束

- **ログインの確認と CSRF は `src/middleware/auth.ts`（グローバル）が見る**。ガードの外に出すのは
  `src/server/guard.ts` の決まったパスだけ。`/api/` 配下の未ログインは 302 でなく 401。書き込むアクションは
  `defineFormAction` が `requireUser()` で二重に確かめる。`requireUser` は liftlog と同じ形（`!== undefined` で返す）。
  データに持ち主の列は無く、許可された全員で共有する。loader の戻り値に userId を載せない（`src/pages.test.ts`）
- **フォームは `useActionForm` + `action()`**。`useForm` は FormData を無視するので使わない。送信ボタンは
  `useHydrated()` が真になるまで無効にする（`SubmitButton`）。失敗は `role="alert"` で出す
- **最安値は荷姿ごとに判定する**。荷姿をまたぐと大容量が常に勝つため。
  「同じ店の最新の記録だけをアクティブにする」判定は `queries.ts` の SQL と `src/lib/price.ts` の
  `activeRecordIds()` の 2 か所にある。変えるときは両方そろえる
- **価格は税込の円の整数**。単価の計算は `src/lib/price.ts` に寄せる
- **フォームから受けた ID は親子関係を確かめる**。`createRecord` は荷姿がその商品のものかを見てから書く
- **R2 の画像は DB を更新したあとに `releaseImage()` で手放す**。移行 0005 で複数の行が同じキーを
  指していることがあり、参照が残っているうちは消さない
- **画像は URL を知っていれば認証なしで取れる**。キーが UUID v4 で推測できないことに頼っている。
  キーの作り方を変えない
- **`imageUrl()` は例外を投げない**。`NEXT_PUBLIC_IMAGES_BASE_URL` は `vite build` 時に埋め込まれ、
  無ければ `/api/images` へ落とす。投げると本番のトップページが 500 になった
- **クライアントコンポーネントは `imageUrl()` を `@/lib/image-url` から読む**。`@/lib/images` は
  env（`cloudflare:workers`）に触れるため、クライアントから読むとビルドが落ちる
- **D1 は 1 文のバインド変数が 100 まで**。商品 ID を `IN` で渡さず、商品と同じ条件で絞って引く
- 順序が要る複数の更新は `db.batch` で 1 つのトランザクションにする（`mergeProduct` を参照）
- 外部リンクは http / https だけを通す（`isSafeExternalUrl`）。`javascript:` などを弾くため
- 記録日は `YYYY-MM-DD` の文字列
- Service Worker（`public/sw.js`）は `/assets/` しかキャッシュしない。私的なデータを端末に残さず、
  古い価格を見せないため
- アクションの本体は `src/server/actions/`（FormData を受けて `ActionResult` を返す）。ページの
  `.server.ts` は `defineFormAction` で包むだけにする

- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## テスト

- Vitest。拾うのは `src/**/*.test.ts` のみ
- D1 / R2 は Miniflare で本物を起動して検証する（`src/test/d1.ts`）。マイグレーションは
  `src/db/migrations/` の SQL をそのまま適用する
- アクション・loader は `@/db`・`@/lib/cloudflare`・`@/server/auth` だけをモックし、`fakeContext`（`src/test/context.ts`）で呼ぶ。
  `vi.mock` は各テストファイルのトップレベルに書く
- テストを `src/pages`・`src/routes`・`src/middleware` に置かない（ルートとして拾われる）

## デプロイ設定

- **Worker の設定は `void.config.ts`**（`src/db/schema.ts` とともにアプリの外を import しない。デプロイ前の差分確認がコピーして読むため）。実 ID と公開ホスト名はリポジトリに含めず、
  本番のビルドのときだけ Workers Builds の Build variables から読む
- 本番のビルドで読む環境変数を足したら、`cf:check-env` の引数・README の表・
  Build variables（`terraform/config_apps.tf`）・`.github/workflows/ci.yml` の `env` をそろえる。
  どれかが欠けるとビルドが落ちる

## スキーマ変更

- `npm run db:generate` で生成する。`src/db/migrations/` のスナップショットは手で書かない。消す SQL は先頭行に `-- void:allow-destructive` が要る
- データを動かす移行（0005・0008 など）は SQL を書いている。移行前の状態から
  `createTestEnvUpTo` で検証する（`src/db/migration.test.ts`）
- `void deploy` が本番 D1 へのマイグレーションを先に流す。**消す変更は 2 回に分ける**（expand / contract）
