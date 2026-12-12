import { defineConfig } from "void/config";

/**
 * Worker の設定（旧 cloudflare.config.ts）。公開ホスト名は以前から書いていたもの。
 *
 * workers.dev とプレビュー URL は使わない（公開 URL はカスタムドメインだけ。Terraform の
 * cloudflare_workers_script_subdomain も無効にしている）。Void のデプロイは新しい版に流量を回す前に
 * /__void/ready を確かめる。workers.dev が無いときは、routes の最初のカスタムドメイン経由で確かめる。
 * 確かめられなければ前の版に戻すので、本番は壊れない。
 *
 * deploy.cloudflare.mode の "atomic" は使わない（Durable Object か Workflow を持つ Worker 専用）。
 *
 * このファイルはアプリのフォルダの外を import しない（void deploy がアプリのフォルダだけを写して読むため）。
 */
const APP_HOSTNAME = "toolbox.a2ito.work";

export default defineConfig({
  // pages/ を src/ の下に置く（既存の src/ の構成をそのまま使うため）
  sourceDir: "src",
  // Void のネイティブなアプリとして扱う（依存からフレームワークのアプリと推論させない）
  inference: { appType: "void" },
  // typedRoutes は使わない。URL の先頭が動的な言語（/ja、/en）で、リンクは言語と道具の slug から文字列で組むため
  // 全ページ共通の head（旧 src/app/layout.tsx の metadata と Next.js が既定で出していたもの）
  head: {
    title: "Utilities",
    htmlAttrs: { lang: "ja" },
    meta: [
      { charset: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
    link: [
      { rel: "icon", href: "/favicon.ico" },
      { rel: "shortcut icon", href: "/favicon.ico" },
      { rel: "apple-touch-icon", href: "/logo.png" },
    ],
  },
  worker: {
    compatibility_date: "2026-11-10",
    compatibility_flags: ["global_fetch_strictly_public"],
  },
  cloudflare: {
    name: "dev-toolbox",
    workers_dev: false,
    preview_urls: false,
    routes: [{ pattern: APP_HOSTNAME, custom_domain: true }],
    observability: { enabled: true },
  },
});
