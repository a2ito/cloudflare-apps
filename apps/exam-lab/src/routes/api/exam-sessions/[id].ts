import { eq } from "drizzle-orm";
import { defineHandler } from "void";
import { getDb } from "@/db";
import { examSessions } from "@/db/schema";
import {
  asId,
  asName,
  errorJson,
  readJsonObject,
  requireApiUser,
} from "@/server/api";

/**
 * 更新。名前・試験・メモだけを書き換える。
 * 旧版は本文をそのまま set に渡していたため、id など任意の列を書き換えられた。
 */
export const PUT = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  const body = await readJsonObject(c);
  const patch = {
    name: asName(body?.name),
    examId: asId(body?.examId),
    note: typeof body?.note === "string" ? body.note : undefined,
  };
  // 何も書き換えるものが無い（空の set は SQL にならない）
  if (Object.values(patch).every((value) => value === undefined))
    return errorJson(c, "invalid", 400);

  // 数でない ID は D1 への bind で落ちて 500 になるので、問題の API と同じく 400 で返す
  const sessionId = Number(c.req.param("id"));
  if (Number.isNaN(sessionId)) return errorJson(c, "invalid-id", 400);

  await (
    await getDb()
  )
    .update(examSessions)
    .set(patch)
    .where(eq(examSessions.id, sessionId));
  return c.json({ ok: true });
});

/** 削除 */
export const DELETE = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  const sessionId = Number(c.req.param("id"));
  if (Number.isNaN(sessionId)) return errorJson(c, "invalid-id", 400);

  await (
    await getDb()
  )
    .delete(examSessions)
    .where(eq(examSessions.id, sessionId));
  return c.json({ ok: true });
});
