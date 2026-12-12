import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** 旧版の src/app/robots.ts と同じ内容を、静的ファイル public/robots.txt として配る */
const robots = readFileSync(
  fileURLToPath(new URL("../../public/robots.txt", import.meta.url)),
  "utf8",
);

describe("robots.txt", () => {
  it("AI のクローラにはすべてのパスをたどらせない", () => {
    for (const bot of ["GPTBot", "ClaudeBot", "CCBot"]) {
      expect(robots).toContain(`User-Agent: ${bot}\n`);
    }
    expect(robots).toMatch(/Disallow: \/\n\nUser-Agent: \*\nAllow: \/\n$/);
  });

  it("それ以外のクローラ（検索エンジン）には公開する", () => {
    expect(robots).toMatch(/User-Agent: \*\nAllow: \/\n$/);
  });
});
