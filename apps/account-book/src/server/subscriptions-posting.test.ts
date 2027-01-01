import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import {
  categories,
  expenses,
  groups,
  subscriptions,
  userGroups,
  users,
} from "@/db/schema";
import { parseSubscriptionInput } from "@/lib/subscriptionInput";
import { postDueSubscriptionExpenses } from "@/lib/subscriptions";
import { isRegisteredUser } from "@/server/registration";
import { fakeContext } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

const mocks = vi.hoisted(() => ({ env: undefined as unknown }));
vi.mock("@/lib/cloudflare", () => ({ getEnv: async () => mocks.env }));
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));
const { POST } = await import("@/routes/api/subscriptions/index");

let t: TestEnv;
beforeAll(async () => {
  t = await createTestEnv();
  mocks.env = t.env;
});
afterAll(async () => {
  await t.dispose();
});

const subscription = (groupId: string, amount = 100) => ({
  groupId,
  name: "動画",
  amount,
  categoryId: "1",
  cycle: "monthly" as const,
  billingDay: 1,
  startDate: "2020-01-01",
});

beforeEach(async () => {
  await t.truncate();
  await t.db.insert(users).values({ id: "u1", email: "A@example.com" });
  await t.db.insert(groups).values([
    { id: "g1", name: "g1" },
    { id: "g2", name: "g2" },
  ]);
  await t.db.insert(userGroups).values({ userId: "u1", groupId: "g1" });
  await t.db.insert(categories).values({ id: 1, name: "娯楽" });
});

describe("サブスクの計上", () => {
  it("請求日が多くても全グループぶんを計上し、2 回目は増えない", async () => {
    for (let i = 0; i < 40; i++)
      await t.db.insert(subscriptions).values(subscription("g1"));
    await t.db.insert(subscriptions).values(subscription("g2"));

    expect(await postDueSubscriptionExpenses(drizzle(t.d1), "2026-10-25")).toBe(
      82,
    );
    expect(await postDueSubscriptionExpenses(drizzle(t.d1), "2026-10-25")).toBe(
      0,
    );
  });

  it("一部が失敗しても残りは計上し、失敗は投げて知らせる", async () => {
    for (let i = 0; i < 10; i++)
      await t.db.insert(subscriptions).values(subscription("g1", 666));
    for (let i = 0; i < 10; i++)
      await t.db.insert(subscriptions).values(subscription("g2"));
    await t.d1
      .prepare(
        "CREATE TRIGGER fail_g1 BEFORE INSERT ON expenses WHEN NEW.amount = 666 BEGIN SELECT RAISE(ABORT, 'boom'); END",
      )
      .run();
    try {
      await expect(
        postDueSubscriptionExpenses(drizzle(t.d1), "2026-10-25"),
      ).rejects.toBeInstanceOf(AggregateError);
      const posted = await t.db.$count(expenses, eq(expenses.groupId, "g2"));
      expect(posted).toBe(20);

      // 計上できない行がほかにあっても、登録は成功として返す（やり直すと二重に登録されるため）
      const { groupId: _groupId, ...body } = subscription("g1");
      const response = await (
        POST as unknown as (c: never) => Promise<Response>
      )(fakeContext({ userId: "u1", body }) as never);
      expect(response.status).toBe(201);
    } finally {
      await t.d1.prepare("DROP TRIGGER fail_g1").run();
    }
  });

  it("1 グループのサブスクは 100 件まで、名前は 100 文字まで", async () => {
    const { groupId: _groupId, ...body } = subscription("g1");
    const post = () =>
      (POST as unknown as (c: never) => Promise<Response>)(
        fakeContext({ userId: "u1", body }) as never,
      );
    for (let i = 0; i < 99; i++)
      await t.db.insert(subscriptions).values(subscription("g1"));
    expect((await post()).status).toBe(201);
    expect((await post()).status).toBe(400);
    expect(parseSubscriptionInput({ ...body, name: "a".repeat(101) })).toEqual({
      ok: false,
      error: "name-too-long",
    });
  });
});

describe("isRegisteredUser", () => {
  it("登録が残っていて、メールも同じときだけ true（大文字小文字は問わない）", async () => {
    expect(await isRegisteredUser(drizzle(t.d1), "u1", "a@example.com")).toBe(
      true,
    );
    expect(await isRegisteredUser(drizzle(t.d1), "u1", "old@example.com")).toBe(
      false,
    );
    expect(await isRegisteredUser(drizzle(t.d1), "u2", "a@example.com")).toBe(
      false,
    );
  });
});
