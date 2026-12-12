import { eq } from "drizzle-orm";
import { defineHandler } from "void";
import { getDb } from "@/db";
import { groups } from "@/db/schema";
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

  const examId = queryNumber(c.req.query("examId"));
  if (examId === undefined) return c.json({ items: [] });

  const items = await (
    await getDb()
  )
    .select()
    .from(groups)
    .where(eq(groups.examId, examId));
  return c.json({ items });
});

export const POST = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  const body = await readJsonObject(c);
  const examId = asId(body?.examId);
  const name = asName(body?.name);
  if (!examId || !name) return errorJson(c, "invalid", 400);

  const [row] = await (
    await getDb()
  )
    .insert(groups)
    .values({ examId, name })
    .returning();
  return c.json(row, 201);
});
