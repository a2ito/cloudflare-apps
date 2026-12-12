# Wordle

毎日 1 問の 5 文字英単語当てゲームです。[Void](https://void.cloud)（Vite + React）を Cloudflare Workers で動かします。
DB と認証は無く、遊んだ結果（その日の盤面）はブラウザの `localStorage` にだけ残します。

- 言語: 日本語 `/ja`・英語 `/en`（`/` は `/en` へリダイレクト）
- 出題: `GET /api/daily-word`。日付（UTC）から単語リストの添字を決める
- ダークモード切り替え、結果モーダル、画面キーボード

## ディレクトリ構成（抜粋）

```
src/
├─ pages/         # ja / en のページ（.server.ts が head と props）、layout.tsx、globals.css
├─ routes/        # / のリダイレクト、/api/daily-word
├─ server/        # 単語リストと出題（daily-word.ts）、言語ページの head（lang-page.ts）とテスト
├─ components/    # Board / Keyboard / Tile / ResultModal / Header / ThemeToggle
├─ locales/       # 画面の文言
└─ i18n/lang.ts   # 対応言語
```

## 開発

```bash
npm install   # リポジトリ直下で
npm run dev   # このディレクトリで
npm run lint && npm run format && npm run typecheck && npm test
```

## デプロイ設定

| 項目                     | 内容                                                       |
| ------------------------ | ---------------------------------------------------------- |
| Root directory           | `apps/wordle`                                              |
| Build command            | `npm run cf:build`                                         |
| Deploy command           | `npm run cf:deploy`（`void deploy --platform cloudflare`） |
| Worker 名 / 公開ホスト名 | `wordle` / `wordle.a2ito.work`（`void.config.ts`）         |
| Build variables・Secret  | なし                                                       |
| Node                     | 24.23.0（`.node-version`。Void は 24.22 以上が要る）       |
