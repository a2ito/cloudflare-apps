import { and, desc, eq, inArray, like } from "drizzle-orm";
import { defineHandler } from "void";
import { categories, expenses, expenseTags } from "@/db/schema";
import {
  findTagsByExpenseIds,
  normalizeTagIds,
  replaceExpenseTags,
} from "@/lib/expenseTags";
import { authorize } from "@/server/api";

type ExpenseSchema = {
  amount: number;
  categoryId: string;
  date: string;
  memo: string;
  tagIds?: unknown;
};

export const GET = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;
  const { db, groupId } = auth;

  try {
    const searchParams = new URL(c.req.url).searchParams;
    const month = searchParams.get("month");

    if (!month) {
      return Response.json([], { status: 200 });
    }

    const conditions = [
      like(expenses.date, `${month}%`),
      eq(expenses.groupId, groupId),
    ];

    // tagId が指定されていればそのタグが付いた明細だけに絞り込む
    const tagId = Number(searchParams.get("tagId"));
    if (Number.isInteger(tagId) && tagId > 0) {
      conditions.push(
        inArray(
          expenses.id,
          db
            .select({ id: expenseTags.expenseId })
            .from(expenseTags)
            .where(eq(expenseTags.tagId, tagId)),
        ),
      );
    }

    const result = await db
      .select({
        id: expenses.id,
        amount: expenses.amount,
        date: expenses.date,
        memo: expenses.memo,
        categoryName: categories.name,
        categoryId: expenses.categoryId,
        receiptKey: expenses.receiptKey,
      })
      .from(expenses)
      .innerJoin(categories, eq(expenses.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(desc(expenses.date));

    const tagsByExpenseId = await findTagsByExpenseIds(
      db,
      result.map((row) => row.id),
    );

    // R2 のキーは画面に要らないので、付いているかどうかだけ返す
    const withTags = result.map(({ receiptKey, ...row }) => ({
      ...row,
      hasReceipt: receiptKey !== null,
      tags: tagsByExpenseId.get(row.id) ?? [],
    }));

    // 空でも必ず JSON を返す
    return Response.json(withTags);
  } catch (err) {
    console.error("GET /api/expenses error:", err);
    return Response.json([], { status: 500 });
  }
});

export const POST = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;
  const { db, groupId } = auth;

  const { amount, categoryId, date, memo, tagIds } =
    (await c.req.raw.json()) as ExpenseSchema;

  const created = await db
    .insert(expenses)
    .values({
      groupId,
      amount,
      categoryId,
      date,
      memo,
    })
    .returning({ id: expenses.id });

  const expenseId = created[0]?.id;
  if (expenseId) {
    await replaceExpenseTags(db, groupId, expenseId, normalizeTagIds(tagIds));
  }

  // レシートは作成後に /api/expenses/[id]/receipt へ送るので ID を返す
  return Response.json({ ok: true, id: expenseId });
});
