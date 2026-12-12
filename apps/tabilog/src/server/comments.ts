import { z } from "zod";
import type { Db } from "@/db";
import {
  createComment,
  deleteComment,
  getComment,
  getEntry,
} from "@/db/queries";
import { optionalIdFromForm, parseInput } from "@/lib/form";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/** 画面のフォームが送る形。返信先（parentId）はトップレベルの投稿なら null */
export const commentFormShape = z.object({
  body: z.string(),
  parentId: z.number().int().positive().nullable(),
});

const commentSchema = z.object({
  parentId: optionalIdFromForm,
  body: z
    .string()
    .trim()
    .min(1, "コメントを入力してください")
    .max(2000, "コメントが長すぎます"),
});

/** コメントを投稿する。記録が無ければ断る */
export async function postComment(
  db: Db,
  userId: number,
  tripId: number,
  entryId: number,
  raw: unknown,
): Promise<Result<{ id: number }>> {
  const parsed = parseInput(commentSchema, raw);
  if (!parsed.ok) return parsed;
  const { parentId, body } = parsed.data;

  const entry = await getEntry(db, entryId);
  if (!entry || entry.tripId !== tripId)
    return { ok: false, error: "記録が見つかりません" };

  // 返信先が別の記録のコメントなら、ただのトップレベル投稿として扱う
  let validParentId: number | undefined;
  if (parentId) {
    const parent = await getComment(db, parentId);
    if (parent && parent.entryId === entryId) validParentId = parent.id;
  }

  const created = await createComment(
    db,
    { entryId, parentId: validParentId, body },
    userId,
  );
  return { ok: true, data: { id: created.id } };
}

/**
 * 自分のコメントを返信ごと消す。コメントが無い（別の記録のものを含む）ときは何もしない。
 * 他の人のコメントは消せない。
 */
export async function removeComment(
  db: Db,
  userId: number,
  entryId: number,
  commentId: number,
): Promise<Result<null>> {
  const comment = await getComment(db, commentId);
  if (!comment || comment.entryId !== entryId) return { ok: true, data: null };
  if (comment.authorId !== userId)
    return { ok: false, error: "他の人のコメントは削除できません" };
  await deleteComment(db, comment.id);
  return { ok: true, data: null };
}
