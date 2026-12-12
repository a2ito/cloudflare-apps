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
      // eslint-config-next 16 で追加されたルール。既存のコード（取得関数を effect から呼ぶ）が引っかかるため、
      // 旧構成と同じく警告に留める
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);
