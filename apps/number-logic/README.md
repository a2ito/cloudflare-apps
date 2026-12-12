# Number Logic

数独をベースにしたロジックパズルゲームです。[Void](https://void.cloud)（Vite ベースのフレームワーク）と Cloudflare Workers 上で動作し、ブラウザだけでプレイできます。

---

## 🇯🇵 日本語

### 概要

**Number Logic** は、数独ルールをベースにしたブラウザ向けロジックパズルゲームです。

- 問題は自動生成
- 難易度選択（Easy / Normal / Hard）
- 常に **唯一解** を保証
- タイムアタック形式
- 難易度別ハイスコアを localStorage に保存
- ダークモード / ライトモード切り替え対応

### 使用技術

- Void (Vite + React)
- TypeScript
- Tailwind CSS
- Cloudflare Workers
- localStorage（ハイスコア保存）

### 機能一覧

- トップ画面

  - 難易度プルダウン選択
  - Start Game ボタン
  - 難易度別ハイスコア表示
  - ダークモード切り替え

- ゲーム画面

  - 数独問題の自動生成
  - 唯一解保証（バックトラッキングによる解数検証）
  - タイマー計測
  - ゲームクリア時メッセージ表示
  - ハイスコア更新判定

### ディレクトリ構成（抜粋）

```
src/
├─ pages/
│  ├─ layout.tsx          # 全ページ共通の枠（globals.css）
│  ├─ index.tsx           # トップページ
│  ├─ game.tsx            # ゲーム画面
│  └─ game.server.ts      # クエリの難易度を検証して props にする
└─ components/
   └─ GameClient.tsx      # ゲーム本体
```

### 開発・起動方法

```bash
npm install
npm run dev
```

Cloudflare Workers へは Void の `void deploy` でデプロイする（main への push で Workers Builds が `npm run cf:build` / `npm run cf:deploy` を流す）。Worker の設定は `void.config.ts`。

### 今後の拡張アイデア

- ヒント機能
- URL seed による問題共有
- デイリーチャレンジ
- 難易度別ランキング（上位 N 件）
- 効果音・演出強化

---

## 🇺🇸 English

### Overview

**Number Logic** is a browser-based logic puzzle game inspired by Sudoku.
It runs on **Void** (a Vite-based framework) and **Cloudflare Workers**, and requires no backend server.

### Features

- Automatically generated Sudoku puzzles
- Difficulty selection (Easy / Normal / Hard)
- Guaranteed **unique solution** for every puzzle
- Time-based gameplay
- High scores saved per difficulty using localStorage
- Dark mode / Light mode toggle

### Tech Stack

- Void (Vite + React)
- TypeScript
- Tailwind CSS
- Cloudflare Workers
- localStorage (for high score persistence)

### Gameplay

- Select difficulty on the home screen
- Start a new game
- Solve the puzzle as fast as possible
- On clear:

  - Your time is recorded
  - High score is updated if it’s a new record

### Project Structure (excerpt)

```
src/
├─ pages/
│  ├─ layout.tsx          # Shared layout (globals.css)
│  ├─ index.tsx           # Home page
│  ├─ game.tsx            # Game page
│  └─ game.server.ts      # Validates the difficulty query and passes it as props
└─ components/
   └─ GameClient.tsx      # Main game logic
```

### Development

```bash
npm install
npm run dev
```

It is deployed to Cloudflare Workers with Void's `void deploy` (Workers Builds runs `npm run cf:build` / `npm run cf:deploy` on push to main).

### Puzzle Generation Logic

1. Generate a fully solved Sudoku grid
2. Remove numbers randomly
3. After each removal, count the number of solutions
4. Keep the removal **only if exactly one solution remains**

This guarantees every puzzle has a unique solution.

### Future Improvements

- Hint system based on logical solving steps
- Shareable puzzles using URL seeds
- Daily challenge mode
- Leaderboards per difficulty
- Sound effects and animations

---

Enjoy solving puzzles with **Number Logic** 🧩
