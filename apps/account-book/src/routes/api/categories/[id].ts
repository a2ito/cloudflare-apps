import { and, eq, notExists, sql } from "drizzle-orm";
import { defineHandler } from "void";
import { categories, expenses, subscriptions } from "@/db/schema";
import { authorize, paramId } from "@/server/api";

/**
 * カテゴリは全グループ共通なので、どのグループの明細・サブスクからも使われていないときだけ消せる。
 * この確認が、他のグループの記録を守る唯一の仕組みになっている。
 */
export const DELETE = defineHandler(async (c) => {
  try {
    const auth = await authorize(c);
    if (!auth.ok) return auth.response;
    const { db } = auth;

    // 確認と削除で同じ値を使う。文字列のまま比べると、"01" が確認だけをすり抜ける
    const id = paramId(c);
    if (id === null) {
      return Response.json({ error: "invalid-id" }, { status: 400 });
    }

    // category_id は text の列で、"1" のほかに "1.0" で入った行もありうるので、数値にして比べる
    const uses = (
      column: typeof expenses.categoryId | typeof subscriptions.categoryId,
    ) => sql`cast(${column} as integer) = ${categories.id}`;

    // 確認と削除の間に明細が足されないよう、1 つの文で行う
    const deleted = await db
      .delete(categories)
      .where(
        and(
          eq(categories.id, id),
          notExists(
            db
              .select({ one: sql`1` })
              .from(expenses)
              .where(uses(expenses.categoryId)),
          ),
          notExists(
            db
              .select({ one: sql`1` })
              .from(subscriptions)
              .where(uses(subscriptions.categoryId)),
          ),
        ),
      )
      .returning({ id: categories.id });

    if (deleted.length === 0) {
      const remaining = await db.$count(categories, eq(categories.id, id));
      if (remaining > 0) {
        return Response.json({ error: "category-in-use" }, { status: 400 });
      }
    }

    return Response.json({ ok: true });
  } catch (err) {
    console.error("delete category error:", err);
    return Response.json({ error: "server-error" }, { status: 500 });
  }
});
