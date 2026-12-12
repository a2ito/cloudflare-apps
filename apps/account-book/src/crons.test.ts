import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { categories, expenses, groups, subscriptions } from "@/db/schema";
import { createTestEnv, type TestEnv } from "@/test/d1";
import cron, { cron as schedule } from "@/crons/subscriptions";

type Scheduled = (
  controller: { scheduledTime: number },
  env: Env,
  ctx: { waitUntil: (promise: Promise<unknown>) => void },
) => unknown;

let t: TestEnv;
beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(async () => {
  await t.dispose();
});

beforeEach(async () => {
  await t.truncate();
  await t.db.insert(groups).values({ id: "g1", name: "g1" });
  await t.db.insert(categories).values({ name: "娯楽" });
});

describe("サブスクを計上する Cron", () => {
  it("毎日 0:05（JST）に動く（UTC では 15:05）", () => {
    expect(schedule).toBe("5 15 * * *");
  });

  it("請求日を迎えたサブスクを支出に計上し、同じ日に 2 回動いても二重に計上しない", async () => {
    await t.db.insert(subscriptions).values({
      groupId: "g1",
      name: "動画配信",
      amount: 1500,
      categoryId: "1",
      cycle: "monthly",
      billingDay: 1,
      startDate: "2026-12-01",
    });
    // 2026-12-12 0:05 JST
    const scheduledTime = Date.parse("2026-12-11T15:05:00Z");

    for (let i = 0; i < 2; i++) {
      const pending: Promise<unknown>[] = [];
      await (cron as unknown as Scheduled)({ scheduledTime }, t.env, {
        waitUntil: (promise) => pending.push(promise),
      });
      await Promise.all(pending);
    }

    const rows = await t.db.select().from(expenses);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      groupId: "g1",
      amount: 1500,
      date: "2026-12-01",
      subscriptionId: 1,
    });
  });
});
