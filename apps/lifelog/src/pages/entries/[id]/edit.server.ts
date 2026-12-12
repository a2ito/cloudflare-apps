import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getEntry } from "@/db/queries";
import { entryFormShape, parseId } from "@/lib/entry-input";
import { nowWallClock } from "@/lib/datetime";
import { handleSaveEntry } from "@/server/entry-action";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const id = parseId(c.req.param("id"));
  if (id === null) return c.notFound();
  // 他人の日記は、あるかどうかも知らせないよう 404 にそろえる（getEntry が user_id で絞る）
  const entry = await getEntry(await getDb(), user.id, id);
  if (!entry) return c.notFound();

  return {
    entry: {
      id: entry.id,
      happenedAt: entry.happenedAt,
      body: entry.body,
      photoCount: entry.photos.length,
    },
    defaultHappenedAt: nowWallClock(),
  };
});

/** 日記を直す。本文は JSON（写真を足すときは multipart）。保存したら詳細画面へ進む */
export const action = defineHandler.withValidator({ body: entryFormShape })((
  c,
  { body },
) => {
  const id = parseId(c.req.param("id"));
  if (id === null) return c.text("ID が不正です", 400);
  return handleSaveEntry(c, id, body);
});
