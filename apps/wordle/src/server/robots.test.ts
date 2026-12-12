import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** 旧版の src/app/robots.ts と同じ内容を、静的ファイル public/robots.txt として配る */
const robots = readFileSync(
  fileURLToPath(new URL("../../public/robots.txt", import.meta.url)),
  "utf8",
);

describe("robots.txt", () => {
  it("AI のクローラだけを断り、それ以外には公開する", () => {
    expect(robots).toContain("User-Agent: GPTBot\n");
    expect(robots).toContain("User-Agent: ClaudeBot\n");
    expect(robots).toMatch(/Disallow: \/\n\nUser-Agent: \*\nAllow: \/\n$/);
  });
});
