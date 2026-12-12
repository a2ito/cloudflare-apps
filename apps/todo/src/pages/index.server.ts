import { defineHandler } from "void";
import type { InferProps } from "void";
import { z } from "zod";
import { getDb } from "@/db";
import { listGithubRefs, listTodos, setTodoStatus } from "@/db/queries";
import { today } from "@/lib/date";
import { formatGithubRef, parseGithubRef } from "@/lib/github";
import { sortTodos } from "@/lib/sort";
import { toListFilter } from "@/lib/todo-fields";
import { parseStatus } from "@/lib/todo-input";
import { requireUser } from "@/server/session";
import { githubFilters, toListItem } from "@/server/views";

export type Props = InferProps<typeof loader>;

/** 一覧。?show=open|done|all で状態、?gh=org または org/repo で GitHub の組織・リポジトリを絞る */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも todo は渡さない
  if (!user) return c.redirect("/login");

  const filter = toListFilter(c.req.query("show"));
  const parsed = parseGithubRef(c.req.query("gh") ?? "");
  const github = parsed.ok ? parsed.value : null;

  const db = await getDb();
  const [rows, refs] = await Promise.all([
    listTodos(db, user.id, { filter, github }),
    listGithubRefs(db, user.id),
  ]);
  return {
    filter,
    github: github ? formatGithubRef(github) : null,
    githubFilters: githubFilters(refs),
    // 「今日」は loader で決めて props で渡す（SSR とハイドレーションでずれないように）
    todayStr: today(),
    todos: sortTodos(rows).map(toListItem),
  };
});

/**
 * 一覧からの完了・戻し。成功したら何も返さず、Void が loader を読み直して画面を更新する。
 * ログインはミドルウェアも見ているが、書き換える操作なので、ここでももう一度確かめる。
 */
export const actions = {
  status: defineHandler.withValidator({
    body: z.object({ id: z.number().int().positive(), status: z.string() }),
  })(async (c, { body }) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);
    const status = parseStatus(body);
    if (!status) return c.text("状態が正しくありません", 400);
    if (!(await setTodoStatus(await getDb(), user.id, body.id, status)))
      return c.text("todo が見つかりません", 404);
  }),
};
