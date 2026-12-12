import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getTrip } from "@/db/queries";
import { nowWallClock } from "@/lib/datetime";
import { entryFormShape, readPhotoFiles } from "@/lib/entry-input";
import { parseId } from "@/lib/form";
import { saveEntry } from "@/server/entries";
import { requireUser } from "@/server/session";
import { toTripView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");

  const tripId = parseId(c.req.param("id"));
  if (tripId === null) return c.notFound();
  const trip = await getTrip(await getDb(), tripId);
  if (!trip) return c.notFound();

  return {
    trip: toTripView(trip),
    // 「いま」は loader で決めて props で渡す（SSR とハイドレーションでずれないように）
    nowStr: nowWallClock(),
  };
});

/**
 * 記録の作成。本文は JSON（写真があるときは multipart）。保存したら記録の画面へ進む。
 * ログインはミドルウェアも見ているが、記録を書き換える操作なので、ここでももう一度確かめる。
 * 入力の誤りは 422 で返す。画面（form.error）はこのメッセージをそのまま出す。
 */
export const action = defineHandler.withValidator({ body: entryFormShape })(
  async (c, { body }) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);

    const tripId = parseId(c.req.param("id"));
    if (tripId === null) return c.text("ID が不正です", 400);

    const saved = await saveEntry(
      await getDb(),
      user.id,
      tripId,
      null,
      body,
      readPhotoFiles(body.photos),
    );
    if (!saved.ok) return c.text(saved.error, 422);
    return c.redirect(`/trips/${tripId}/entries/${saved.data.id}`);
  },
);
