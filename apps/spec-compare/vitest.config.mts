import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // workerd の中でしか解決できないモジュール。テストでは触ると投げるスタブにする
      "cloudflare:workers": fileURLToPath(
        new URL("./src/test/cloudflare-workers.ts", import.meta.url),
      ),
    },
  },
  // vite.config.ts と同じく、NEXT_PUBLIC_ の環境変数を import.meta.env に出す
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  test: {
    environment: "node",
    // imageUrl がビルド時に埋め込まれる基底 URL を読む
    env: { NEXT_PUBLIC_IMAGES_BASE_URL: "https://images.example.com" },
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    // Miniflare (workerd) の起動があるためデフォルトより長めにとる
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
