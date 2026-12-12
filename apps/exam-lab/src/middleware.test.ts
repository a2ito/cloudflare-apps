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
  const url = `https://exam-lab.example.com${path}`;
  const raw = new Request(url, {
    method: init.method ?? "GET",
    headers: init.origin ? { origin: init.origin } : {},
  });
  const store = new Map<string, unknown>();
  const c = {
    req: { url, raw, method: raw.method },
    set: (key: string, value: unknown) => store.set(key, value),
    text: (message: string, status = 200) => new Response(message, { status }),
    json: (data: unknown, status = 200) =>
      new Response(JSON.stringify(data), { status }),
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
  it("画面はログイン画面（/）へ送る", async () => {
    const { result, nextCalled } = await run("/dashboard");
    expect(nextCalled).toBe(false);
    expect((result as Response).headers.get("location")).toBe("/");
  });

  it("ログイン画面（/）は開ける", async () => {
    expect((await run("/")).nextCalled).toBe(true);
  });

  it("API は、同じオリジンからでもリダイレクトせず 401（本文は旧版と同じ）", async () => {
    for (const method of ["GET", "POST", "PUT", "DELETE"]) {
      const { result, nextCalled } = await run("/api/questions", {
        method,
        origin: "https://exam-lab.example.com",
      });
      expect(nextCalled).toBe(false);
      expect((result as Response).status).toBe(401);
      expect(await (result as Response).json()).toEqual({
        error: "Unauthorized",
      });
    }
  });

  it("robots.txt・favicon・テーマのアイコンと /assets/ と Google からの戻りは通す", async () => {
    for (const path of [
      "/robots.txt",
      "/favicon.ico",
      "/light.svg",
      "/dark.svg",
      "/assets/app.js",
      "/api/auth/callback/google",
    ])
      expect((await run(path)).nextCalled).toBe(true);
  });

  it("足した API は既定で守る（/api/ 全体は通さない）", async () => {
    const { result, nextCalled } = await run("/api/anything-new");
    expect(nextCalled).toBe(false);
    expect((result as Response).status).toBe(401);
  });
});

describe("別オリジンからの書き込み（CSRF）", () => {
  it.each([
    "/api/exams",
    "/api/questions/1",
    "/api/exam-sessions/1",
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
    const { result } = await run("/api/exams", { method: "POST" });
    expect((result as Response).status).toBe(403);
  });
});

describe("ログイン済み", () => {
  it("ユーザを context に載せて通す", async () => {
    mocks.user = testUser;
    const { nextCalled, store } = await run("/dashboard");
    expect(nextCalled).toBe(true);
    expect(store.get("sessionUser")).toEqual(testUser);
  });

  it("同じオリジンからの書き込みは通す", async () => {
    mocks.user = testUser;
    const { nextCalled } = await run("/api/exams", {
      method: "POST",
      origin: "https://exam-lab.example.com",
    });
    expect(nextCalled).toBe(true);
  });
});
