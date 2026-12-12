import { defineHandler } from "void";
import { manifest } from "@/lib/manifest";

// 旧版の app/manifest.ts（Next.js が /manifest.webmanifest で返していた）と同じ
export const GET = defineHandler((c) =>
  c.body(JSON.stringify(manifest()), 200, {
    "content-type": "application/manifest+json",
  }),
);
