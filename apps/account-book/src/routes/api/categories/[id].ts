import { eq, sql } from "drizzle-orm";
import { defineHandler } from "void";
import { getDb } from "@/db";
import { categories, expenses } from "@/db/schema";
import { requireUserId } from "@/server/api";

export const DELETE = defineHandler(async (c) => {
  try {
    if (!(await requireUserId(c))) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }

    const id = c.req.param("id");
    if (!id) {
      return Response.json({ error: "invalid-id" }, { status: 400 });
    }
    const db = await getDb();

    // 使用件数チェック
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(expenses)
      .where(eq(expenses.categoryId, id));

    if (count > 0) {
      return Response.json({ error: "category-in-use" }, { status: 400 });
    }

    await db.delete(categories).where(eq(categories.id, Number(id)));

    return Response.json({ ok: true });
  } catch (err) {
    console.error("delete category error:", err);
    return Response.json({ error: "server-error" }, { status: 500 });
  }
});
