import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LOCAL_D1_DATABASE_ID } from "../../../../scripts/d1.mjs";

/**
 * void deploy はスキーマのずれを確かめるとき、アプリのフォルダだけを写して void.config.ts と
 * src/db/schema.ts を読む。アプリの外を参照していると、そこで見つからずにデプロイが止まる。
 */
const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

/** コメントを除いたうえで、"../" で始まる文字列リテラル（import・export・require のどれでも）を集める */
const parentSpecifiers = (source: string): string[] => {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  return [...code.matchAll(/["'](\.\.\/[^"']*)["']/g)].map((match) => match[1]);
};

describe("void.config.ts と src/db/schema.ts", () => {
  it.each(["../../void.config.ts", "../db/schema.ts"])(
    "%s はアプリのフォルダの外を参照しない",
    (path) => {
      const source = read(path);
      // void.config.ts はアプリ直下なので "../" はすべて外。schema.ts は src/db/ にあるので "../../.." 以上が外
      const outside = parentSpecifiers(source).filter((specifier) =>
        path.startsWith("../../") ? true : specifier.startsWith("../../../"),
      );
      expect(outside).toEqual([]);
    },
  );

  it("ローカルの模擬 D1 の仮 ID が scripts/d1.mjs と同じ", () => {
    expect(read("../../void.config.ts")).toContain(
      `const LOCAL_D1_DATABASE_ID = "${LOCAL_D1_DATABASE_ID}";`,
    );
  });
});
