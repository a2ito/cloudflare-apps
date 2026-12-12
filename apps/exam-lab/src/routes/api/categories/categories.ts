import { eq } from "drizzle-orm";
import { defineHandler } from "void";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import {
  asId,
  asName,
  errorJson,
  queryNumber,
  readJsonObject,
  requireApiUser,
} from "@/server/api";

export const GET = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  const groupId = queryNumber(c.req.query("groupId"));
  if (groupId === undefined) return c.json({ items: [] });

  const items = await (
    await getDb()
  )
    .select()
    .from(categories)
    .where(eq(categories.groupId, groupId));
  return c.json({ items });
});

export const POST = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  const body = await readJsonObject(c);
  const groupId = asId(body?.groupId);
  const name = asName(body?.name);
  if (!groupId || !name) return errorJson(c, "invalid", 400);

  const [row] = await (
    await getDb()
  )
    .insert(categories)
    .values({ groupId, name })
    .returning();
  return c.json(row, 201);
});
