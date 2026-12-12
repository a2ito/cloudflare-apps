import { eq } from "drizzle-orm";
import { defineHandler } from "void";
import { getDb } from "@/db";
import { examSessions } from "@/db/schema";
import {
  asId,
  asName,
  errorJson,
  queryNumber,
  readJsonObject,
  requireApiUser,
} from "@/server/api";

/** 一覧取得 */
export const GET = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  const examId = queryNumber(c.req.query("examId"));
  if (!examId) return errorJson(c, "examId-required", 400);

  const items = await (
    await getDb()
  )
    .select()
    .from(examSessions)
    .where(eq(examSessions.examId, examId));
  return c.json({ items });
});

/** 登録 */
export const POST = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  const body = await readJsonObject(c);
  const examId = asId(body?.examId);
  const name = asName(body?.name);
  const note = typeof body?.note === "string" ? body.note : undefined;
  if (!examId || !name) return errorJson(c, "invalid", 400);

  const [row] = await (
    await getDb()
  )
    .insert(examSessions)
    .values({ examId, name, note })
    .returning();
  return c.json(row, 201);
});
