import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getTodo, listGithubRefs, updateTodo } from "@/db/queries";
import { today } from "@/lib/date";
import { parseTodoInput, todoFormShape } from "@/lib/todo-input";
import { todoIdOf } from "@/server/route-id";
import { requireUser } from "@/server/session";
import { githubFilters, toFormValues } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");
  const id = todoIdOf(c);
  if (id === null) return c.notFound();

  const db = await getDb();
  const [todo, refs] = await Promise.all([
    getTodo(db, user.id, id),
    listGithubRefs(db, user.id),
  ]);
  if (!todo) return c.notFound();
  return {
    id: todo.id,
    values: toFormValues(todo),
    todayStr: today(),
    githubSuggestions: githubFilters(refs),
  };
});

/**
 * todo を直す。保存したら詳細画面へ戻る。添付の追加・削除は詳細画面で行うので、
 * ここに届いた添付（files）は使わない。
 */
export const action = defineHandler.withValidator({ body: todoFormShape })(
  async (c, { body }) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);
    const id = todoIdOf(c);
    if (id === null) return c.text("ID が正しくありません", 400);

    const parsed = parseTodoInput(body);
    if (!parsed.ok) return c.text(parsed.error, 422);
    if (!(await updateTodo(await getDb(), user.id, id, parsed.data)))
      return c.text("todo が見つかりません", 404);
    return c.redirect(`/todos/${id}`);
  },
);

export const head = defineHead(() => ({ title: "todo を編集 | todo" }));
