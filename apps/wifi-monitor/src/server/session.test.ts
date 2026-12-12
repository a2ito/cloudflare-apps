import { beforeEach, describe, expect, it, vi } from "vitest";
import { type AppUser, getSessionUser } from "@/server/auth";
import { type HandlerContext, requireUser } from "@/server/session";

vi.mock("@/server/auth", () => ({ getSessionUser: vi.fn() }));

const user: AppUser = {
  id: 1,
  email: "tester@example.com",
  name: "Tester",
  image: null,
};

/** ミドルウェアが sessionUser に載せた値（undefined は載せていない）だけを持つ context */
const contextWith = (sessionUser: AppUser | null | undefined) =>
  ({
    get: (key: string) => (key === "sessionUser" ? sessionUser : undefined),
    req: { raw: new Request("http://localhost/") },
  }) as unknown as HandlerContext;

describe("requireUser", () => {
  beforeEach(() => {
    vi.mocked(getSessionUser).mockReset();
    vi.mocked(getSessionUser).mockResolvedValue(user);
  });

  it("ミドルウェアが載せたユーザをそのまま使う", async () => {
    expect(await requireUser(contextWith(user))).toBe(user);
    expect(getSessionUser).not.toHaveBeenCalled();
  });

  it("ミドルウェアが未ログイン（null）を載せたら、確かめ直さずに null を返す", async () => {
    expect(await requireUser(contextWith(null))).toBeNull();
    expect(getSessionUser).not.toHaveBeenCalled();
  });

  it("ミドルウェアが載せていない（undefined）ときは、セッションから確かめ直す", async () => {
    expect(await requireUser(contextWith(undefined))).toBe(user);
    expect(getSessionUser).toHaveBeenCalledOnce();
  });
});
