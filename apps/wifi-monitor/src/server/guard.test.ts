import { describe, expect, it } from "vitest";
import { isFormEndpoint, isSameOriginWrite, isUnguarded } from "./guard";

describe("isUnguarded", () => {
  it.each([
    "/robots.txt",
    "/assets/pages-client-abc.js",
    "/api/auth/callback/google",
    "/api/login/google",
    "/api/logout",
    "/api/samples",
    "/__void/ready",
  ])("%s はログイン無しで通す", (path) => expect(isUnguarded(path)).toBe(true));

  it.each([
    "/",
    "/login.json",
    "/api",
    "/api/devices",
    "/api/samples/x",
    "/api/samplesx",
    "/api/authx",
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
    new Request("https://wifi.example.com/devices/1?delete", {
      method: "POST",
      headers,
    });

  it("GET は Origin を問わない", () => {
    expect(isSameOriginWrite(new Request("https://wifi.example.com/"))).toBe(
      true,
    );
  });

  it("同じオリジンからの POST は通す", () => {
    expect(
      isSameOriginWrite(post({ origin: "https://wifi.example.com" })),
    ).toBe(true);
  });

  it("別オリジン（兄弟サブドメインを含む）からの POST は弾く", () => {
    expect(
      isSameOriginWrite(post({ origin: "https://evil.example.com" })),
    ).toBe(false);
    expect(isSameOriginWrite(post({ origin: "http://wifi.example.com" }))).toBe(
      false,
    );
  });

  it("Origin の無い POST は弾く（ブラウザは必ず付ける）", () => {
    expect(isSameOriginWrite(post({}))).toBe(false);
  });
});
