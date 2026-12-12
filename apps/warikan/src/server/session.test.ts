import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeContext, testAdmin } from "@/test/context";

const mocks = vi.hoisted(() => ({ getSessionUser: vi.fn() }));
vi.mock("@/server/auth", () => ({
  getSessionUser: (headers: Headers) => mocks.getSessionUser(headers),
}));

const { requireUser } = await import("@/server/session");

type Context = Parameters<typeof requireUser>[0];
const asContext = (c: ReturnType<typeof fakeContext>) =>
  c as unknown as Context;

beforeEach(() => {
  mocks.getSessionUser.mockReset();
});

describe("requireUser", () => {
  it("ミドルウェアが載せた管理者はそのまま返す（セッションを確かめ直さない）", async () => {
    const user = await requireUser(asContext(fakeContext({ user: testAdmin })));
    expect(user).toEqual(testAdmin);
    expect(mocks.getSessionUser).not.toHaveBeenCalled();
  });

  it("ミドルウェアが未ログイン（null）と確かめた結果は、セッションを見直さずに信じる", async () => {
    // 見直すと、ミドルウェアと食い違ったときに未ログインのはずの人が通る
    mocks.getSessionUser.mockResolvedValue(testAdmin);
    const user = await requireUser(asContext(fakeContext({ user: null })));
    expect(user).toBeNull();
    expect(mocks.getSessionUser).not.toHaveBeenCalled();
  });

  it("ミドルウェアが載せていない（/admin の外）ときだけ、セッションから確かめる", async () => {
    mocks.getSessionUser.mockResolvedValue(testAdmin);
    const user = await requireUser(asContext(fakeContext()));
    expect(user).toEqual(testAdmin);
    expect(mocks.getSessionUser).toHaveBeenCalledTimes(1);
  });

  it("載せていなくてセッションも無ければ null", async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    expect(await requireUser(asContext(fakeContext()))).toBeNull();
  });
});
