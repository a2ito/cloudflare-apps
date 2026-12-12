# CLAUDE.md

毎日 1 問の英単語当てゲーム「wordle」。[Void](https://void.cloud)（Vite ベース。React のページ）を Cloudflare Workers で動かす。
DB も認証も無く、遊んだ結果はブラウザの `localStorage` にだけ残す。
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
npm run lint && npm run format && npm run typecheck && npm test && npm run build
```

## コードの約束

- **単語リストは `src/server/daily-word.ts` にだけ置く**。`.tsx` から import すると
  全単語がブラウザ用のバンドルに載る。ただし当日の答えは API の応答で見えるので、秘密ではない
- **単語はすべて小文字の 5 文字**。入力は小文字に揃えて比べている
- **単語リストを足す・並べ替えると、その日の答えが変わる**。出題は日付の種から
  リストの添字を引くだけなので、長さが変われば別の単語になる。遊んでいる途中の人の答えもずれる
- **日付は UTC で決まる**。サーバの出題（`dailyWord` が `getUTC*` で読む）とクライアントの保存キー
  （`wordle-<toISOString の日付>`）がどちらも UTC でそろっている。片方だけ日本時間にすると食い違う
- 盤面の保存はゲームが終わったときだけ行う。保存の形（`SavedState`）を変えると、
  既存の保存データは検証なしで読み込まれるので、古い形も読めるようにする
- **言語ごとにページを置く（`src/pages/ja.tsx` / `en.tsx` とそれぞれの `.server.ts`）。`/[lang]` の動的ルートにしない**。
  動的ルートだと `/robots.txt` のような静的ファイルまで先にそのページに拾われて 404 になる（確かめた）。
  言語以外のパス（`/phpinfo` など）は Void の既定の 404（英語）になる
- 画面の文言は `src/locales/<lang>/common.json` から読む。言語を足すときは `src/i18n/lang.ts` の `LANGS`、
  `src/server/lang-page.ts`、ページ 2 ファイルをそろえる（`src/server/pages.test.ts` が見ている）
- `/` は `src/routes/index.ts` で `/en` へ 307
- `void.config.ts` はアプリのフォルダの外を import しない（`void deploy` がアプリのフォルダだけを写して読むため。
  `src/server/void-config.test.ts` が見ている）
- テストは `src/pages/`・`src/routes/`・`src/middleware/` に置かない（画面・ルートとして読まれてビルドが落ちる）
- `Header` の `ThemeToggle` は、ブラウザの配色設定を読んで `<html>` の `dark` クラスを切り替える。`dark:` の定義は `globals.css` の `@custom-variant`

- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## デプロイ設定

- デプロイは Void（`cf:deploy` = `void deploy --platform cloudflare`）。Worker の設定は `void.config.ts`（公開ホスト名もここ）。
  workers.dev を使わないので、新しい版はカスタムドメイン経由で `/__void/ready` を確かめてから切り替わる。
  `deploy.cloudflare.mode: "atomic"` は使わない
- ページを持つ Void のアプリは、静的ファイルも含めて全リクエストが先に Worker を通る（Void の仕様）
- `cf:build` は CI のビルドとスモークテスト用。Workers Builds では `void deploy` もビルドするので 2 回ビルドになる
- Node は 24.22 以上が要る（Void の要件。`.node-version`）
