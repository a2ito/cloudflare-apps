import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEME_COLOR } from "@/lib/theme";

type Icon = { src: string; sizes?: string; type?: string; purpose?: string };

/** 静的ファイルになったので、壊れてもビルドは通る。旧版（app/manifest.ts）のテストの観点をここで確かめる */
const manifest = JSON.parse(
  readFileSync(join(process.cwd(), "public", "manifest.webmanifest"), "utf8"),
) as {
  name: string;
  short_name: string;
  start_url: string;
  display: string;
  theme_color: string;
  icons: Icon[];
};

describe("manifest.webmanifest", () => {
  it("インストールに必要な項目が揃っている", () => {
    expect(manifest.name).toBe("スペック比較");
    expect(manifest.short_name).toBeTruthy();
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("standalone");
  });

  it("Chrome が要求する 192 と 512 のアイコンを持つ", () => {
    const sizes = manifest.icons
      .filter((icon) => icon.purpose !== "maskable")
      .map((icon) => icon.sizes);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  });

  it("Android のアダプティブアイコン用に maskable を持つ", () => {
    expect(manifest.icons.some((icon) => icon.purpose === "maskable")).toBe(
      true,
    );
  });

  it("アイコンはすべて絶対パスの PNG を指し、public/ に実在する", () => {
    for (const icon of manifest.icons) {
      expect(icon.src).toMatch(/^\/.+\.png$/);
      expect(icon.type).toBe("image/png");
      expect(() =>
        readFileSync(join(process.cwd(), "public", icon.src.slice(1))),
      ).not.toThrow();
    }
  });

  it("テーマ色はファビコンの背景（THEME_COLOR）と揃っている", () => {
    expect(manifest.theme_color).toBe(THEME_COLOR);
    expect(THEME_COLOR).toBe("#4f46e5");
  });
});
