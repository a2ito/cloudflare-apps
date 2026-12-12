import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getEntry } from "@/db/queries";
import { parseBodyId, parseId } from "@/lib/entry-input";
import { removeEntry, removePhoto } from "@/server/entries";
import { type HandlerContext, requireUser } from "@/server/session";
import { toDetailView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const id = parseId(c.req.param("id"));
  if (id === null) return c.notFound();
  // 他人の日記は、あるかどうかも知らせないよう 404 にそろえる（getEntry が user_id で絞る）
  const entry = await getEntry(await getDb(), user.id, id);
  if (!entry) return c.notFound();

  return { entry: toDetailView(entry) };
});

/** 本文は JSON（@void/react の action() が送る形）。それ以外の形式は受け付けない */
async function readJsonBody(c: HandlerContext): Promise<unknown> {
  if (!c.req.header("content-type")?.startsWith("application/json"))
    return undefined;
  return c.req.json().catch(() => undefined);
}

/**
 * 日記の削除と、写真 1 枚の削除。
 * ログインはミドルウェアも見ているが、日記を書き換える操作なので、ここでももう一度確かめる。
 * 日記・写真は持ち主でしか触れない（queries.ts が user_id で絞る）。
 */
export const actions = {
  /** 日記を消して一覧へ戻る。写真の実体（R2）も消す */
  deleteEntry: defineHandler(async (c) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);
    const id = parseId(c.req.param("id"));
    if (id === null) return c.text("ID が不正です", 400);

    await removeEntry(await getDb(), user.id, id);
    return c.redirect("/");
  }),

  /** 写真を 1 枚消す。成功したら何も返さず、Void が loader を読み直して画面を更新する */
  deletePhoto: defineHandler(async (c) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);
    const body = await readJsonBody(c);
    if (body === undefined) return c.text("本文は JSON で送ってください", 415);

    const photoId = parseBodyId(body);
    if (photoId === null) return c.text("写真 ID が不正です", 400);

    await removePhoto(await getDb(), user.id, photoId);
  }),
};
