import { defineConfig } from "void/config";

/**
 * Void の設定（旧 cloudflare.config.ts）。実 ID と公開ホスト名はリポジトリに含めず、環境変数から埋める。
 *
 * - D1_DATABASE_ID  本番 D1 の ID
 * - APP_HOSTNAME    公開ホスト名（カスタムドメイン）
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

export default defineConfig({
  // pages/ routes/ db/ を src/ の下に置く（既存の src/db/schema.ts をそのまま使うため）
  sourceDir: "src",
  // Void のネイティブなアプリとして扱う（依存からフレームワークのアプリと推論させない）
  inference: { appType: "void" },
  routing: { typedRoutes: true },
  // 全ページ共通の head（旧 src/app/layout.tsx の metadata）
  head: {
    title: "wifi-monitor",
    htmlAttrs: { lang: "ja" },
    bodyAttrs: { class: "min-h-dvh antialiased" },
    meta: [
      { charset: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        name: "description",
        content:
          "端末のエージェントが計測した Wi-Fi の通信状況を記録して振り返る",
      },
      { name: "application-name", content: "wifi-monitor" },
    ],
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
    name: "wifi-monitor",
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
    },
    // 端末ごとに 1 分あたりの受信数を抑える。エージェントは既定の間隔なら 1 分に 20 回までで、超えても次の回に送り直す
    // namespace_id は Cloudflare のアカウント内で重ならない番号にする（warikan 2101、planning-porker 2102、wifi-monitor 2103）
    ratelimits: [
      {
        name: "INGEST_RATE_LIMITER",
        namespace_id: "2103",
        simple: { limit: 60, period: 60 },
      },
    ],
    d1_databases: [
      {
        binding: "DB",
        database_name: "wifi-monitor-db",
        database_id: D1_DATABASE_ID,
        // 既存の drizzle-kit の出力と、wrangler（cf）と同じ適用記録のテーブルを使う。
        // これで wrangler で当ててきた本番の D1 にも続きから当たる
        migrations_dir: "src/db/migrations",
        migrations_table: "d1_migrations",
      },
    ],
  },
});
