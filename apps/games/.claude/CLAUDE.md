# CLAUDE.md

ログイン不要のブラウザゲーム集「games」。[Void](https://void.cloud)（Vite ベース。React のページ）を Cloudflare Workers で動かし、
1 つの Worker に複数のゲームを載せて `/<name>` で出し分ける。DB と認証は無い。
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

# 以降はこのディレクトリで。vite build は型を見ないので typecheck を別に流す
npm run lint && npm run format && npm run typecheck && npm test && npm run cf:build
```

## ゲームを足すとき

- **認証の要らないゲームはアプリを分けず、ここに `/<name>` として足す**
- `src/pages/<name>/` に `layout.tsx`・`index.tsx`・`globals.css` を置く。layout は `./globals.css` を import する
- ブラウザでだけ動かすゲームは `clientOnly(() => import(...))`（`src/components/client-only.tsx`）で包む
- components と lib は `src/games/<name>/`、説明は `src/games/<name>/README.md`、画像は `public/<name>/`
- 一覧に足す場所は `src/lib/games.ts` の `GAMES`（トップの一覧・マニフェストの shortcuts・head をここから作る）、
  このアプリの README の表、ルート README のアプリ一覧の呼び名

## コードの約束

- **ゲームごとに layout と CSS を分ける**。`globals.css` の中身がゲームごとに違い、
  まとめると互いに干渉する。トップやゲーム間のリンクが `@void/react` の `<Link>` ではなく `<a>` なのもこのため（フルリロードで CSS を入れ替える）
- **ルート直下に動的ルート（`/[game]` など）を置かない**。`public/` の静的ファイル（`/robots.txt`、`/sw.js`）が
  先にそのルートに拾われて 404 になる（wordle・dev-toolbox で踏んだ）。`src/lib/games.test.ts` が確かめる
- タイトル・アイコン・`<html lang>`・`<body>` の class は layout から返せないので `src/lib/games.ts` に書き、
  `src/middleware/game-head.ts` が URL から入れる
- **全ゲームで同じオリジンを共有する**。localStorage / sessionStorage のキーには
  `<name>:` を付けて `src/games/<name>/lib/storage-keys.ts` に置き、Cookie は `path` を
  ゲームのパスに絞る。読み書きは `src/lib/storage.ts` を使う（使えない環境でも落とさない）
- **認証や秘密を扱うものはここに入れない**。1 つの XSS が全ゲームに及ぶため
- **ゲームの規則は `src/games/<name>/lib/` の純粋関数に置く**。乱数は `rand` / `rng` を
  引数で受ける（既定は `Math.random`）。テストで種を固定して盤面を再現するため
- **`public/` の画像は URL ごとにキャッシュ優先で返す**（`public/sw.js`）。同じ URL のまま
  中身を差し替えると、一度開いた人には古いまま出る。ファイル名を変えるか `CACHE` の版を上げる
- **`public/.assetsignore` で `.vite/` を除外しない**。Void は実行時に ASSETS から `/.vite/manifest.json` を読んで
  `<link rel=stylesheet>` と `<script>` を HTML に入れる。除外すると `vite preview` で CSS と JS が全部消える
- Service Worker は画面をネットワーク優先にしている。`/assets/`（Void のハッシュ付きファイル）はキャッシュ優先。本番でだけ登録し、開発中は消す
  （古い JS がキャッシュから返って編集が反映されなくなるため）

- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

- デプロイは Void（`cf:deploy` = `void deploy`）。Worker の設定は `void.config.ts`（アプリの外を import しない。テストで確かめる）。
  `deploy.cloudflare.mode: "atomic"` は使わない
- 全リクエストが先に Worker を通る。404 は Void の既定のページ（英語）
- Node は 24.22 以上が要る（Void の要件。`.node-version`）

## テスト

- Vitest。拾うのは `src/**/*.test.ts(x)`。`src/pages/`・`src/routes/`・`src/middleware/` にテストを置かない（画面・ルートとして読まれる）
- `src/lib/games.test.ts`（一覧・head・マニフェスト・動的ルートが無いこと）、`robots.test.ts`（`public/robots.txt`）、
  `void-config.test.ts`、`src/games/hexspin/lib/game.test.ts`。
  規則のテストは種を固定した乱数（mulberry32）を `lib/` の関数に渡して書く
