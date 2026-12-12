import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Void は実行時に静的アセットから /.vite/manifest.json を読み、ページの CSS と JS のタグを HTML に入れる。
 * public/.assetsignore で .vite を外すと、全ページの CSS と JS が消える（ビルドも CI も通るので気づけない）。
 */
const ignorePath = fileURLToPath(
  new URL("../../public/.assetsignore", import.meta.url),
);

describe("public/.assetsignore", () => {
  it("Vite の目録（.vite）を配る対象から外さない", () => {
    const lines = existsSync(ignorePath)
      ? readFileSync(ignorePath, "utf8")
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line !== "" && !line.startsWith("#"))
      : [];
    expect(lines.filter((line) => /(^|\/)\.vite(\/|$|\*)/.test(line))).toEqual(
      [],
    );
  });
});
