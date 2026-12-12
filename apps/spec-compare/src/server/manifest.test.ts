import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEME_COLOR } from "@/lib/theme";

const manifest = JSON.parse(
  readFileSync(join(process.cwd(), "public", "manifest.webmanifest"), "utf8"),
) as { theme_color: string; start_url: string; icons: { src: string }[] };

describe("manifest.webmanifest", () => {
  it("テーマ色が画面側（THEME_COLOR）と揃っている", () => {
    expect(manifest.theme_color).toBe(THEME_COLOR);
  });

  it("アイコンが public/ に実在する", () => {
    for (const { src } of manifest.icons)
      expect(() =>
        readFileSync(join(process.cwd(), "public", src.slice(1))),
      ).not.toThrow();
  });
});
