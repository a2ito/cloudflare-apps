import { describe, expect, it, vi } from "vitest";
import { fakeContext, testUser } from "@/test/context";

vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));
const { loader } = await import("@/pages/login.server");

const run = async (c: ReturnType<typeof fakeContext>) =>
  (loader as unknown as (c: never) => Promise<unknown>)(c as never);

describe("ログイン画面", () => {
  it("未ログインで開いたら、ブラウザに残った写真のキャッシュを捨てさせる", async () => {
    const c = fakeContext({ user: null });
    expect(await run(c)).toEqual({ message: null });
    expect(c.responseHeaders.get("clear-site-data")).toBe('"cache"');
  });

  it("ログイン中なら記録の画面へ送り、キャッシュは残す", async () => {
    const c = fakeContext({ user: testUser });
    expect((await run(c)) as Response).toHaveProperty("status", 302);
    expect(c.responseHeaders.get("clear-site-data")).toBeNull();
  });
});
