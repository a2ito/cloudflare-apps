import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * 単語リスト（答え）はサーバにだけ置く。ブラウザ用のコード（components と pages の .tsx）から
 * server/daily-word を import すると、全単語が /assets/ のバンドルに載って答えが読めてしまう。
 */
const collect = (dir: URL): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? collect(new URL(`${entry.name}/`, dir))
      : entry.name.endsWith(".tsx")
        ? [fileURLToPath(new URL(entry.name, dir))]
        : [],
  );

const clientFiles = [
  ...collect(new URL("../components/", import.meta.url)),
  ...collect(new URL("../pages/", import.meta.url)),
];

describe("ブラウザ用のコード", () => {
  it("対象のファイルがある", () => {
    expect(clientFiles.length).toBeGreaterThan(0);
  });

  it.each(clientFiles)("%s は単語リストを import しない", (file) => {
    // fetch("/api/daily-word") は API の呼び出しなので構わない。モジュールとしての参照だけを見る
    const source = readFileSync(file, "utf8");
    expect(source).not.toMatch(
      /(?:from\s*|import\s*\(\s*|require\s*\(\s*)["'][^"']*server\/daily-word[^"']*["']/,
    );
  });
});
