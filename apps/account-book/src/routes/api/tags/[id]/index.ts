import { defineHandler } from "void";
import { and, eq } from "drizzle-orm";
import { tags, expenseTags } from "@/db/schema";
import { authorize } from "@/server/api";
import { normalizeTagName, isUniqueConstraintError } from "@/lib/tagName";

type UpdateTagBody = {
  name?: unknown;
};

/** タグ名を変更する */
export const PATCH = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;

  const { db, groupId } = auth;

  const tagId = Number(c.req.param("id"));
  if (!Number.isInteger(tagId)) {
    return Response.json({ error: "invalid-id" }, { status: 400 });
  }

  const body = (await c.req.raw.json()) as UpdateTagBody;
  const name = normalizeTagName(body.name);

  if (!name.ok) {
    return Response.json({ error: name.error }, { status: 400 });
  }

  try {
    const updated = await db
      .update(tags)
      .set({ name: name.value })
      .where(and(eq(tags.id, tagId), eq(tags.groupId, groupId)))
      .returning({ id: tags.id, name: tags.name });

    if (updated.length === 0) {
      return Response.json({ error: "tag-not-found" }, { status: 404 });
    }

    return Response.json(updated[0]);
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return Response.json({ error: "tag-name-taken" }, { status: 409 });
    }

    console.error("PATCH /api/tags/[id] error:", err);
    return Response.json({ error: "server-error" }, { status: 500 });
  }
});

/** タグを削除する。明細との紐付けも同時に解除する */
export const DELETE = defineHandler(async (c) => {
  const auth = await authorize(c);
  if (!auth.ok) return auth.response;

  const { db, groupId } = auth;

  const tagId = Number(c.req.param("id"));
  if (!Number.isInteger(tagId)) {
    return Response.json({ error: "invalid-id" }, { status: 400 });
  }

  try {
    // 他グループのタグを削除できないよう所有を確認する
    const target = await db
      .select({ id: tags.id })
      .from(tags)
      .where(and(eq(tags.id, tagId), eq(tags.groupId, groupId)))
      .get();

    if (!target) {
      return Response.json({ error: "tag-not-found" }, { status: 404 });
    }

    await db.delete(expenseTags).where(eq(expenseTags.tagId, tagId));
    await db.delete(tags).where(eq(tags.id, tagId));

    return Response.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/tags/[id] error:", err);
    return Response.json({ error: "server-error" }, { status: 500 });
  }
});
