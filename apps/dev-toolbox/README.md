# Dev Toolbox

Dev Toolbox is a web-based utility site for IT engineers, built with **[Void](https://void.cloud)** (Vite + React) and **Cloudflare Workers**.

It provides a collection of small, fast, and privacy-friendly tools such as password generation, Unix time conversion, JSON formatting, and more — all accessible from a clean admin-style interface.

---

## ✨ Features

- 🧰 **Engineer Utilities**
  - Password Generator
  - Unix Time Converter
  - JSON Formatter
  - SQL Formatter
  - Regex Tester
  - JWT Decoder
  - Base64 Tool
  - Scratchpad
  - Markdown Scratchpad
  - URL Encoder/Decoder
  - Cron Expression Tester
  - Keypair Generator
  - OGP Checker

- 🌍 **Internationalization (i18n)**
  - Language-aware routing (`/en`, `/ja`)
  - Automatic locale detection via browser settings

- 🌙 **Dark Mode**
  - Fully supported via Tailwind CSS
  - Manual toggle + system preference

- 🧱 **Admin-style UI**
  - Sidebar-based layout
  - Tools can be added or removed easily

- ⚡ **Edge-first Architecture**
  - Runs on Cloudflare Workers
  - Minimal server-side processing

- 🔍 **SEO-friendly**
  - Dynamic metadata per tool
  - Open Graph / canonical / alternates support

---

## 🛠 Tech Stack

- **Framework**: Void (Vite + React)
- **Runtime**: Cloudflare Workers
- **Styling**: Tailwind CSS
- **Language**: TypeScript (strict)
- **i18n**: Custom lightweight implementation

---

## 📁 Project Structure (Simplified)

```
src/
├─ pages/
│  ├─ layout.tsx              # 全ページ共通の枠（globals.css）
│  └─ [lang]/
│     ├─ layout.tsx                      # 枠（サイドバー・ヘッダ）
│     ├─ index.tsx / .server.ts          # トップ（道具の一覧）
│     └─ tools/<slug>.tsx / .server.ts   # 道具ごとのページ
├─ routes/
│  ├─ api/ogp-check.ts        # OGP チェッカーの取得先
│  └─ sitemap.xml.ts
├─ middleware/
│  ├─ shell.ts                # 枠のデータを shared に載せる
│  ├─ locale.ts               # "/" を /ja か /en へ 307
│  └─ static-files.ts         # /robots.txt などを [lang] より先に返す
├─ components/                # admin/（枠）と tools/（道具）
├─ i18n/                      # config.ts と messages/
├─ config/tools.ts
└─ lib/ server/
```

---

## ➕ Adding a New Tool

1. Add the slug to `src/config/tools.ts` (`ToolSlug` and `tools`)
2. Add translations to `src/i18n/messages/ja.ts` and `en.ts`
3. Add a component under `src/components/tools/`
4. Add `src/pages/[lang]/tools/<slug>.tsx` and `<slug>.server.ts` (copy an existing pair)

TypeScript will guide you if anything is missing.

---

## 🚀 Development

```bash
npm install
npm run dev
npm test
```

---

## ☁️ Deployment (Cloudflare Workers)

main への push で Workers Builds が `npm run cf:build` / `npm run cf:deploy`（`void deploy`）を流す。
Worker の設定は `void.config.ts`（公開ホスト名 `toolbox.a2ito.work` もここ）。
Cloudflare Access などの保護は無く、`/` が 307 を返すのは言語の振り分け（`src/middleware/locale.ts`）。

| 項目            | 値                                               |
| --------------- | ------------------------------------------------ |
| Worker 名       | `dev-toolbox`                                    |
| Root directory  | `apps/dev-toolbox`                               |
| Build command   | `npm run cf:build`                               |
| Deploy command  | `npm run cf:deploy`                              |
| Build variables | 不要（ホスト名は `void.config.ts` に書いてある） |
| Secret / D1     | なし                                             |

---

## 📌 Philosophy

- Small, focused tools
- No unnecessary backend logic
- Strong type safety
- Easy to extend
- Fast at the edge

---

## 📄 License

MIT License
