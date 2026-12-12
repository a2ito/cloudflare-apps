import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LOCAL_D1_DATABASE_ID } from "../../../../scripts/d1.mjs";

/**
 * void deploy はスキーマのずれを確かめるとき、アプリのフォルダだけを一時フォルダに写して
 * void.config.ts を読む。アプリの外を import していると、そこで見つからずにデプロイが止まる。
 */
const source = readFileSync(join(process.cwd(), "void.config.ts"), "utf8");

describe("void.config.ts", () => {
  it("アプリのフォルダの外を import しない", () => {
    const specifiers = [
      ...source.matchAll(/^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm),
    ].map((match) => match[1]);
    expect(specifiers.filter((s) => s.startsWith("../"))).toEqual([]);
  });

  it("ローカルの模擬 D1 の仮 ID が scripts/d1.mjs と同じ", () => {
    expect(source).toContain(
      `const LOCAL_D1_DATABASE_ID = "${LOCAL_D1_DATABASE_ID}";`,
    );
  });
});
