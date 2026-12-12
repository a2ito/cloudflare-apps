import { defineHandler } from "void";
import { and, eq } from "drizzle-orm";
import { expenses, subscriptions } from "@/db/schema";
import { authorize, paramId } from "@/server/api";
import { parseSubscriptionInput } from "@/lib/subscriptionInput";
import { postDueSubscriptionExpenses, todayInJst } from "@/lib/subscriptions";

/** サブスクの内容を更新する。計上済みの支出は書き換えない */
export const PATCH = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;

  const { db, groupId } = auth;

  const id = paramId(c);
  if (id === null) {
    return Response.json({ error: "invalid-id" }, { status: 400 });
  }

  const input = parseSubscriptionInput(await c.req.raw.json());
  if (!input.ok) {
    return Response.json({ error: input.error }, { status: 400 });
  }

  try {
    const updated = await db
      .update(subscriptions)
      .set(input.value)
      .where(and(eq(subscriptions.id, id), eq(subscriptions.groupId, groupId)))
      .returning({ id: subscriptions.id });

    if (updated.length === 0) {
      return Response.json(
        { error: "subscription-not-found" },
        { status: 404 },
      );
    }

    // 再開したときや開始日を前にずらしたときの取りこぼしを埋める
    await postDueSubscriptionExpenses(db, todayInJst(new Date()), groupId);

    return Response.json(updated[0]);
  } catch (err) {
    console.error("PATCH /api/subscriptions/[id] error:", err);
    return Response.json({ error: "server-error" }, { status: 500 });
  }
});

/** サブスクを削除する。計上済みの支出は残し、紐付けだけ外す */
export const DELETE = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;

  const { db, groupId } = auth;

  const id = paramId(c);
  if (id === null) {
    return Response.json({ error: "invalid-id" }, { status: 400 });
  }

  try {
    // 他グループのサブスクを削除できないよう所有を確認する
    const target = await db
      .select({ id: subscriptions.id })
      .from(subscriptions)
      .where(and(eq(subscriptions.id, id), eq(subscriptions.groupId, groupId)))
      .get();

    if (!target) {
      return Response.json(
        { error: "subscription-not-found" },
        { status: 404 },
      );
    }

    await db
      .update(expenses)
      .set({ subscriptionId: null })
      .where(eq(expenses.subscriptionId, id));
    await db.delete(subscriptions).where(eq(subscriptions.id, id));

    return Response.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/subscriptions/[id] error:", err);
    return Response.json({ error: "server-error" }, { status: 500 });
  }
});
