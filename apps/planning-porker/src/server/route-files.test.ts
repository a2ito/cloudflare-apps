import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

/**
 * Void は規約のディレクトリ（routes・pages・middleware・crons・queues・email）の下の
 * .ts・.tsx・.js・.mjs などを、ルートやジョブとして本番の Worker に入れる（`_` 始まりのパスは除く）。
 * テストを置くと vitest ごと Worker に載り、URL まで生える（/api/auth/all.test など）。
 * `_` 始まりのパスに置いたテストも、念のためここで止める。
 */
const CONVENTION_DIRS = [
  "../routes",
  "../pages",
  "../middleware",
  "../crons",
  "../queues",
  "../email",
];

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );

it("テストファイルを Void の規約のディレクトリの下に置かない", () => {
  const tests = CONVENTION_DIRS.map((dir) =>
    fileURLToPath(new URL(dir, import.meta.url)),
  )
    .filter((dir) => existsSync(dir))
    .flatMap(walk)
    .filter((file) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(file));
  expect(tests).toEqual([]);
});
