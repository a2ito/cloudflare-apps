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
  const url = `https://spec-compare.example.com${path}`;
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
    const { result, nextCalled } = await run("/?createCategory", {
      method: "POST",
      origin: "https://spec-compare.example.com",
    });
    expect(nextCalled).toBe(false);
    expect((result as Response).status).toBe(401);
  });

  it("robots.txt・PWA の静的ファイル・/assets/・Google からの戻りは通す", async () => {
    for (const path of [
      "/robots.txt",
      "/manifest.webmanifest",
      "/sw.js",
      "/icon-192.png",
      "/assets/app.js",
      "/api/auth/callback/google",
    ])
      expect((await run(path)).nextCalled).toBe(true);
  });

  it("better-auth のほかの入口（get-session など）は外に出さず、401 で断る", async () => {
    const { result, nextCalled } = await run("/api/auth/get-session");
    expect(nextCalled).toBe(false);
    expect((result as Response).status).toBe(401);
  });

  it("画像（/api/images/）は旧版どおり、リダイレクトせず 401", async () => {
    const { result, nextCalled } = await run("/api/images/products/a.jpg");
    expect(nextCalled).toBe(false);
    expect((result as Response).status).toBe(401);
    expect(await (result as Response).text()).toBe("Unauthorized");
  });

  it("足した API は既定で守る（/api/ 全体は通さない）。リダイレクトではなく 401", async () => {
    const { result, nextCalled } = await run("/api/products");
    expect(nextCalled).toBe(false);
    expect((result as Response).status).toBe(401);
  });

  it("画面のパスは /login へ送る", async () => {
    const { result } = await run("/categories/1");
    expect((result as Response).headers.get("location")).toBe("/login");
  });
});

describe("別オリジンからの書き込み（CSRF）", () => {
  it.each([
    "/?createCategory",
    "/products/1?favorite",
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
    const { result } = await run("/?createCategory", { method: "POST" });
    expect((result as Response).status).toBe(403);
  });
});

describe("ログイン済み", () => {
  it("ユーザを context に載せて通す。ブラウザに渡す shared に id は含めない", async () => {
    mocks.user = testUser;
    const { nextCalled, store } = await run("/");
    expect(nextCalled).toBe(true);
    expect(store.get("sessionUser")).toEqual(testUser);
    expect(store.get("shared")).toEqual({
      user: { name: "Tester", email: "tester@example.com", image: null },
    });
  });

  it("同じオリジンからの書き込みは通す", async () => {
    mocks.user = testUser;
    const { nextCalled } = await run("/?createCategory", {
      method: "POST",
      origin: "https://spec-compare.example.com",
    });
    expect(nextCalled).toBe(true);
  });
});
