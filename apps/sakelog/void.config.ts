import { defineConfig } from "void/config";
import { THEME_INIT_SCRIPT } from "./src/lib/theme";

/**
 * Void の設定（旧 cloudflare.config.ts）。実 ID と公開ホスト名はリポジトリに含めず、環境変数から埋める。
 *
 * - D1_DATABASE_ID  本番 D1 の ID
 * - APP_HOSTNAME    公開ホスト名（カスタムドメイン）
 * - NEXT_PUBLIC_PHOTOS_BASE_URL  写真の配信 URL（R2 のカスタムドメイン）。Worker の var PHOTOS_BASE_URL になる。
 *   名前に NEXT_PUBLIC_ が付いているのは旧版（Next.js）の名残。Workers Builds の Build variables を変えずに済むようそのままにしている
 *
 * 環境変数を読むのは本番のビルドとデプロイ（`vite build` / `void deploy`）と、本番の D1 を触る
 * `void db ... --remote` のときだけ。手元の開発（`vite dev`）や型の生成（`void prepare`）、
 * ローカルのマイグレーションでは、シェルに本番の値が入っていても使わず、ローカルの値に固定する。
 * ローカルの模擬 D1 が本番の ID で分かれたり、ログインの戻り先が本番の URL になったりしないため。
 * Void の設定はモードを受け取れないので、起動したコマンドの名前で見分ける。
 *
 * 本番のビルドとデプロイは、scripts/check-cf-env.mjs が先に未設定を検出して止める。
 * 仮の値のままデプロイすると、カスタムドメインが外れたり、存在しない D1 を参照したりするため。
 *
 * workers.dev とプレビュー URL は使わない（公開 URL はカスタムドメインだけ。Google の許可リダイレクト URI に
 * 含められずログインできない。Terraform の cloudflare_workers_script_subdomain も無効にしている）。
 * Void のデプロイは新しい版に流量を回す前に /__void/ready を確かめる。workers.dev が無いときは、
 * routes の最初のカスタムドメイン経由で確かめ、確かめられなければ前の版に戻す。
 * deploy.cloudflare.mode の "atomic" は使わない（Durable Object か Workflow を持つ Worker 専用）。
 */
const args = process.argv.slice(2);
const isRemoteDbCommand = args.includes("--remote");
const isProductionCommand =
  isRemoteDbCommand ||
  args.some((arg: string) => arg === "build" || arg === "deploy");
// --remote で未設定のままだと、ローカル用の仮 ID で本番の D1 を探して分かりにくいエラーになるので、先に止める
if (isRemoteDbCommand && !process.env.D1_DATABASE_ID) {
  throw new Error(
    "void db ... --remote には D1_DATABASE_ID が要る（本番の D1 の ID をシェルに入れてから実行する）",
  );
}
const fromEnv = (name: string): string | undefined =>
  isProductionCommand ? process.env[name] || undefined : undefined;

// ローカルの模擬 D1 の仮 ID。scripts/d1.mjs の LOCAL_D1_DATABASE_ID と同じ値にする（模擬 D1 は ID ごとに分かれるため）。
// import せずに書き写しているのは、void deploy がスキーマのずれを確かめるときにアプリのフォルダだけを
// 一時フォルダに写して void.config.ts を読むから。アプリの外（../../scripts）を import すると、そこで
// 見つからずにデプロイが止まる。値がずれていないかは src/server/void-config.test.ts が確かめる
const LOCAL_D1_DATABASE_ID = "00000000-0000-4000-8000-000000000000";
const D1_DATABASE_ID = fromEnv("D1_DATABASE_ID") ?? LOCAL_D1_DATABASE_ID;
const APP_HOSTNAME = fromEnv("APP_HOSTNAME");
// 手元では写真が Miniflare のローカル R2 に入りカスタムドメインから取れないので、未設定のまま（/api/photos へ落ちる）
const PHOTOS_BASE_URL = fromEnv("NEXT_PUBLIC_PHOTOS_BASE_URL");

