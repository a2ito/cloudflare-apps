import { and, eq, like, sql } from "drizzle-orm";
import { defineHandler } from "void";
import { categories, expenses } from "@/db/schema";
import { authorize } from "@/server/api";

/** 自グループの、指定した月のカテゴリ別の合計 */
export const GET = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;

  const { db, groupId } = auth;

  try {
    const month = new URL(c.req.url).searchParams.get("month");

    if (!month) {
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
        and(like(expenses.date, `${month}%`), eq(expenses.groupId, groupId)),
      )
      .groupBy(categories.name);

    return Response.json(result);
  } catch (err) {
    console.error("summary error:", err);
    return Response.json([], { status: 500 });
  }
});
