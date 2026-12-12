# games

https://game.a2ito.work で公開しているゲーム集。1 つの [Void](https://void.cloud) アプリ（Vite + React。Worker `games`）に
複数のゲームを載せ、`/<name>` で出し分ける。トップページはゲームへのリンク集。

| パス                       | ゲーム                                                       |
| -------------------------- | ------------------------------------------------------------ |
| `/klondike`                | クロンダイク（ソリティア）                                   |
| `/tetris`                  | テトリス                                                     |
| `/english-vocabulary-quiz` | 英文の意味に合う英単語を 4 択で答えるクイズ                  |
| `/ball-bounce`             | 摩擦や重力を変えながらボールを跳ねさせる物理シミュレーション |
| `/2048`                    | 同じ数字のタイルをくっつけて 2048 を目指すパズル             |
| `/minesweeper`             | マインスイーパー（初級 9×9 / 中級 16×16）                    |
| `/snake`                   | スネーク                                                     |
| `/hexspin`                 | 六角形のタイルを 3 枚ずつ回して同じ色の三角形を作るパズル    |

各ゲームの説明は `src/games/<name>/README.md` にある。もとは別々のリポジトリ・別々の
Worker だったものをまとめた。

## 構成

```
src/pages/
  index.tsx, portal.css              トップページ
  <name>/layout.tsx, globals.css     ゲームごとの layout と CSS
  <name>/index.tsx                   ゲームのページ
src/games/<name>/                    ゲームごとの components / lib
src/lib/games.ts                     ゲーム一覧・ゲームごとの head・マニフェスト
src/middleware/game-head.ts          URL から head を引いて入れる
src/routes/manifest.webmanifest.ts   /manifest.webmanifest
public/<name>/                       ゲームごとの画像や favicon
```

**ゲームごとに layout と CSS を分けている。** `globals.css` の中身がゲームごとに違い
（klondike だけ class ベースのダークモードなど）、1 つにまとめると互いに干渉する。
タイトル・アイコン・`<html lang>`・`<body>` の class は layout からは返せないので、
`src/lib/games.ts` に書いてミドルウェアが入れる。ゲーム間・トップとの行き来は `<a>` のフルリロード
（Void の `<Link>` だと前のゲームの CSS が残る）。

**ルート直下に動的ルート（`/[game]` など）を置かない。** `public/` の静的ファイル
（`/robots.txt`、`/sw.js`、`/icons/*` など）まで先にそのルートに拾われて 404 になる。
ゲームごとに `src/pages/<name>/` を作る（テストで確かめている）。

**同じオリジンを全ゲームで共有する。** localStorage / sessionStorage のキーには
ゲーム名を付け、Cookie は `path` をゲームのパスに絞る。認証のあるアプリはここに入れない。
1 つの XSS が全部に及ぶため。

**サイト全体を 1 つの PWA にしている。** `/manifest.webmanifest`（`src/lib/games.ts` から作る）の scope は `/` で、
どのゲームから追加してもトップページが開く。`public/sw.js` は一度開いたページと
アセットをキャッシュし、圏外でも遊べるようにする（画面はネットワーク優先）。
klondike を開くと 52 枚のカード画像もまとめてキャッシュする。`src/pages/layout.tsx` で `<ServiceWorkerRegistrar />` を入れ、
PWA 用の meta は `src/lib/games.ts` が全ページに入れる。
アイコンは `node scripts/gen-icons.mjs` で `public/icons/` に生成する。

## ゲームを足すとき

1. `src/pages/<name>/` に `layout.tsx`・`index.tsx`・`globals.css` を置く（layout は `./globals.css` を import する）
2. components や lib は `src/games/<name>/`、画像は `public/<name>/` に置く
3. `src/lib/games.ts` の `GAMES` に足す（トップの一覧・マニフェストの shortcuts・head はここから作る）

## 開発

```bash
npm run dev -w apps/games
```

http://localhost:3000 がトップページ、http://localhost:3000/klondike などが各ゲーム。

## デプロイ設定

| 項目                     | 値                                                               |
| ------------------------ | ---------------------------------------------------------------- |
| Worker 名                | `games`（`void.config.ts` の `cloudflare.name`）                 |
| 公開ホスト名             | `game.a2ito.work`（`void.config.ts` に直書き。カスタムドメイン） |
| Build command            | `npm run cf:build`                                               |
| Deploy command           | `npm run cf:deploy`（`void deploy --platform cloudflare`）       |
| Build variables / Secret | なし（D1・認証・secret は無い）                                  |
