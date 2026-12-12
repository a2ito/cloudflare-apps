import { defineHandler } from "void";
import { expenses, categories } from "@/db/schema";
import { and, eq, like, sql } from "drizzle-orm";
import { authorize } from "@/server/api";

/** 自グループの、指定した年のカテゴリ別の合計 */
export const GET = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;

  const { db, groupId } = auth;

  try {
    const { searchParams } = new URL(c.req.url);
    const year = searchParams.get("year");

    if (!year) {
      return Response.json([]);
    }

    const result = await db
      .select({
        category: categories.name,
        total: sql<number>`sum(${expenses.amount})`,
      })
      .from(expenses)
      .innerJoin(categories, eq(expenses.categoryId, categories.id))
      .where(
        and(like(expenses.date, `${year}%`), eq(expenses.groupId, groupId)),
      )
      .groupBy(categories.name);

    return Response.json(result ?? []);
  } catch (err) {
    console.error("yearly categories error:", err);
    return Response.json([], { status: 500 });
  }
});
