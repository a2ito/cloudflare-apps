import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getDrink } from "@/db/queries";
import { today } from "@/lib/datetime";
import { drinkFormShape, readPhotoFiles } from "@/lib/drink-input";
import { parseId } from "@/lib/form";
import { getPhotoBaseUrl } from "@/lib/photos";
import { saveDrink } from "@/server/drinks";
import { requireUser } from "@/server/session";
import { toDrinkView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");

  const id = parseId(c.req.param("id"));
  if (id === null) return c.notFound();
  const drink = await getDrink(await getDb(), id);
  if (!drink) return c.notFound();

  return {
    drink: toDrinkView(drink, await getPhotoBaseUrl()),
    // 「今日」は loader で決めて props で渡す（SSR とハイドレーションでずれないように）
    todayStr: today(),
  };
});

/** 記録を直す。本文は JSON（写真を足すときは multipart）。保存したら詳細画面へ進む */
export const action = defineHandler.withValidator({ body: drinkFormShape })(
  async (c, { body }) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);

    const id = parseId(c.req.param("id"));
    if (id === null) return c.text("ID が不正です", 400);

    const saved = await saveDrink(
      await getDb(),
      user.id,
      id,
      body,
      readPhotoFiles(body.photos),
    );
    if (!saved.ok) return c.text(saved.error, 422);
    return c.redirect(`/drinks/${saved.data.id}`);
  },
);
