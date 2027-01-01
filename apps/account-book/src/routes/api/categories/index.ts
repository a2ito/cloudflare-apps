import { defineHandler } from "void";
import { categories } from "@/db/schema";
import { normalizeCategoryName } from "@/lib/categoryName";
import { authorize } from "@/server/api";

/**
 * カテゴリは全グループ共通。ただし使えるのは、どこかのグループに所属している人だけにする
 * （グループから外した人のセッションが残っていても、他のグループのカテゴリに触れないように）。
 */
export const GET = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;
  return Response.json(await auth.db.select().from(categories));
});

export const POST = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;

  const body: unknown = await c.req.raw.json().catch(() => null);
  const name = normalizeCategoryName(
    typeof body === "object" && body !== null && "name" in body
      ? body.name
      : undefined,
  );
  if (!name.ok) {
    return Response.json({ error: name.error }, { status: 400 });
  }

  await auth.db.insert(categories).values({ name: name.value });

  return Response.json({ ok: true });
});
