import { defineHandler } from "void";
import type { InferProps } from "void";
import { z } from "zod";
import { getDb } from "@/db";
import { getDrink } from "@/db/queries";
import { parseId } from "@/lib/form";
import { getPhotoBaseUrl } from "@/lib/photos";
import { makeCover, removeDrink, removePhoto } from "@/server/drinks";
import { requireUser } from "@/server/session";
import { toDrinkView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");

  const id = parseId(c.req.param("id"));
  if (id === null) return c.notFound();
  const drink = await getDrink(await getDb(), id);
  if (!drink) return c.notFound();

  // 行をそのまま返すと記録者の id もブラウザに渡る。画面に要る列だけを詰め替える
  return { drink: toDrinkView(drink, await getPhotoBaseUrl()) };
});

/** 写真の操作の本文。ID が不正なら Void が 400 で断る */
const photoBodyShape = z.object({ photoId: z.number().int().positive() });

/**
 * 記録の削除と、写真の操作（サムネイルの差し替え・削除）。成功したら何も返さず、
 * Void が loader を読み直して画面を更新する（削除だけは一覧へ戻す）。
 * ログインはミドルウェアも見ているが、記録を書き換える操作なので、ここでももう一度確かめる。
 */
export const actions = {
  delete: defineHandler(async (c) => {
    if (!(await requireUser(c))) return c.text("Unauthorized", 401);
    const id = parseId(c.req.param("id"));
    if (id === null) return c.text("ID が不正です", 400);

    await removeDrink(await getDb(), id);
    return c.redirect("/");
  }),

  /** 一覧に出すサムネイルを、この写真に差し替える */
  cover: defineHandler.withValidator({ body: photoBodyShape })(
    async (c, { body }) => {
      if (!(await requireUser(c))) return c.text("Unauthorized", 401);
      const id = parseId(c.req.param("id"));
      if (id === null) return c.text("ID が不正です", 400);

      await makeCover(await getDb(), id, body.photoId);
    },
  ),

  removePhoto: defineHandler.withValidator({ body: photoBodyShape })(
    async (c, { body }) => {
      if (!(await requireUser(c))) return c.text("Unauthorized", 401);
      const id = parseId(c.req.param("id"));
      if (id === null) return c.text("ID が不正です", 400);

      await removePhoto(await getDb(), id, body.photoId);
    },
  ),
};
