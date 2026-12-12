import { defineConfig } from "void/config";

/**
 * Worker の設定（旧 cloudflare.config.ts）。公開ホスト名は以前から書いていたもの。
 *
 * workers.dev とプレビュー URL は使わない（公開 URL はカスタムドメインだけ。Terraform の
 * cloudflare_workers_script_subdomain も無効にしている）。Void の既定のデプロイは、新しい版を
 * 流量 0% で workers.dev のプレビュー URL に置いて /__void/ready を確かめてから切り替えるため、
 * その URL が無いと止まる。atomic にして、新しい版を 100% にしてからカスタムドメインで確かめる
 * （旧 vinext のデプロイも確かめずに切り替えていたので、それより悪くはならない）。
 */
const APP_HOSTNAME = "number-logic.a2ito.work";

export default defineConfig({
  // pages/ を src/ の下に置く（既存の src/ の構成をそのまま使うため）
  sourceDir: "src",
  // Void のネイティブなアプリとして扱う（依存からフレームワークのアプリと推論させない）
  inference: { appType: "void" },
  routing: { typedRoutes: true },
  // 全ページ共通の head（旧 src/app/layout.tsx の metadata）
  head: {
    title: "Number Logic",
    htmlAttrs: { lang: "ja" },
    bodyAttrs: {
      class:
        "bg-gray-100 font-sans text-gray-900 dark:bg-gray-900 dark:text-gray-100",
    },
    meta: [
      { charset: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "description", content: "Sudoku-inspired logic puzzle game" },
      { name: "theme-color", content: "#0f172a" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      {
        name: "apple-mobile-web-app-status-bar-style",
        content: "black-translucent",
      },
    ],
    link: [
      { rel: "icon", href: "/favicon.ico" },
      { rel: "shortcut icon", href: "/favicon.ico" },
      { rel: "apple-touch-icon", href: "/icon.png" },
      { rel: "manifest", href: "/manifest.json" },
    ],
  },
  worker: {
    compatibility_date: "2026-11-10",
    compatibility_flags: ["global_fetch_strictly_public"],
  },
  deploy: { cloudflare: { mode: "atomic" } },
  cloudflare: {
    name: "number-logic",
    workers_dev: false,
    preview_urls: false,
    routes: [{ pattern: APP_HOSTNAME, custom_domain: true }],
    observability: { enabled: true },
  },
});
