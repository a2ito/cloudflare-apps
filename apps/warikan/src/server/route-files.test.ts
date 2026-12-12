import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

/**
 * Void は src/routes と src/pages の下のファイルを、拡張子を問わずルートとして本番の Worker に入れる。
 * テストを置くと、vitest ごと Worker に載り、URL まで生える（/api/auth/all.test など）。
 */
const ROUTE_DIRS = ["../routes", "../pages"];

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );

it("テストファイルを src/routes・src/pages の下に置かない", () => {
  const tests = ROUTE_DIRS.map((dir) =>
    fileURLToPath(new URL(dir, import.meta.url)),
  )
    .filter((dir) => existsSync(dir))
    .flatMap(walk)
    .filter((file) => /\.test\.[cm]?[jt]sx?$/.test(file));
  expect(tests).toEqual([]);
});
