# CLAUDE.md

お酒の記録アプリ「さけログ」。Void（Vite ベースの React フレームワーク）を Cloudflare Workers で動かし、
DB は D1、写真は R2 に置く。認証は better-auth + Google OAuth。
技術構成・セットアップ手順・設計の背景は `README.md` を読む。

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
- Ready にすると auto-merge が予約され、`quality` と `build` が通りしだい squash で
  マージされる。人の目を通したいものだけ Draft にする

## push する前に通すもの

```bash
npm ci

# typecheck は void prepare で型（.void/）を作ってから走る
npm run lint && npm run format && npm run typecheck && npm test
```

ページやクライアントコンポーネントを触ったときは、CI と同じダミー値で `cf:build` も通す
（`D1_DATABASE_ID=x APP_HOSTNAME=x.example.com NEXT_PUBLIC_PHOTOS_BASE_URL=https://p.example.com npm run cf:build`）。
サーバ専用のモジュールをクライアントから読んでしまう壊れ方は、型チェックでは出ない。

## コードの約束

- **価格は最小通貨単位の整数**（`price_minor`）。浮動小数の誤差を持ち込まない。
  価格が無いときは通貨も残さない
- **日付は 2 種類**。`drunk_at` は飲んだ日（変換しない・`null` は未開栓）、`created_at` /
  `updated_at` は監査用の UTC
- **評価の軸は `src/lib/ratings.ts` の 1 か所**。DB の列・フォーム・表示をここから
  組み立てる。軸を足すときはここと `src/db/schema.ts` を直す。未評価は `null`
- **種類の定義は `src/lib/categories.ts` の 1 か所**。保存する値・入力欄・一覧のタブ・
  ガイド画面をここから組み立てる。種類を増やすのはこの配列に 1 つ足すだけ
- **種類ごとの項目は、その種類で意味を持つものだけ保存する**（`allowsField`）。
  フォームに出していない値が送られても捨てる。種類を変えたときに前の値を残さないため
- **材料は別テーブル**（`drink_ingredients`）。品種・ホップ・酒米・ボタニカルを同じ形で持つ。
  入力はカンマ区切り 1 欄で受け、`src/lib/ingredients.ts` で分解する。書いた順が表示順
- **ガイド（`/guide`）は `categories.ts` の note から作る**。解説を別に持たない
- **外部から貼られた URL は検証してから出す**（`src/lib/shop-url.ts`）。そのまま
  リンクにすると `javascript:` を踏ませられる
- **写真の実体は R2、DB にはキーのみ**。外部キーの cascade では R2 は消えないので、
  削除時はアクション側でキーを集めてから消す
- **`src/lib/` は Cloudflare の env に触れるものと触れないものを分ける**。
  クライアントから読むモジュール（`photo-limits` / `categories` / `ratings` /
  `ingredients` / `shop-url` など）は
  env にも drizzle にも触れない。触れるもの（`photos` / `cloudflare`）を
  `.tsx` から辿れる場所で import するとビルドが壊れる
- **loader の戻り値に持ち主の id（`authorId` / `userId`）を入れない**。画面用の型（`DrinkView` /
  `DrinkCardView`）を返す。SSR の埋め込み JSON でブラウザに渡るため（`pages.test.ts` が検証）
- **`/api/` の未ログインは 401**（ログイン画面へ 302 にしない）。better-auth の入口は Google の戻り
  （`/api/auth/callback/google`）だけ。ガードの例外もそこだけ（`src/server/guard.ts`）
- **`public/.assetsignore` に `.vite` を書かない**。Void が実行時に読む（`assets.test.ts`）
- **`action()` で呼ぶボタンは失敗を `role="alert"` で出す**（`ActionButton`）
- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## テスト

- Vitest。環境は node で、拾うのは `src/**/*.test.ts` のみ（`.tsx` は拾わない）。
  `src/pages/` `src/routes/` `src/middleware/` にはテストを置かない（Void がルートにしてしまう）
- D1 / R2 は Miniflare で本物を起動して検証する（`src/test/d1.ts`）。
  マイグレーションは `src/db/migrations/` の SQL をそのまま適用するので、本番とスキーマがずれない
- DOM を動かすテストは持てない。コンポーネントは、壊れると気づきにくい約束だけを
  ソースを読む形のテストで守る（`drink-form.test.ts` / `photo-gallery.test.ts`）

## スキーマ変更

- `npm run db:generate` で生成する。`src/db/migrations/` の SQL とスナップショットは手で書かない
- **消す変更は 2 回に分ける**（expand / contract）。マイグレーションはデプロイの
  直前に当たるため、「新しいスキーマ + 古いコード」が数分間同時に存在する
