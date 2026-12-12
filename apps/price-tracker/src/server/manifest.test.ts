import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEME_COLOR } from "@/lib/theme";

/** 旧版の src/app/manifest.ts と同じ内容を、静的ファイル public/manifest.webmanifest として配る */
type Icon = { src: string; sizes: string; type: string; purpose?: string };
type Manifest = {
  name: string;
  short_name: string;
  start_url: string;
  display: string;
  theme_color: string;
  icons: Icon[];
};

const m = JSON.parse(
  readFileSync(join(process.cwd(), "public", "manifest.webmanifest"), "utf8"),
) as Manifest;

describe("manifest", () => {
  it("インストールに必要な項目が揃っている", () => {
    expect(m.name).toBe("最安値メモ");
    expect(m.short_name).toBeTruthy();
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
  });

  it("Chrome が要求する 192 と 512 のアイコンを持つ", () => {
    const sizes = m.icons
      .filter((i) => i.purpose !== "maskable")
      .map((i) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  });

  it("Android のアダプティブアイコン用に maskable を持つ", () => {
    expect(m.icons.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("アイコンはすべて絶対パスの PNG を指す", () => {
    for (const icon of m.icons) {
      expect(icon.src).toMatch(/^\/.+\.png$/);
      expect(icon.type).toBe("image/png");
    }
  });

  it("テーマ色はファビコンの背景と揃っている", () => {
    expect(m.theme_color).toBe(THEME_COLOR);
    expect(THEME_COLOR).toBe("#059669");
  });
});
