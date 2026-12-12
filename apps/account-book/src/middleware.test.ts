import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userId: null as string | null,
  hasGroup: true,
}));
vi.mock("@/server/auth", () => ({ getSessionUser: async () => mocks.userId }));
vi.mock("@/db", () => ({ getDb: async () => ({}) }));
vi.mock("@/lib/getUserGroupId", () => ({
  getUserGroupId: async () => {
    if (!mocks.hasGroup) throw new Error("USER_HAS_NO_GROUP");
    return "g1";
  },
}));

const { default: middleware } = await import("@/middleware/auth");

type Handler = (c: never, next: () => Promise<unknown>) => Promise<unknown>;

/** ミドルウェアを 1 回動かす。next が呼ばれたか、context に何が載ったかを返す */
async function run(
  path: string,
  init: { method?: string; origin?: string } = {},
) {
  const url = `https://account-book.example.com${path}`;
  const raw = new Request(url, {
    method: init.method ?? "GET",
    headers: init.origin ? { origin: init.origin } : {},
  });
  const store = new Map<string, unknown>();
  const c = {
    req: { url, raw, method: raw.method },
    set: (key: string, value: unknown) => store.set(key, value),
    text: (message: string, status = 200) => new Response(message, { status }),
    json: (body: unknown, status = 200) => Response.json(body, { status }),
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
  mocks.userId = null;
  mocks.hasGroup = true;
});

describe("未ログイン", () => {
  it.each([
    "/",
    "/add",
    "/categories",
    "/subscriptions",
    "/tags",
    "/tags/1",
    "/yearly",
  ])("画面 %s は /login へ送る", async (path) => {
    const { result, nextCalled } = await run(path);
    expect(nextCalled).toBe(false);
    expect((result as Response).headers.get("location")).toBe("/login");
  });

  it("/login と /unauthorized は開ける（旧版もミドルウェアの対象外）", async () => {
    expect((await run("/login")).nextCalled).toBe(true);
    expect((await run("/unauthorized")).nextCalled).toBe(true);
  });

  it.each([
    "/api/expenses",
    "/api/expenses/summary",
    "/api/expenses/1/receipt",
    "/api/categories",
    "/api/tags",
    "/api/subscriptions",
    "/api/yearly",
  ])("API %s はリダイレクトせず 401 の JSON（旧版と同じ）", async (path) => {
    const { result, nextCalled } = await run(path);
    expect(nextCalled).toBe(false);
    const response = result as Response;
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
  });

  it("書き込みの API も 401（同じオリジンからでもリダイレクトしない）", async () => {
    const { result } = await run("/api/expenses", {
      method: "POST",
      origin: "https://account-book.example.com",
    });
    expect((result as Response).status).toBe(401);
  });

  it("robots.txt・favicon.ico・/assets/・better-auth の入口は通す", async () => {
    for (const path of [
      "/robots.txt",
      "/favicon.ico",
      "/assets/app.js",
      "/api/auth/google/callback",
    ])
      expect((await run(path)).nextCalled).toBe(true);
  });
});

describe("別オリジンからの書き込み（CSRF）", () => {
  it.each([
    ["/api/expenses", "https://evil.example.com"],
    ["/api/expenses/1", "https://evil.example.com"],
    ["/api/expenses/1/receipt", "http://account-book.example.com"],
  ])("%s への %s からの POST は 403", async (path, origin) => {
    mocks.userId = "u1";
    const { result, nextCalled } = await run(path, { method: "POST", origin });
    expect(nextCalled).toBe(false);
    expect((result as Response).status).toBe(403);
  });

  it("ログイン・ログアウトの入口も別オリジンからは 403", async () => {
    for (const path of ["/api/logout", "/api/login/google"]) {
      const { result } = await run(path, {
        method: "POST",
        origin: "https://evil.example.com",
      });
      expect((result as Response).status).toBe(403);
    }
  });
});

describe("ログイン済み", () => {
  it("グループに所属していれば通し、ユーザの id を context に載せる", async () => {
    mocks.userId = "u1";
    const { nextCalled, store } = await run("/");
    expect(nextCalled).toBe(true);
    expect(store.get("sessionUserId")).toBe("u1");
  });

  it("同じオリジンからの書き込みは通す", async () => {
    mocks.userId = "u1";
    const { nextCalled } = await run("/api/expenses", {
      method: "POST",
      origin: "https://account-book.example.com",
    });
    expect(nextCalled).toBe(true);
  });

  it("グループ未所属の画面は /unauthorized へ送る", async () => {
    mocks.userId = "u1";
    mocks.hasGroup = false;
    const { result, nextCalled } = await run("/");
    expect(nextCalled).toBe(false);
    expect((result as Response).headers.get("location")).toBe("/unauthorized");
  });

  it("グループ未所属でも /login と /unauthorized は開ける（ループさせない）", async () => {
    mocks.userId = "u1";
    mocks.hasGroup = false;
    expect((await run("/login")).nextCalled).toBe(true);
    expect((await run("/unauthorized")).nextCalled).toBe(true);
  });

  it("グループ未所属の API はミドルウェアでは止めない（authorize が 403 を返す）", async () => {
    mocks.userId = "u1";
    mocks.hasGroup = false;
    expect((await run("/api/expenses")).nextCalled).toBe(true);
  });
});
