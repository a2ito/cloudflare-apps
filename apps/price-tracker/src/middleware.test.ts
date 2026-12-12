import { beforeEach, describe, expect, it, vi } from "vitest";
import { testUser } from "@/test/context";

const mocks = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("@/server/auth", () => ({ getSessionUser: async () => mocks.user }));

const { default: middleware } = await import("@/middleware/auth");

type Handler = (c: never, next: () => Promise<unknown>) => Promise<unknown>;

/** ミドルウェアを 1 回動かす。next が呼ばれたか、context に何が載ったかを返す */
async function run(
  path: string,
  init: { method?: string; origin?: string } = {},
) {
  const url = `https://price-tracker.example.com${path}`;
  const raw = new Request(url, {
    method: init.method ?? "GET",
    headers: init.origin ? { origin: init.origin } : {},
  });
  const store = new Map<string, unknown>();
  const c = {
    req: { url, raw, method: raw.method },
    set: (key: string, value: unknown) => store.set(key, value),
    text: (message: string, status = 200) => new Response(message, { status }),
    redirect: (location: string) =>
      new Response(null, { status: 302, headers: { location } }),
  };
  let nextCalled = false;
  const result = await (middleware as unknown as Handler)(
    c as never,
    async () => {
      nextCalled = true;
    },
  );
  return { result, nextCalled, store };
}

beforeEach(() => {
  mocks.user = null;
});

describe("未ログイン", () => {
  it("画面は /login へ送る", async () => {
    const { result, nextCalled } = await run("/");
    expect(nextCalled).toBe(false);
    expect((result as Response).headers.get("location")).toBe("/login");
  });

  it("/login は開ける", async () => {
    expect((await run("/login")).nextCalled).toBe(true);
  });

  it("書き込み（ページアクション）は、同じオリジンからでもリダイレクトせず 401", async () => {
    const { result, nextCalled } = await run("/products/1?createRecord", {
      method: "POST",
      origin: "https://price-tracker.example.com",
    });
    expect(nextCalled).toBe(false);
    expect((result as Response).status).toBe(401);
  });

  it("robots.txt と /assets/ と Google からの戻りは通す", async () => {
    for (const path of [
      "/robots.txt",
      "/assets/app.js",
      "/api/auth/callback/google",
    ])
      expect((await run(path)).nextCalled).toBe(true);
  });

  it("better-auth のほかの入口（get-session など）は通さず 401", async () => {
    const { result, nextCalled } = await run("/api/auth/get-session");
    expect(nextCalled).toBe(false);
    expect((result as Response).status).toBe(401);
  });

  it("足した API は既定で守る（/api/ 全体は通さない）", async () => {
    const { nextCalled } = await run("/api/anything");
    expect(nextCalled).toBe(false);
  });

  it("/api/ 配下（画像）は、ログイン画面へのリダイレクトではなく 401（旧版と同じ応答）", async () => {
    for (const method of ["GET", "HEAD"]) {
      const { result, nextCalled } = await run("/api/images/products/a.jpg", {
        method,
      });
      expect(nextCalled).toBe(false);
      expect((result as Response).status).toBe(401);
      expect((result as Response).headers.get("location")).toBeNull();
    }
  });

  it("商品ページなど /api/ の外の画面は /login へ送る", async () => {
    const { result } = await run("/products/1");
    expect((result as Response).headers.get("location")).toBe("/login");
  });

  it("manifest・アイコン・sw.js はログイン前でも取れる（旧版は認証の外）", async () => {
    for (const path of [
      "/manifest.webmanifest",
      "/favicon.svg",
      "/apple-touch-icon.png",
      "/icon-192.png",
      "/sw.js",
    ])
      expect((await run(path)).nextCalled).toBe(true);
  });
});

describe("別オリジンからの書き込み（CSRF）", () => {
  it.each([
    "/products/1?createRecord",
    "/products/1?deleteRecord",
    "/api/logout",
    "/api/login/google",
  ])("%s は 403", async (path) => {
    mocks.user = testUser;
    const { result, nextCalled } = await run(path, {
      method: "POST",
      origin: "https://evil.example.com",
    });
    expect(nextCalled).toBe(false);
    expect((result as Response).status).toBe(403);
  });

  it("Origin の無い書き込みも 403", async () => {
    mocks.user = testUser;
    const { result } = await run("/products/1?createRecord", {
      method: "POST",
    });
    expect((result as Response).status).toBe(403);
  });
});

describe("ログイン済み", () => {
  it("ユーザを context に載せて通す。ブラウザに渡す shared には表示に要るものだけ載せる", async () => {
    mocks.user = testUser;
    const { nextCalled, store } = await run("/");
    expect(nextCalled).toBe(true);
    expect(store.get("sessionUser")).toEqual(testUser);
    expect(store.get("shared")).toEqual({
      user: { name: "Tester", email: "tester@example.com", image: null },
    });
  });

  it("/api/ 配下（画像）も通す", async () => {
    mocks.user = testUser;
    expect((await run("/api/images/products/a.jpg")).nextCalled).toBe(true);
  });

  it("同じオリジンからの書き込みは通す", async () => {
    mocks.user = testUser;
    const { nextCalled } = await run("/products/1?createRecord", {
      method: "POST",
      origin: "https://price-tracker.example.com",
    });
    expect(nextCalled).toBe(true);
  });
});
