import { defineHandler } from "void";
import { adminManifest } from "@/lib/admin-manifest";

// 管理画面のぶんの manifest（旧版も Route Handler で出していた）。
// ブラウザは manifest をクッキー無しで取りに来るので、ここはログインを求めない（src/server/guard.ts）。
// 中身は公開して困るものではない
export const GET = defineHandler((c) =>
  c.body(JSON.stringify(adminManifest()), 200, {
    "content-type": "application/manifest+json",
  }),
);
