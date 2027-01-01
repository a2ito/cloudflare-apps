import { defineHandler } from "void";
import { asc, eq } from "drizzle-orm";
import { categories, subscriptions } from "@/db/schema";
import { authorize } from "@/server/api";
import { parseSubscriptionInput } from "@/lib/subscriptionInput";
import { postGroupExpensesAfterSave } from "@/lib/subscriptions";

/** 普通の使い方では届かない。毎日の計上が 1 回の実行で終わる数に抑える */
const MAX_SUBSCRIPTIONS_PER_GROUP = 100;

/** 自グループのサブスク一覧をカテゴリ名つきで返す */
export const GET = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;

  const { db, groupId } = auth;

  try {
    const result = await db
      .select({
        id: subscriptions.id,
        name: subscriptions.name,
        amount: subscriptions.amount,
        categoryId: subscriptions.categoryId,
        categoryName: categories.name,
        cycle: subscriptions.cycle,
        billingDay: subscriptions.billingDay,
        billingMonth: subscriptions.billingMonth,
        startDate: subscriptions.startDate,
        active: subscriptions.active,
      })
      .from(subscriptions)
      .leftJoin(categories, eq(subscriptions.categoryId, categories.id))
      .where(eq(subscriptions.groupId, groupId))
      .orderBy(asc(subscriptions.id));

    return Response.json(result);
  } catch (err) {
    console.error("GET /api/subscriptions error:", err);
    return Response.json({ error: "server-error" }, { status: 500 });
  }
});

/** サブスクを登録し、すでに請求日を過ぎている分はその場で計上する */
export const POST = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;

  const { db, groupId } = auth;

  const input = parseSubscriptionInput(await c.req.raw.json());
  if (!input.ok) {
    return Response.json({ error: input.error }, { status: 400 });
  }

  try {
    const count = await db.$count(
      subscriptions,
      eq(subscriptions.groupId, groupId),
    );
    if (count >= MAX_SUBSCRIPTIONS_PER_GROUP) {
      return Response.json(
        { error: "too-many-subscriptions" },
        { status: 400 },
      );
    }

    const created = await db
      .insert(subscriptions)
      .values({ ...input.value, groupId })
      .returning({ id: subscriptions.id });

    await postGroupExpensesAfterSave(db, groupId);

    return Response.json(created[0], { status: 201 });
  } catch (err) {
    console.error("POST /api/subscriptions error:", err);
    return Response.json({ error: "server-error" }, { status: 500 });
  }
});
