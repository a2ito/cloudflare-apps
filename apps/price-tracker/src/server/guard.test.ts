import { describe, expect, it } from "vitest";
import {
  isApiPath,
  isFormEndpoint,
  isSameOriginWrite,
  isUnguarded,
} from "./guard";

describe("isUnguarded", () => {
  it.each([
    "/robots.txt",
    "/manifest.webmanifest",
    "/favicon.svg",
    "/apple-touch-icon.png",
    "/icon-192.png",
    "/icon-512.png",
    "/icon-maskable-512.png",
    "/sw.js",
    "/assets/pages-client-abc.js",
    "/api/auth/callback/google",
    "/api/login/google",
    "/api/logout",
    "/__void/ready",
  ])("%s はログイン無しで通す", (path) => expect(isUnguarded(path)).toBe(true));

  it.each([
    // better-auth のほかの入口は外に出さない（get-session は持ち主の id を返す）
    "/api/auth/get-session",
    "/api/auth/sign-in/social",
    "/",
    "/login.json",
    "/api",
    "/api/images/products/a.jpg",
    "/api/authx",
    "/api/logoutx",
    "/assetsX/a.js",
    "/robots.txt/x",
    "/sw.js.map",
    "/icon-192.png/x",
    "/manifest.webmanifest/x",
    "/__voidx",
    "/__void/scheduled",
    "/__void/ready/x",
  ])("%s はガードを通す（足した API や画面のパスは既定で守る）", (path) =>
    expect(isUnguarded(path)).toBe(false),
  );
});

describe("isApiPath", () => {
  it.each(["/api/images/products/a.jpg", "/api/anything", "/api/"])(
    "%s は /api/ 配下",
    (path) => expect(isApiPath(path)).toBe(true),
  );
  it.each(["/", "/api", "/apiary", "/products/1", "/login"])(
    "%s は画面",
    (path) => expect(isApiPath(path)).toBe(false),
  );
});

describe("isFormEndpoint", () => {
  it.each(["/api/logout", "/api/login/google"])(
    "%s は自分のオリジンからだけ受け付ける",
    (path) => expect(isFormEndpoint(path)).toBe(true),
  );
  it.each(["/api/auth/callback/google", "/api/logoutx", "/"])(
    "%s は対象外",
    (path) => expect(isFormEndpoint(path)).toBe(false),
  );
});

describe("isSameOriginWrite", () => {
  const post = (headers: Record<string, string>) =>
    new Request("https://price-tracker.example.com/products/1?createRecord", {
      method: "POST",
      headers,
    });

  it("GET は Origin を問わない", () => {
    expect(
      isSameOriginWrite(new Request("https://price-tracker.example.com/")),
    ).toBe(true);
  });

  it("同じオリジンからの POST は通す", () => {
    expect(
      isSameOriginWrite(post({ origin: "https://price-tracker.example.com" })),
    ).toBe(true);
  });

  it("別オリジン（兄弟サブドメインを含む）からの POST は弾く", () => {
    expect(
      isSameOriginWrite(post({ origin: "https://evil.example.com" })),
    ).toBe(false);
    expect(
      isSameOriginWrite(post({ origin: "http://price-tracker.example.com" })),
    ).toBe(false);
  });

  it("Origin の無い POST は弾く（ブラウザは必ず付ける）", () => {
    expect(isSameOriginWrite(post({}))).toBe(false);
  });
});
