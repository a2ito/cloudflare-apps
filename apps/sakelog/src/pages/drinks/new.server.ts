import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { drinkFormShape, readPhotoFiles } from "@/lib/drink-input";
import { today } from "@/lib/datetime";
import { saveDrink } from "@/server/drinks";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");
  // 「今日」は loader で決めて props で渡す（SSR とハイドレーションでずれないように）
  return { todayStr: today() };
});

/**
 * 記録の作成。本文は JSON（写真があるときは multipart）。保存したら詳細画面へ進む。
 * ログインはミドルウェアも見ているが、記録を書き換える操作なので、ここでももう一度確かめる。
 * 入力の誤りは 422 で返す。画面（form.error）はこのメッセージをそのまま出す。
 */
export const action = defineHandler.withValidator({ body: drinkFormShape })(
  async (c, { body }) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);

    const saved = await saveDrink(
      await getDb(),
      user.id,
      null,
      body,
      readPhotoFiles(body.photos),
    );
    if (!saved.ok) return c.text(saved.error, 422);
    return c.redirect(`/drinks/${saved.data.id}`);
  },
);

export const head = defineHead(() => ({ title: "お酒を記録する | さけログ" }));
