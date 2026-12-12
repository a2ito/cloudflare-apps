import { defineHandler } from "void";
import { categories } from "@/db/schema";
import { getDb } from "@/db";
import { requireUserId } from "@/server/api";

type CategorySchema = {
  name: string;
};

/** カテゴリは全グループ共通。未ログインは 401（ミドルウェアが先に返すが、ここでも確かめる） */
export const GET = defineHandler(async (c) => {
  if (!(await requireUserId(c))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = await getDb();
  return Response.json(await db.select().from(categories));
});

export const POST = defineHandler(async (c) => {
  if (!(await requireUserId(c))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = await getDb();

  const { name } = (await c.req.raw.json()) as CategorySchema;

  await db.insert(categories).values({
    name,
  });

  return Response.json({ ok: true });
});
