import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getTrip } from "@/db/queries";
import { parseId } from "@/lib/form";
import { tripFormShape } from "@/lib/trip-input";
import { requireUser } from "@/server/session";
import { removeTrip, saveTrip } from "@/server/trips";
import { toTripView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");

  const id = parseId(c.req.param("id"));
  if (id === null) return c.notFound();
  const trip = await getTrip(await getDb(), id);
  if (!trip) return c.notFound();

  return { trip: toTripView(trip) };
});

/**
 * 旅行を直す。保存したら旅行ページへ進む。
 * ログインはミドルウェアも見ているが、記録を書き換える操作なので、ここでももう一度確かめる。
 */
export const actions = {
  save: defineHandler.withValidator({ body: tripFormShape })(
    async (c, { body }) => {
      const user = await requireUser(c);
      if (!user) return c.text("Unauthorized", 401);

      const id = parseId(c.req.param("id"));
      if (id === null) return c.text("ID が不正です", 400);

      const saved = await saveTrip(await getDb(), user.id, id, body);
      if (!saved.ok) return c.text(saved.error, 422);
      return c.redirect(`/trips/${saved.data.id}`);
    },
  ),

  /** 旅行と、記録・写真・コメントをまとめて消す。一覧へ戻す */
  delete: defineHandler(async (c) => {
    if (!(await requireUser(c))) return c.text("Unauthorized", 401);
    const id = parseId(c.req.param("id"));
    if (id === null) return c.text("ID が不正です", 400);

    if (!(await removeTrip(await getDb(), id)))
      return c.text("旅行が見つかりません", 404);
    return c.redirect("/");
  }),
};
