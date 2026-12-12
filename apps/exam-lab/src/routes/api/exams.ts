import { defineHandler } from "void";
import { getDb } from "@/db";
import { exams } from "@/db/schema";
import {
  asName,
  errorJson,
  readJsonObject,
  requireApiUser,
} from "@/server/api";

/** 一覧取得 */
export const GET = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  const items = await (await getDb()).select().from(exams);
  return c.json({ items });
});

/** 登録 */
export const POST = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  const name = asName((await readJsonObject(c))?.name);
  if (!name) return errorJson(c, "invalid", 400);

  const [row] = await (
    await getDb()
  )
    .insert(exams)
    .values({ name })
    .returning();
  return c.json(row, 201);
});
