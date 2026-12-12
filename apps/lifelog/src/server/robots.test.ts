import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** 旧版の src/app/robots.ts（Next.js の robots） と同じ内容を、静的ファイル public/robots.txt として配る */
const robots = readFileSync(
  join(process.cwd(), "public", "robots.txt"),
  "utf8",
);

describe("robots.txt", () => {
  it("すべてのクローラにすべてのパスをたどらせない（ログインが要るため）", () => {
    expect(robots).toBe("User-agent: *\nDisallow: /\n");
  });

  it("許可（allow）は書かない（書くと disallow より優先されることがある）", () => {
    expect(robots.split("\n").some((line) => /^allow:/i.test(line))).toBe(
      false,
    );
  });
});
