import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { sql } from "drizzle-orm";
import {
  categories,
  expenses,
  groups,
  subscriptions,
  userGroups,
  users,
} from "@/db/schema";
import { fakeContext } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

const mocks = vi.hoisted(() => ({ env: undefined as unknown }));
vi.mock("@/lib/cloudflare", () => ({ getEnv: async () => mocks.env }));
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const { GET, POST } = await import("@/routes/api/categories/index");
const { DELETE } = await import("@/routes/api/categories/[id]");

const call = (route: unknown, options: Parameters<typeof fakeContext>[0]) =>
  (route as (c: never) => Promise<Response>)(fakeContext(options) as never);
const remove = (id: string, userId: string | null = "u1") =>
  call(DELETE, { userId, method: "DELETE", params: { id } });

let t: TestEnv;
beforeAll(async () => {
  t = await createTestEnv();
  mocks.env = t.env;
});
afterAll(async () => {
  await t.dispose();
});

const names = async () =>
  (await t.db.select().from(categories)).map((c) => c.name);

beforeEach(async () => {
  await t.truncate();
  await t.db.insert(users).values([
    { id: "u1", email: "a@example.com" },
    { id: "u3", email: "nogroup@example.com" },
  ]);
  await t.db.insert(groups).values([
    { id: "g1", name: "g1" },
    { id: "g2", name: "g2" },
  ]);
  await t.db.insert(userGroups).values({ userId: "u1", groupId: "g1" });
  await t.db.insert(categories).values([
    { id: 1, name: "他グループの明細が使う" },
    { id: 2, name: "他グループのサブスクが使う" },
    { id: 3, name: "1.0 の形で入った明細が使う" },
    { id: 4, name: "未使用" },
  ]);
  await t.db
    .insert(expenses)
    .values({ groupId: "g2", amount: 1, categoryId: "1", date: "2026-10-01" });
  await t.db.run(
    sql`insert into expenses (group_id, amount, category_id, date) values ('g2', 1, '3.0', '2026-10-01')`,
  );
  await t.db.insert(subscriptions).values({
    groupId: "g2",
    name: "動画",
    amount: 1,
    categoryId: "2",
    cycle: "monthly",
    billingDay: 1,
    startDate: "2026-10-01",
  });
});

describe("カテゴリの削除", () => {
  it.each(["1", "01", "1.0", "0x1", " 1", "2", "02", "3", "03"])(
    "どのグループかが使っているカテゴリは、id の書き方を変えても消せない: %s",
    async (id) => {
      const response = await remove(id);
      expect(response.status).toBe(400);
      expect(await names()).toHaveLength(4);
    },
  );

  it("使われていないカテゴリは消せる", async () => {
    expect((await remove("4")).status).toBe(200);
    expect(await names()).not.toContain("未使用");
    // もう無いものを消しても成功として扱う（前からの挙動）
    expect((await remove("4")).status).toBe(200);
  });

  it.each(["0", "-1", "1.5", "abc", ""])(
    "id が不正なら 400: %j",
    async (id) => {
      const response = await remove(id);
      expect(await response.json()).toEqual({ error: "invalid-id" });
    },
  );
});

describe("グループに所属していない人", () => {
  it("未ログインは 401、未所属は 403 で、読むことも書くこともできない", async () => {
    for (const [userId, status] of [
      [null, 401],
      ["u3", 403],
    ] as const) {
      const results = await Promise.all([
        call(GET, { userId }),
        call(POST, { userId, body: { name: "x" } }),
        remove("4", userId),
      ]);
      expect(results.map((r) => r.status)).toEqual([status, status, status]);
    }
    expect(await names()).toHaveLength(4);
  });
});

describe("カテゴリの追加", () => {
  it("前後の空白を取って足す", async () => {
    const response = await call(POST, { userId: "u1", body: { name: " 本 " } });
    expect(response.status).toBe(200);
    expect(await names()).toContain("本");
  });

  it.each([{ name: " " }, { name: 1 }, {}, null, { name: "a".repeat(51) }])(
    "空・文字列でない・長すぎる名前は 400: %j",
    async (body) => {
      const response = await call(POST, { userId: "u1", body });
      expect(response.status).toBe(400);
      expect(await names()).toHaveLength(4);
    },
  );
});
