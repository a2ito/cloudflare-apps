import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ホーム画面に追加したときの見た目と起動方法を決める public/manifest.webmanifest。
 * 旧版は src/app/manifest.ts が返していた。静的ファイルにしたのは、ブラウザが Cookie を付けずに
 * 取りに行くため（ログインのガードの外で配る。src/server/guard.ts）。
 */
type Icon = { src: string; sizes: string; type: string; purpose: string };
type Manifest = {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  theme_color: string;
  background_color: string;
  icons: Icon[];
  shortcuts: { name: string; url: string }[];
};

const m = JSON.parse(
  readFileSync(join(process.cwd(), "public", "manifest.webmanifest"), "utf8"),
) as Manifest;

describe("manifest", () => {
  it("ホーム画面から単独のアプリとして起動する", () => {
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/");
    expect(m.scope).toBe("/");
  });

  it("インストールに必要な 192 と 512 のアイコンを持つ", () => {
    const sizes = m.icons.map((i) => i.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
  });

  it("端末の形に切り抜かれる maskable アイコンを持つ", () => {
    expect(m.icons.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("参照しているアイコンが public に実在する", () => {
    for (const icon of m.icons) {
      const path = join(process.cwd(), "public", icon.src);
      expect(existsSync(path), `${icon.src} がありません`).toBe(true);
    }
  });

  it("名前と色が設定されている", () => {
    expect(m.name).toBe("さけログ");
    expect(m.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(m.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("ショートカットの行き先は実在する画面", () => {
    expect(m.shortcuts).toEqual([
      { name: "お酒を記録する", url: "/drinks/new" },
    ]);
  });
});

describe("Service Worker", () => {
  const sw = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");

  it("Void のビルド出力（/assets/）をキャッシュする。旧版の /_next/static/ ではない", () => {
    expect(sw).toContain('url.pathname.startsWith("/assets/")');
    // 旧版のアセットの扱いは残さない（コメントの説明は除き、コードとして書かれていないこと）
    expect(sw).not.toMatch(/startsWith\("\/_next\//);
  });

  it("HTML と API はキャッシュしない（ログインした本人にしか見せないため）", () => {
    expect(sw).not.toContain('startsWith("/api/")');
  });

  it("旧版のキャッシュ名（sakelog-v1）を使い回さない（古い /offline を捨てるため）", () => {
    expect(sw).not.toContain('"sakelog-v1"');
  });

  it("案内ページは Cookie を付けずに取る（ログイン中の人の名前を残さないため）", () => {
    expect(sw).toContain('new Request(OFFLINE_URL, { credentials: "omit" })');
    expect(sw).not.toContain("addAll(");
    expect(sw).not.toContain('"sakelog-v2"');
  });
});
