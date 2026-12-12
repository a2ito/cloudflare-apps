import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getEntry, getTrip } from "@/db/queries";
import { nowWallClock } from "@/lib/datetime";
import { entryFormShape, readPhotoFiles } from "@/lib/entry-input";
import { parseId } from "@/lib/form";
import { getPhotoBaseUrl } from "@/lib/photos";
import { removeEntry, saveEntry } from "@/server/entries";
import { requireUser } from "@/server/session";
import { toEntryView, toTripView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");

  const tripId = parseId(c.req.param("id"));
  const entryId = parseId(c.req.param("entryId"));
  if (tripId === null || entryId === null) return c.notFound();

  const db = await getDb();
  const [trip, entry] = await Promise.all([
    getTrip(db, tripId),
    getEntry(db, entryId),
  ]);
  if (!trip || !entry || entry.tripId !== trip.id) return c.notFound();

  return {
    // 行をそのまま返すと記録者の id もブラウザに渡る。画面に要る列だけを詰め替える
    trip: toTripView(trip),
    entry: toEntryView(entry, await getPhotoBaseUrl()),
    // 編集では使わないが、フォームの props を新規と揃えるために渡す
    nowStr: nowWallClock(),
  };
});

/**
 * 記録を直す・消す。保存したら記録の画面へ、削除したら旅行ページへ進む。
 * ログインはミドルウェアも見ているが、記録を書き換える操作なので、ここでももう一度確かめる。
 */
export const actions = {
  /** 本文は JSON（写真を足すときは multipart）。写真は追記される */
  save: defineHandler.withValidator({ body: entryFormShape })(
    async (c, { body }) => {
      const user = await requireUser(c);
      if (!user) return c.text("Unauthorized", 401);

      const tripId = parseId(c.req.param("id"));
      const entryId = parseId(c.req.param("entryId"));
      if (tripId === null || entryId === null)
        return c.text("ID が不正です", 400);

      const saved = await saveEntry(
        await getDb(),
        user.id,
        tripId,
        entryId,
        body,
        readPhotoFiles(body.photos),
      );
      if (!saved.ok) return c.text(saved.error, 422);
      return c.redirect(`/trips/${tripId}/entries/${saved.data.id}`);
    },
  ),

  /** 記録と写真とコメントを消す */
  delete: defineHandler(async (c) => {
    if (!(await requireUser(c))) return c.text("Unauthorized", 401);
    const tripId = parseId(c.req.param("id"));
    const entryId = parseId(c.req.param("entryId"));
    if (tripId === null || entryId === null)
      return c.text("ID が不正です", 400);

    if (!(await removeEntry(await getDb(), tripId, entryId)))
      return c.text("記録が見つかりません", 404);
    return c.redirect(`/trips/${tripId}`);
  }),
};
