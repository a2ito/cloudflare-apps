import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { categories, expenses, groups, userGroups, users } from "@/db/schema";
import { fakeContext } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

const mocks = vi.hoisted(() => ({ env: undefined as unknown }));
vi.mock("@/lib/cloudflare", () => ({ getEnv: async () => mocks.env }));
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const { authorize } = await import("@/server/api");
const { GET: listExpenses } = await import("@/routes/api/expenses/index");
const { GET: listCategories } = await import("@/routes/api/categories/index");
const { GET: getReceipt } = await import("@/routes/api/expenses/[id]/receipt");

type Route = (c: never) => Promise<Response> | Response;
const call = (route: unknown, c: ReturnType<typeof fakeContext>) =>
  (route as Route)(c as never);

let t: TestEnv;
beforeAll(async () => {
  t = await createTestEnv();
  mocks.env = t.env;
});
afterAll(async () => {
  await t.dispose();
});

beforeEach(async () => {
  await t.truncate();
  await t.db.insert(users).values([
    { id: "u1", email: "a@example.com" },
    { id: "u2", email: "b@example.com" },
    { id: "u3", email: "nogroup@example.com" },
  ]);
  await t.db.insert(groups).values([
    { id: "g1", name: "g1" },
    { id: "g2", name: "g2" },
  ]);
  await t.db.insert(userGroups).values([
    { userId: "u1", groupId: "g1" },
    { userId: "u2", groupId: "g2" },
  ]);
  await t.db.insert(categories).values({ name: "食費" });
  await t.db.insert(expenses).values([
    {
      groupId: "g1",
      amount: 100,
      categoryId: "1",
      date: "2026-10-01",
      receiptKey: "g1/1.jpg",
    },
    { groupId: "g2", amount: 900, categoryId: "1", date: "2026-10-02" },
  ]);
});

describe("authorize", () => {
  it("未ログインは 401", async () => {
    const result = await authorize(fakeContext({ userId: null }) as never);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.response.status).toBe(401);
    expect(await result.response.json()).toEqual({ error: "unauthorized" });
  });

  it("グループ未所属は 403 no-group", async () => {
    const result = await authorize(fakeContext({ userId: "u3" }) as never);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.response.status).toBe(403);
    expect(await result.response.json()).toEqual({ error: "no-group" });
  });

  it("所属グループを解決する", async () => {
    const result = await authorize(fakeContext({ userId: "u1" }) as never);
    expect(result).toMatchObject({ ok: true, userId: "u1", groupId: "g1" });
  });
});

describe("API", () => {
  it("明細は自分のグループのものだけ返し、R2 のキーとグループ id は返さない", async () => {
    const response = await call(
      listExpenses,
      fakeContext({ userId: "u1", path: "/api/expenses?month=2026-10" }),
    );
    const rows = (await response.json()) as Record<string, unknown>[];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ amount: 100, hasReceipt: true });
    expect(JSON.stringify(rows)).not.toMatch(/receiptKey|groupId|g1\/1\.jpg/);
  });

  it("明細は未ログインなら 401", async () => {
    const response = await call(
      listExpenses,
      fakeContext({ userId: null, path: "/api/expenses?month=2026-10" }),
    );
    expect(response.status).toBe(401);
  });

  it("カテゴリは未ログインなら 401、ログイン済みなら返す", async () => {
    expect(
      (await call(listCategories, fakeContext({ userId: null }))).status,
    ).toBe(401);
    const ok = await call(listCategories, fakeContext({ userId: "u1" }));
    expect(await ok.json()).toEqual([{ id: 1, name: "食費" }]);
  });

  it("他グループのレシートは存在しないものとして 404", async () => {
    const response = await call(
      getReceipt,
      fakeContext({ userId: "u2", params: { id: "1" } }),
    );
    expect(response.status).toBe(404);
  });
});
