import { and, eq } from "drizzle-orm";
import { defineHandler } from "void";
import { expenses, expenseTags } from "@/db/schema";
import { normalizeTagIds, replaceExpenseTags } from "@/lib/expenseTags";
import { getEnv } from "@/lib/cloudflare";
import { authorize } from "@/server/api";

type UpdateExpenseBody = {
  amount: number;
  categoryId: string | null;
  date: string;
  memo?: string | null;
  tagIds?: unknown;
};

export const PUT = defineHandler(async (c) => {
  const id = c.req.param("id");
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;
  const { db, groupId } = auth;
  const expenseId = Number(id);

  const body = (await c.req.raw.json()) as UpdateExpenseBody;
  const { amount, categoryId, date, memo, tagIds } = body;

  const updated = await db
    .update(expenses)
    .set({
      amount,
      categoryId: categoryId ? categoryId : null,
      date,
      memo: memo || null,
    })
    .where(and(eq(expenses.id, expenseId), eq(expenses.groupId, groupId)))
    .returning({ id: expenses.id });

  if (updated.length === 0) {
    return Response.json({ error: "expense-not-found" }, { status: 404 });
  }

  // tagIds が渡されたときだけタグを置き換える（未指定なら現状維持）
  if (tagIds !== undefined) {
    await replaceExpenseTags(db, groupId, expenseId, normalizeTagIds(tagIds));
  }

  return Response.json({ ok: true });
});

export const DELETE = defineHandler(async (c) => {
  const id = c.req.param("id");
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;
  const { db, groupId } = auth;
  const expenseId = Number(id);

  // 他グループの明細を削除できないよう所有を確認する
  const target = await db
    .select({ id: expenses.id, receiptKey: expenses.receiptKey })
    .from(expenses)
    .where(and(eq(expenses.id, expenseId), eq(expenses.groupId, groupId)))
    .get();

  if (!target) {
    return Response.json({ ok: true });
  }

  // expense_tags が expenses を参照しているため紐付けを先に外す
  await db.delete(expenseTags).where(eq(expenseTags.expenseId, expenseId));
  await db.delete(expenses).where(eq(expenses.id, expenseId));

  if (target.receiptKey) {
    const env = await getEnv();
    await env.RECEIPTS_BUCKET.delete(target.receiptKey);
  }

  return Response.json({ ok: true });
});
