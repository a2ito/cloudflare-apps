import { describe, expect, it } from "vitest";
import { ADMIN_THEME_COLOR } from "./admin-manifest";
import { headForPath } from "./head";

const metaOf = (path: string, name: string) =>
  headForPath(path).meta?.find((m) => m.name === name)?.content;
const linkOf = (path: string, rel: string) =>
  headForPath(path).link?.filter((l) => l.rel === rel);

describe("headForPath", () => {
  it("一般向けは一般向けの manifest とアイコンを指す", () => {
    expect(linkOf("/g/abc", "manifest")).toEqual([
      { rel: "manifest", href: "/manifest.webmanifest" },
    ]);
    expect(linkOf("/", "apple-touch-icon")?.[0]?.href).toBe("/apple-icon.png");
    expect(metaOf("/", "theme-color")).toBe("#10b981");
    expect(headForPath("/").title).toBe("warikan | みんなで割り勘");
  });

  it.each(["/admin", "/admin/login", "/admin/g/abc"])(
    "%s は管理画面用の manifest・アイコン・色に差し替え、検索に載せない",
    (path) => {
      // link は設定と足し合わされるので、manifest が 1 つだけであること
      expect(linkOf(path, "manifest")).toEqual([
        { rel: "manifest", href: "/admin/manifest.webmanifest" },
      ]);
      expect(linkOf(path, "apple-touch-icon")?.[0]?.href).toBe(
        "/admin/apple-icon.png",
      );
      expect(metaOf(path, "theme-color")).toBe(ADMIN_THEME_COLOR);
      expect(metaOf(path, "apple-mobile-web-app-title")).toBe("warikan 管理");
      expect(metaOf(path, "robots")).toBe("noindex, nofollow");
      expect(headForPath(path).title).toBe("管理 | warikan");
    },
  );

  it("/administrator のような別のパスは管理画面にしない", () => {
    expect(linkOf("/administrator", "manifest")?.[0]?.href).toBe(
      "/manifest.webmanifest",
    );
  });

  it("viewport は端末の表示領域いっぱいに広げる", () => {
    expect(metaOf("/", "viewport")).toContain("viewport-fit=cover");
  });
});
