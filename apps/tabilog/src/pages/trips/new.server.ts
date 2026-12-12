import { defineHandler } from "void";
import { getDb } from "@/db";
import { tripFormShape } from "@/lib/trip-input";
import { requireUser } from "@/server/session";
import { saveTrip } from "@/server/trips";

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");
  return {};
});

/**
 * 旅行の作成。保存したら旅行ページへ進む。
 * ログインはミドルウェアも見ているが、記録を書き換える操作なので、ここでももう一度確かめる。
 * 入力の誤りは 422 で返す。画面（form.error）はこのメッセージをそのまま出す。
 */
export const action = defineHandler.withValidator({ body: tripFormShape })(
  async (c, { body }) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);

    const saved = await saveTrip(await getDb(), user.id, null, body);
    if (!saved.ok) return c.text(saved.error, 422);
    return c.redirect(`/trips/${saved.data.id}`);
  },
);
