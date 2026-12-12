# CLAUDE.md

エンジニア向けの小さな道具をまとめたアプリ「dev-toolbox」。[Void](https://void.cloud)（Vite ベース。React のページ）を
Cloudflare Workers で動かす。DB と認証は無い。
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

# 以降はこのディレクトリで。typecheck は void prepare で型（.void/）を作ってから走る
npm run lint && npm run format && npm run typecheck && npm test && npm run build
```

## コードの約束

- **道具はブラウザの中で完結させる**。`src/components/tools/` は入力をサーバーへ送らない。パスワードや JWT、鍵を貼る道具なので、送らないことが前提になっている
- **サーバーから外へ取りに行くのは OGP チェッカー（`/api/ogp-check`）だけ**。利用者が入れた URL を
  取りに行くときは、必ず `src/lib/outbound-url.ts` の `checkOutboundUrl` を通す。
  リダイレクトも自動で追わず、行き先を 1 回ずつ確かめる。localhost やメタデータのアドレスを
  狙った入力（SSRF）を防ぐため
- **乱数は `crypto.getRandomValues` を使う**（`src/lib/password.ts`）。`Math.random` は予測できる。
  範囲に落とすときは剰余バイアスを避けて引き直す
- **道具を足すときは 3 か所そろえる**。`src/config/tools.ts` の `ToolSlug` と `tools`、
  `src/i18n/messages/ja.ts` と `en.ts`、`src/pages/[lang]/tools/<slug>.tsx` と `<slug>.server.ts`。
  メッセージは `satisfies Record<ToolSlug, …>` なので、訳が欠けると型で落ちる
- **画面の文言は直書きせず i18n のメッセージに置く**。言語は `/ja`・`/en` の 2 つで、
  既定は `ja`（`src/i18n/config.ts`）

- コメントには「なぜそうなっているか」を書く。コードを読めば分かることは書かない

## Void の約束

- 画面は `src/pages/[lang]/...`。枠（サイドバー・ヘッダ・head）は `src/pages/[lang]/layout.tsx` に置き、
  文言と道具の一覧は `src/middleware/shell.ts` が shared に載せる（layout は loader の props を受け取れず、
  `useShared()` だけを読める）。枠をページの中に置くと遷移のたびに作り直され、サイドバーの開閉やテーマが戻る。
  知らない言語は loader が 404 にする。shared に載せるのは表示に要るものだけ（HTML に入る）。`.tsx` から `@/server/*` の値を import しない（型は可）
- **`src/pages/`・`src/routes/`・`src/middleware/` にテストを置かない**（すべて画面・ルートとして読まれる）。
  テストは `src/` 直下か `src/lib/`・`src/server/`・`src/i18n/` に置く
- **`/` の 307（言語の振り分け）は `src/middleware/locale.ts`**。Cloudflare Access など外側の保護は無い
- **`src/middleware/static-files.ts` は消さない**。`[lang]` が `/robots.txt` や `/favicon.ico` に当たり、
  404 になると Void が `public/` を探さないため、ページへ渡す前に静的ファイルを返している
- `npm run build` の後に `npm run check:preview`（`scripts/check-preview.mjs`）で、`/robots.txt`・`/sitemap.xml`・
  `/favicon.ico` が 200 になることを確かめられる（Void の更新で static-files の前提が崩れても気づくため）。CI には入れていない
- `void.config.ts` はアプリのフォルダの外を import しない（`void deploy` がアプリのフォルダだけを写して読む。
  `src/server/void-config.test.ts` が見張る）。`typedRoutes` は使わない（先頭が動的な言語のため）
- ホスト名は `void.config.ts` に直書き。Build variables・secret は無い。
  デプロイは既定の staged（`deploy.cloudflare.mode: "atomic"` は使わない）
- 404 は Void の既定のページ（英語）。旧版の Next.js の 404 とは見た目が違う
- Node は 24.22 以上が要る（`.node-version`）
