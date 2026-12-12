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
      // Next 16 で error に格上げされた React Compiler 由来のルール。
      // 指摘は妥当だが、直すと描画の流れが変わる。画面のテストの無いアプリで
      // まとめて触ると壊れたことに気づけないため、いったん warn で受ける。
      // 1 アプリずつ直しては error に戻していく。
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/set-state-in-render": "warn",
      "react-hooks/immutability": "warn",
    },
  },
]);
