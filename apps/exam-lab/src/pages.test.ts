import { describe, expect, it, vi } from "vitest";
import { fakeContext, testUser } from "@/test/context";

const mocks = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("@/server/auth", () => ({ getSessionUser: async () => mocks.user }));

const { loader } = await import("@/pages/index.server");

type Handler = (c: never) => unknown;
const run = (query: Record<string, string> = {}) =>
  (loader as unknown as Handler)(
    fakeContext({ user: mocks.user as typeof testUser | null, query }) as never,
  );

/** 入れ子を含め、持ち主の id を表すキーが 1 つでもあれば集める */
const ownerKeys = (value: unknown, path = ""): string[] =>
  typeof value !== "object" || value === null
    ? []
    : Object.entries(value).flatMap(([key, child]) => [
        ...(/^(userId|user_id|createdBy|uid)$/.test(key) ? [path + key] : []),
        ...ownerKeys(child, `${path}${key}.`),
      ]);

describe("ログイン画面の loader", () => {
  it("未ログインなら文言だけを返す。持ち主の id は含めない", async () => {
    mocks.user = null;
    const data = await run({ error: "unable_to_create_user" });
    expect(data).toEqual({
      message: "このアカウントにはアクセス権がありません",
    });
    expect(ownerKeys(data)).toEqual([]);
  });

  it("エラーが無ければ message は null、未知のコードは既定の文言", async () => {
    mocks.user = null;
    expect(await run()).toEqual({ message: null });
    expect(await run({ error: "whatever" })).toEqual({
      message: "ログインに失敗しました。もう一度お試しください",
    });
  });

  it("ログイン済みならダッシュボードへ", async () => {
    mocks.user = testUser;
    const response = (await run()) as Response;
    expect(response.headers.get("location")).toBe("/dashboard");
  });
});
