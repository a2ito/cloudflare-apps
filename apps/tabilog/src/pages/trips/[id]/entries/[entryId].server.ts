import { defineHandler } from "void";
import type { InferProps } from "void";
import { z } from "zod";
import { getDb } from "@/db";
import { getEntry, getTrip, listComments } from "@/db/queries";
import { parseId } from "@/lib/form";
import { getPhotoBaseUrl } from "@/lib/photos";
import {
  commentFormShape,
  postComment,
  removeComment,
} from "@/server/comments";
import { makeCover, removePhoto } from "@/server/entries";
import { requireUser } from "@/server/session";
import { toCommentView, toEntryView, toTripView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも記録は渡さない
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const tripId = parseId(c.req.param("id"));
  const entryId = parseId(c.req.param("entryId"));
  if (tripId === null || entryId === null) return c.notFound();

  const db = await getDb();
  const [trip, entry] = await Promise.all([
    getTrip(db, tripId),
    getEntry(db, entryId),
  ]);
  if (!trip || !entry || entry.tripId !== trip.id) return c.notFound();
  const [comments, photoBase] = await Promise.all([
    listComments(db, entry.id),
    getPhotoBaseUrl(),
  ]);

  // 行をそのまま返すと記録者・コメントした人の id もブラウザに渡る。画面に要る列だけを詰め替える
  return {
    trip: toTripView(trip),
    entry: toEntryView(entry, photoBase),
    comments: comments.map((comment) => toCommentView(comment, user.id)),
  };
});

/** 写真の操作の本文。ID が不正なら Void が 400 で断る */
const photoBodyShape = z.object({ photoId: z.number().int().positive() });
/** コメントの削除の本文 */
const commentIdBodyShape = z.object({ commentId: z.number().int().positive() });

/**
 * コメントの投稿・削除と、写真の操作（サムネイルの差し替え・削除）。成功したら何も返さず、
 * Void が loader を読み直して画面を更新する。
 * ログインはミドルウェアも見ているが、記録を書き換える操作なので、ここでももう一度確かめる。
 */
export const actions = {
  comment: defineHandler.withValidator({ body: commentFormShape })(
    async (c, { body }) => {
      const user = await requireUser(c);
      if (!user) return c.text("Unauthorized", 401);
      const tripId = parseId(c.req.param("id"));
      const entryId = parseId(c.req.param("entryId"));
      if (tripId === null || entryId === null)
        return c.text("ID が不正です", 400);

      const posted = await postComment(
        await getDb(),
        user.id,
        tripId,
        entryId,
        body,
      );
      if (!posted.ok) return c.text(posted.error, 422);
    },
  ),

  /** 自分のコメントを返信ごと消す。他の人のコメントは 403 */
  deleteComment: defineHandler.withValidator({ body: commentIdBodyShape })(
    async (c, { body }) => {
      const user = await requireUser(c);
      if (!user) return c.text("Unauthorized", 401);
      const entryId = parseId(c.req.param("entryId"));
      if (entryId === null) return c.text("ID が不正です", 400);

      const removed = await removeComment(
        await getDb(),
        user.id,
        entryId,
        body.commentId,
      );
      if (!removed.ok) return c.text(removed.error, 403);
    },
  ),

  /** 一覧に出すサムネイルを、この写真に差し替える */
  cover: defineHandler.withValidator({ body: photoBodyShape })(
    async (c, { body }) => {
      if (!(await requireUser(c))) return c.text("Unauthorized", 401);
      const entryId = parseId(c.req.param("entryId"));
      if (entryId === null) return c.text("ID が不正です", 400);

      await makeCover(await getDb(), entryId, body.photoId);
    },
  ),

  removePhoto: defineHandler.withValidator({ body: photoBodyShape })(
    async (c, { body }) => {
      if (!(await requireUser(c))) return c.text("Unauthorized", 401);
      const entryId = parseId(c.req.param("entryId"));
      if (entryId === null) return c.text("ID が不正です", 400);

      await removePhoto(await getDb(), entryId, body.photoId);
    },
  ),
};
