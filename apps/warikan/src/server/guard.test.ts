import { describe, expect, it } from "vitest";
import { isSameOriginWrite, requiresAdmin } from "./guard";

describe("requiresAdmin", () => {
  it.each(["/admin", "/admin/", "/admin/g/abc", "/admin/login/", "/admin/x"])(
    "%s は管理者だけに開く",
    (path) => expect(requiresAdmin(path)).toBe(true),
  );

  it.each([
    "/admin/login",
    "/admin/manifest.webmanifest",
    "/admin/apple-icon.png",
  ])(
    "%s はログイン無しで開ける（ログイン画面と、Cookie 無しで取りに来る静的な値）",
    (path) => expect(requiresAdmin(path)).toBe(false),
  );

  it.each([
    "/",
    "/g/abc",
    "/offline",
    "/robots.txt",
    "/sw.js",
    "/manifest.webmanifest",
    "/assets/pages-client-abc.js",
    "/api/auth/callback/google",
    "/api/login/google",
    "/api/logout",
    "/__void/ready",
    // /admin で始まるだけの別のパスは対象外（前方一致で広げすぎない）
    "/administrator",
    "/adminx",
  ])("%s はグループの画面などの公開側で、ガードしない", (path) =>
    expect(requiresAdmin(path)).toBe(false),
  );
});

describe("isSameOriginWrite", () => {
  const post = (headers: Record<string, string>) =>
    new Request("https://warikan.example.com/g/abc?addMember", {
      method: "POST",
      headers,
    });

  it("GET は Origin を問わない", () => {
    expect(isSameOriginWrite(new Request("https://warikan.example.com/"))).toBe(
      true,
    );
  });

  it("同じオリジンからの POST は通す", () => {
    expect(
      isSameOriginWrite(post({ origin: "https://warikan.example.com" })),
    ).toBe(true);
  });

  it("別オリジン（兄弟サブドメインを含む）からの POST は弾く", () => {
    expect(
      isSameOriginWrite(post({ origin: "https://evil.example.com" })),
    ).toBe(false);
    expect(
      isSameOriginWrite(post({ origin: "http://warikan.example.com" })),
    ).toBe(false);
  });

  it("Origin の無い POST は弾く（ブラウザは必ず付ける）", () => {
    expect(isSameOriginWrite(post({}))).toBe(false);
  });
});
