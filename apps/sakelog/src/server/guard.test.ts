import { describe, expect, it } from "vitest";
import {
  isApiPath,
  isFormEndpoint,
  isSameOriginWrite,
  isUnguarded,
  PUBLIC_PAGES,
} from "./guard";

describe("isUnguarded", () => {
  it.each([
    "/robots.txt",
    // PWA として入れるのに、ログイン前でも取れる必要があるもの
    "/manifest.webmanifest",
    "/sw.js",
    "/favicon.ico",
    "/icons/icon-192.png",
    "/assets/pages-client-abc.js",
    "/api/auth/callback/google",
    "/api/login/google",
    "/api/logout",
    "/__void/ready",
  ])("%s はログイン無しで通す", (path) => expect(isUnguarded(path)).toBe(true));

  it.each([
    "/",
    "/login.json",
    "/api",
    "/api/photos/drinks/1/a.jpg",
    "/api/authx",
    "/login",
    "/offline",
    "/guide",
    "/drinks/new",
    "/iconsX/a.png",
    "/sw.js/x",
    "/manifest.webmanifest.json",
    // better-auth のほかの入口は外に出さない（get-session は持ち主の id を返す）
    "/api/auth/get-session",
    "/api/auth/sign-in/social",
    "/api/logoutx",
    "/assetsX/a.js",
    "/robots.txt/x",
    "/__voidx",
    "/__void/scheduled",
    "/__void/ready/x",
  ])("%s はガードを通す（足した API や画面のパスは既定で守る）", (path) =>
    expect(isUnguarded(path)).toBe(false),
  );
});

describe("PUBLIC_PAGES", () => {
  it("ログイン前に開ける画面は、ログインと圏外の案内だけ", () => {
    expect([...PUBLIC_PAGES].sort()).toEqual(["/login", "/offline"]);
  });
});

describe("isApiPath", () => {
  it.each(["/api/photos/drinks/1/a.jpg", "/api/auth/get-session"])(
    "%s は API（未ログインには 401 を返す）",
    (path) => expect(isApiPath(path)).toBe(true),
  );
  it.each(["/", "/guide", "/apix", "/drinks/1"])("%s は画面", (path) =>
    expect(isApiPath(path)).toBe(false),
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
    new Request("https://sakelog.example.com/?add", {
      method: "POST",
      headers,
    });

  it("GET は Origin を問わない", () => {
    expect(isSameOriginWrite(new Request("https://sakelog.example.com/"))).toBe(
      true,
    );
  });

  it("同じオリジンからの POST は通す", () => {
    expect(
      isSameOriginWrite(post({ origin: "https://sakelog.example.com" })),
    ).toBe(true);
  });

  it("別オリジン（兄弟サブドメインを含む）からの POST は弾く", () => {
    expect(
      isSameOriginWrite(post({ origin: "https://evil.example.com" })),
    ).toBe(false);
    expect(
      isSameOriginWrite(post({ origin: "http://sakelog.example.com" })),
    ).toBe(false);
  });

  it("Origin の無い POST は弾く（ブラウザは必ず付ける）", () => {
    expect(isSameOriginWrite(post({}))).toBe(false);
  });
});
