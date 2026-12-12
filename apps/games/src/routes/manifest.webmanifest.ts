import { defineHandler } from "void";
import { buildManifest } from "@/lib/games";

// 旧版の app/manifest.ts（Next.js が /manifest.webmanifest で返していた）と同じ
export const GET = defineHandler((c) =>
  c.body(JSON.stringify(buildManifest()), 200, {
    "content-type": "application/manifest+json",
  }),
);
