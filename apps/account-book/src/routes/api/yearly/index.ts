import { defineHandler } from "void";
import { expenses, categories } from "@/db/schema";
import { sql, like, eq, and } from "drizzle-orm";
import { authorize } from "@/server/api";

/** 自グループの、指定した年の月別・カテゴリ別の合計 */
export const GET = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;

  const { db, groupId } = auth;

  try {
    const { searchParams } = new URL(c.req.url);
    const year = searchParams.get("year");

    if (!year) {
      return Response.json({ monthly: [] });
    }

    const result = await db
      .select({
        month: sql<string>`substr(${expenses.date},1,7)`,
        category: categories.name,
        total: sql<number>`sum(${expenses.amount})`,
      })
      .from(expenses)
      .innerJoin(categories, eq(expenses.categoryId, categories.id))
      .where(
        and(like(expenses.date, `${year}%`), eq(expenses.groupId, groupId)),
      )
      .groupBy(sql`substr(${expenses.date},1,7)`, categories.name)
      .orderBy(sql`substr(${expenses.date},1,7)`);

    return Response.json({ monthly: result ?? [] });
  } catch (err) {
    console.error("yearly error:", err);
    return Response.json({ monthly: [] }, { status: 500 });
  }
});
