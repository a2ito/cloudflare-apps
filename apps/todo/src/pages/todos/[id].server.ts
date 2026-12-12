import { defineHandler } from "void";
import type { InferProps } from "void";
import { z } from "zod";
import { getDb } from "@/db";
import {
  addComment,
  countAttachments,
  deleteAttachment,
  deleteComment,
  deleteTodo,
  getTodo,
  listAttachments,
  listComments,
  setTodoStatus,
} from "@/db/queries";
import { today } from "@/lib/date";
import {
  commentFormShape,
  parseCommentInput,
  parseId,
  parseStatus,
  readFiles,
} from "@/lib/todo-input";
import {
  deleteObjects,
  prepareUploads,
  storeUploads,
} from "@/server/attachments";
import { todoIdOf } from "@/server/route-id";
import { type HandlerContext, requireUser } from "@/server/session";
import { toAttachmentView, toCommentView, toDetail } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");
  const id = todoIdOf(c);
  if (id === null) return c.notFound();

  const db = await getDb();
  const [todo, comments, attachments] = await Promise.all([
    getTodo(db, user.id, id),
    listComments(db, user.id, id),
    listAttachments(db, user.id, id),
  ]);
  if (!todo) return c.notFound();
  return {
    todo: toDetail(todo),
    comments: comments.map(toCommentView),
    attachments: attachments.map(toAttachmentView),
    todayStr: today(),
  };
});

/** アクションに共通の前置き。ログインと URL の ID を確かめる */
async function context(c: HandlerContext) {
  const user = await requireUser(c);
  if (!user) return { error: c.text("Unauthorized", 401) } as const;
  const todoId = todoIdOf(c);
  if (todoId === null)
    return { error: c.text("ID が正しくありません", 400) } as const;
  return { user, todoId, db: await getDb() } as const;
}

const idBody = z.object({ id: z.number().int().positive() });
const notFound = (c: HandlerContext) => c.text("todo が見つかりません", 404);

/**
 * 詳細画面の操作。成功したら何も返さず、Void が loader を読み直して画面を更新する（削除だけは一覧へ戻す）。
 * ログインはミドルウェアも見ているが、書き換える操作なので、ここでももう一度確かめる。
 * 他人の todo の ID を送られても、queries.ts が持ち主で絞るので何も起きない（404）。
 */
export const actions = {
  status: defineHandler.withValidator({
    body: z.object({ status: z.string() }),
  })(async (c, { body }) => {
    const ctx = await context(c);
    if ("error" in ctx) return ctx.error;
    const status = parseStatus(body);
    if (!status) return c.text("状態が正しくありません", 400);
    if (!(await setTodoStatus(ctx.db, ctx.user.id, ctx.todoId, status)))
      return notFound(c);
  }),

  comment: defineHandler.withValidator({ body: commentFormShape })(
    async (c, { body }) => {
      const ctx = await context(c);
      if ("error" in ctx) return ctx.error;
      const parsed = parseCommentInput(body);
      if (!parsed.ok) return c.text(parsed.error, 422);
      if (!(await addComment(ctx.db, ctx.user.id, ctx.todoId, parsed.data)))
        return notFound(c);
    },
  ),

  deleteComment: defineHandler.withValidator({ body: idBody })(
    async (c, { body }) => {
      const ctx = await context(c);
      if ("error" in ctx) return ctx.error;
      const id = parseId(body);
      if (id === null) return c.text("ID が正しくありません", 400);
      if (!(await deleteComment(ctx.db, ctx.user.id, ctx.todoId, id)))
        return c.text("コメントが見つかりません", 404);
    },
  ),

  /** 添付を足す。本文は multipart（files[0], files[1]...） */
  attach: defineHandler.withValidator({
    body: z.object({ files: z.unknown().optional() }),
  })(async (c, { body }) => {
    const ctx = await context(c);
    if ("error" in ctx) return ctx.error;
    if (!(await getTodo(ctx.db, ctx.user.id, ctx.todoId))) return notFound(c);

    const files = readFiles(body.files);
    if (files.length === 0) return c.text("ファイルを選んでください", 422);
    const uploads = await prepareUploads(
      files,
      await countAttachments(ctx.db, ctx.todoId),
    );
    if (!uploads.ok) return c.text(uploads.error, 422);
    await storeUploads(ctx.db, ctx.todoId, uploads.data);
  }),

  deleteAttachment: defineHandler.withValidator({ body: idBody })(
    async (c, { body }) => {
      const ctx = await context(c);
      if ("error" in ctx) return ctx.error;
      const id = parseId(body);
      if (id === null) return c.text("ID が正しくありません", 400);
      const key = await deleteAttachment(ctx.db, ctx.user.id, ctx.todoId, id);
      if (key === null) return c.text("添付が見つかりません", 404);
      await deleteObjects([key]);
    },
  ),

  /** todo と、R2 に置いた添付の実体を消して一覧へ戻る */
  delete: defineHandler(async (c) => {
    const ctx = await context(c);
    if ("error" in ctx) return ctx.error;
    const keys = await deleteTodo(ctx.db, ctx.user.id, ctx.todoId);
    if (keys === null) return notFound(c);
    // 外部キーの cascade では R2 の実体は消えないので、ここでまとめて消す
    await deleteObjects(keys);
    return c.redirect("/");
  }),
};
