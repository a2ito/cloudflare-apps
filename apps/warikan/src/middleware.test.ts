import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionState } from "@/server/auth";
import { testAdmin } from "@/test/context";

const mocks = vi.hoisted(() => ({
  state: { user: null, denied: false } as SessionState,
  calls: 0,
}));
vi.mock("@/server/auth", () => ({
  getSessionState: async () => {
    mocks.calls += 1;
    return mocks.state;
  },
}));

const { default: middleware } = await import("@/middleware/auth");

type Handler = (c: never, next: () => Promise<unknown>) => Promise<unknown>;

/** ミドルウェアを 1 回動かす。next が呼ばれたか、context に何が載ったかを返す */
async function run(
  path: string,
  init: { method?: string; origin?: string } = {},
) {
  const url = `https://warikan.example.com${path}`;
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

const SELF = "https://warikan.example.com";

beforeEach(() => {
  mocks.state = { user: null, denied: false };
  mocks.calls = 0;
});

describe("グループの画面（ログイン不要）", () => {
  it.each(["/", "/g/abc", "/offline", "/robots.txt", "/sw.js"])(
    "%s は未ログインでも開け、セッションを確かめない",
    async (path) => {
      const { nextCalled } = await run(path);
      expect(nextCalled).toBe(true);
      expect(mocks.calls).toBe(0);
    },
  );

  it("グループの操作は、同じオリジンからなら未ログインでも通す", async () => {
    const { nextCalled } = await run("/g/abc?addMember", {
      method: "POST",
      origin: SELF,
    });
    expect(nextCalled).toBe(true);
  });

  it.each(["/?create", "/g/abc?addMember", "/g/abc?removeExpense"])(
    "別オリジンからの書き込み %s は 403（ログインが無いぶん CSRF を塞ぐ）",
    async (path) => {
      const { result, nextCalled } = await run(path, {
        method: "POST",
        origin: "https://evil.example.com",
      });
      expect(nextCalled).toBe(false);
      expect((result as Response).status).toBe(403);
    },
  );

  it("Origin の無い書き込みも 403", async () => {
    const { result } = await run("/g/abc?addMember", { method: "POST" });
    expect((result as Response).status).toBe(403);
  });

  it("Google からの戻り（GET）は Origin を問わず通す", async () => {
    const { nextCalled } = await run("/api/auth/callback/google");
    expect(nextCalled).toBe(true);
  });

  it("better-auth への Origin の無い書き込みは 403（ほかの入口はルートでも 404）", async () => {
    const { result } = await run("/api/auth/sign-in/social", {
      method: "POST",
    });
    expect((result as Response).status).toBe(403);
  });
});

describe("管理画面（未ログイン）", () => {
  it.each(["/admin", "/admin/g/abc"])(
    "%s は /admin/login へ送る",
    async (path) => {
      const { result, nextCalled } = await run(path);
      expect(nextCalled).toBe(false);
      expect((result as Response).headers.get("location")).toBe("/admin/login");
    },
  );

  it("許可リストから外れた人には、その旨を出すエラーを付けて送る", async () => {
    mocks.state = { user: null, denied: true };
    const { result } = await run("/admin");
    expect((result as Response).headers.get("location")).toBe(
      "/admin/login?error=AccessDenied",
    );
  });

  it("/admin/login・manifest・アイコンは開ける", async () => {
    for (const path of [
      "/admin/login",
      "/admin/manifest.webmanifest",
      "/admin/apple-icon.png",
    ])
      expect((await run(path)).nextCalled).toBe(true);
  });

  it("書き込み（ページアクション）は、同じオリジンからでもリダイレクトせず 401", async () => {
    const { result, nextCalled } = await run("/admin/g/abc?delete", {
      method: "POST",
      origin: SELF,
    });
    expect(nextCalled).toBe(false);
    expect((result as Response).status).toBe(401);
  });

  it("別オリジンからの書き込みは 403", async () => {
    const { result } = await run("/admin/g/abc?delete", {
      method: "POST",
      origin: "https://evil.example.com",
    });
    expect((result as Response).status).toBe(403);
  });
});

describe("管理画面（ログイン済み）", () => {
  it("管理者を context に載せて通す", async () => {
    mocks.state = { user: testAdmin };
    const { nextCalled, store } = await run("/admin");
    expect(nextCalled).toBe(true);
    expect(store.get("sessionUser")).toEqual(testAdmin);
  });

  it("同じオリジンからの削除は通す", async () => {
    mocks.state = { user: testAdmin };
    const { nextCalled } = await run("/admin/g/abc?delete", {
      method: "POST",
      origin: SELF,
    });
    expect(nextCalled).toBe(true);
  });
});

describe("ログイン・ログアウトの入口", () => {
  it.each(["/api/logout", "/api/login/google"])(
    "%s は別オリジンからの POST を 403 で断る",
    async (path) => {
      const { result, nextCalled } = await run(path, {
        method: "POST",
        origin: "https://evil.example.com",
      });
      expect(nextCalled).toBe(false);
      expect((result as Response).status).toBe(403);
    },
  );

  it.each(["/api/logout", "/api/login/google"])(
    "%s は同じオリジンなら、セッションの有無を問わず通す",
    async (path) => {
      const { nextCalled } = await run(path, { method: "POST", origin: SELF });
      expect(nextCalled).toBe(true);
    },
  );
});
