import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** 旧版の src/app/robots.ts と同じ内容を、静的ファイル public/robots.txt として配る */
const robots = readFileSync(
  join(process.cwd(), "public", "robots.txt"),
  "utf8",
);

/** Cloudflare の Managed robots.txt が拒否していたのと同じ AI クローラ */
const AI_CRAWLERS = [
  "Amazonbot",
  "Applebot-Extended",
  "Bytespider",
  "CCBot",
  "ClaudeBot",
  "Diffbot",
  "Google-Extended",
  "GPTBot",
  "omgili",
  "anthropic-ai",
  "Claude-Web",
];

describe("robots.txt", () => {
  it("AI のクローラだけを断り、検索エンジンには公開したままにする", () => {
    const expected =
      AI_CRAWLERS.map((name) => `User-Agent: ${name}\n`).join("") +
      "Disallow: /\n\nUser-Agent: *\nAllow: /\n";
    expect(robots).toBe(expected);
  });
});