export default defineConfig({
  // pages/ routes/ db/ を src/ の下に置く（既存の src/db/schema.ts をそのまま使うため）
  sourceDir: "src",
  // Void のネイティブなアプリとして扱う（依存からフレームワークのアプリと推論させない）
  inference: { appType: "void" },
  routing: { typedRoutes: true },
  // 全ページ共通の head（旧 src/app/layout.tsx の metadata と viewport）
  head: {
    title: "さけログ",
    htmlAttrs: { lang: "ja" },
    bodyAttrs: { class: "min-h-dvh antialiased" },
    meta: [
      { charset: "utf-8" },
      // viewport-fit=cover は、ホーム画面から起動したときに端末の表示領域いっぱいに広げる
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      {
        name: "description",
        content:
          "飲んだお酒の銘柄・造り手・値段・買った場所と、軸ごとの評価を残すメモ",
      },
      { name: "application-name", content: "さけログ" },
      // メタタグには media を付けられないので、ライト側の色だけを指定する（旧版は OS のダークモードで暗い色にしていた）
      { name: "theme-color", content: "#1e3a5f" },
      // iOS はマニフェストの display を見ないため、こちらで単独起動を指定する
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "さけログ" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
    ],
    link: [
      { rel: "manifest", href: "/manifest.webmanifest" },
      // /favicon.ico は 16・32・48px を束ねてある。タブやブックマークが高解像度のときに
      // 粗くならないよう、大きい PNG も並べる
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      {
        rel: "icon",
        href: "/icons/favicon-32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        rel: "icon",
        href: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        rel: "apple-touch-icon",
        href: "/icons/apple-touch-icon.png",
        sizes: "180x180",
      },
    ],
    // 描画前にテーマ（html[data-theme]）を確定させてちらつきを防ぐ
    script: [{ innerHTML: THEME_INIT_SCRIPT }],
  },
  database: {
    dialect: "sqlite",
    // 既存の D1 はレプリカを使っていない。省略すると既存の設定を保つが、明示しておく
    readReplication: false,
  },
  worker: {
    compatibility_date: "2026-11-10",
    compatibility_flags: ["global_fetch_strictly_public"],
  },
  cloudflare: {
    name: "sakelog",
    workers_dev: false,
    preview_urls: false,
    routes: APP_HOSTNAME
      ? [{ pattern: APP_HOSTNAME, custom_domain: true }]
      : [],
    observability: { enabled: true },
    // better-auth の baseURL。OAuth のリダイレクト URI（/api/auth/callback/google）はここから組み立てる。
    // secret（AUTH_SECRET など）は src/env.ts で宣言し、値は Worker の secret として入っている
    vars: {
      BETTER_AUTH_URL: APP_HOSTNAME
        ? `https://${APP_HOSTNAME}`
        : "http://localhost:3000",
      // 写真の配信 URL。R2 のカスタムドメインを直に指す（src/lib/photos.ts の photoUrl）。
      // 未設定なら /api/photos（Worker 経由）へ落ちる
      ...(PHOTOS_BASE_URL ? { PHOTOS_BASE_URL } : {}),
    },
    // 写真の実体。既存のバケットを旧版と同じ binding 名で使う。
    // バケットにカスタムドメインを付けて CDN から直に配信する（Terraform が管理）
    r2_buckets: [{ binding: "PHOTOS_BUCKET", bucket_name: "sakelog-photos" }],
    d1_databases: [
      {
        binding: "DB",
        database_name: "sakelog-db",
        database_id: D1_DATABASE_ID,
        // 既存の drizzle-kit の出力と、wrangler（cf）と同じ適用記録のテーブルを使う。
        // これで wrangler で当ててきた本番の D1 にも続きから当たる
        migrations_dir: "src/db/migrations",
        migrations_table: "d1_migrations",
      },
    ],
  },
});
