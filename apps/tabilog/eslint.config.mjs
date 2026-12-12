import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// lint は旧構成の eslint-config-next のまま使う（typescript-eslint を直接入れると TypeScript 7 と peer が合わない）。
// Next.js 固有の規則（next/link など）は、Void のページには当たらない。
export default defineConfig([
  globalIgnores([
    ".next/**",
    ".cloudflare/**",
    ".vinext/**",
    ".void/**",
    "dist/**",
    "next-env.d.ts",
  ]),
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // 写真は R2 の配信 URL（カスタムドメインか /api/photos）を指すため、画像の最適化（next/image）は使わない
      "@next/next/no-img-element": "off",
    },
  },
]);
