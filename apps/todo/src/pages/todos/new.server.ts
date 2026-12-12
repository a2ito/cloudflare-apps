import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { createTodo, listGithubRefs } from "@/db/queries";
import { today } from "@/lib/date";
import { parseTodoInput, readFiles, todoFormShape } from "@/lib/todo-input";
import { prepareUploads, storeUploads } from "@/server/attachments";
import { requireUser } from "@/server/session";
import { githubFilters } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");
  return {
    // 「今日」は loader で決めて props で渡す（SSR とハイドレーションでずれないように）
    todayStr: today(),
    githubSuggestions: githubFilters(
      await listGithubRefs(await getDb(), user.id),
    ),
  };
});

/**
 * todo の作成。本文は JSON（添付があるときは multipart）。保存したら詳細画面へ進む。
 * 入力の誤りは 422 で返す。画面（form.error）はこのメッセージをそのまま出す。
 */
export const action = defineHandler.withValidator({ body: todoFormShape })(
  async (c, { body }) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);

    const parsed = parseTodoInput(body);
    if (!parsed.ok) return c.text(parsed.error, 422);
    // 添付は todo を作る前に確かめる（添付で断ったのに todo だけ残ると、送り直しで 2 件になる）
    const uploads = await prepareUploads(readFiles(body.files), 0);
    if (!uploads.ok) return c.text(uploads.error, 422);

    const db = await getDb();
    const todo = await createTodo(db, user.id, parsed.data);
    await storeUploads(db, todo.id, uploads.data);
    return c.redirect(`/todos/${todo.id}`);
  },
);

export const head = defineHead(() => ({ title: "todo を追加 | todo" }));
