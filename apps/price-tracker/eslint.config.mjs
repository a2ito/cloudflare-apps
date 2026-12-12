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
      // 画像は R2 から自前のルート（/api/images）経由で配信するため next/image は使わない（旧版と同じ）
      "@next/next/no-img-element": "off",
    },
  },
]);
