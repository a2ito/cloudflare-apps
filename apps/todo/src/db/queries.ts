import {
  and,
  asc,
  count,
  countDistinct,
  eq,
  inArray,
  ne,
  sql,
} from "drizzle-orm";
import type { GithubRef } from "@/lib/github";
import type { ListFilter, Status } from "@/lib/todo-fields";
import type { TodoInput } from "@/lib/todo-input";
import type { Db } from "./index";
import {
  type Attachment,
  attachments,
  type Comment,
  comments,
  type Todo,
  todos,
  type User,
  users,
} from "./schema";

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

/*
 * どのクエリも持ち主（user_id）で絞る。コメントと添付は todo を通して絞る。
 * 他人の ID を送られても、見えない・変わらない・消えない。
 */

/* ── users ─────────────────────────────────────────────────── */

export async function upsertUser(
  db: Db,
  profile: { email: string; name: string | null; image: string | null },
): Promise<User> {
  const email = profile.email.trim().toLowerCase();
  const [row] = await db
    .insert(users)
    .values({ email, name: profile.name, image: profile.image })
    .onConflictDoUpdate({
      target: users.email,
      set: { name: profile.name, image: profile.image },
    })
    .returning();
  if (!row) throw new Error("ユーザの保存に失敗しました");
  return row;
}

/* ── todos ─────────────────────────────────────────────────── */

const toColumns = (input: TodoInput) => ({
  title: input.title,
  body: input.body,
  priority: input.priority,
  dueOn: input.dueOn,
  githubOwner: input.github?.owner ?? null,
  githubRepo: input.github?.repo ?? null,
});

export async function createTodo(
  db: Db,
  userId: number,
  input: TodoInput,
): Promise<Todo> {
  const [row] = await db
    .insert(todos)
    .values({ userId, ...toColumns(input) })
    .returning();
  if (!row) throw new Error("todo の保存に失敗しました");
  return row;
}

/** 書き換えたら true。持ち主でない・無いなら false */
export async function updateTodo(
  db: Db,
  userId: number,
  id: number,
  input: TodoInput,
): Promise<boolean> {
  const updated = await db
    .update(todos)
    .set({ ...toColumns(input), updatedAt: now })
    .where(and(eq(todos.id, id), eq(todos.userId, userId)))
    .returning({ id: todos.id });
  return updated.length > 0;
}

/** 状態を変える。完了にした時刻は、完了に入ったときだけ付け、完了から外したら消す */
export async function setTodoStatus(
  db: Db,
  userId: number,
  id: number,
  status: Status,
): Promise<boolean> {
  const updated = await db
    .update(todos)
    .set({
      status,
      updatedAt: now,
      // 完了のまま押し直しても完了時刻を動かさない
      completedAt:
        status === "done" ? sql`coalesce(${todos.completedAt}, ${now})` : null,
    })
    .where(and(eq(todos.id, id), eq(todos.userId, userId)))
    .returning({ id: todos.id });
  return updated.length > 0;
}

export async function getTodo(
  db: Db,
  userId: number,
  id: number,
): Promise<Todo | undefined> {
  return db
    .select()
    .from(todos)
    .where(and(eq(todos.id, id), eq(todos.userId, userId)))
    .get();
}

export type TodoWithCounts = Todo & {
  commentCount: number;
  attachmentCount: number;
};

/**
 * 一覧。並び順は src/lib/sort.ts が決めるので、ここでは絞り込みだけ行う。
 * 件数は JOIN と GROUP BY で数える（drizzle の sql で相関サブクエリを書くと、
 * 列のテーブル名が省かれて内側の表の列と取り違えるため）。
 */
export async function listTodos(
  db: Db,
  userId: number,
  options: { filter: ListFilter; github: GithubRef | null },
): Promise<TodoWithCounts[]> {
  const conditions = [eq(todos.userId, userId)];
  if (options.filter === "open") conditions.push(ne(todos.status, "done"));
  if (options.filter === "done") conditions.push(eq(todos.status, "done"));
  if (options.github) {
    conditions.push(eq(todos.githubOwner, options.github.owner));
    // 組織だけを選んだときは、その組織のどのリポジトリの todo も含める
    if (options.github.repo)
      conditions.push(eq(todos.githubRepo, options.github.repo));
  }
  const rows = await db
    .select({
      todo: todos,
      commentCount: countDistinct(comments.id),
      attachmentCount: countDistinct(attachments.id),
    })
    .from(todos)
    .leftJoin(comments, eq(comments.todoId, todos.id))
    .leftJoin(attachments, eq(attachments.todoId, todos.id))
    .where(and(...conditions))
    .groupBy(todos.id);
  return rows.map((r) => ({
    ...r.todo,
    commentCount: r.commentCount,
    attachmentCount: r.attachmentCount,
  }));
}

/** これまでに使った GitHub の組織・リポジトリ。入力の候補と一覧の絞り込みに使う */
export async function listGithubRefs(
  db: Db,
  userId: number,
): Promise<GithubRef[]> {
  const rows = await db
    .selectDistinct({ owner: todos.githubOwner, repo: todos.githubRepo })
    .from(todos)
    .where(and(eq(todos.userId, userId), sql`${todos.githubOwner} is not null`))
    .orderBy(asc(todos.githubOwner), asc(todos.githubRepo));
  return rows.flatMap((r) =>
    r.owner ? [{ owner: r.owner, repo: r.repo }] : [],
  );
}

/**
 * todo を消し、R2 から消すべき添付のキーを返す（コメントと添付の行は cascade で消える）。
 * 持ち主でない・無いなら null。
 */
export async function deleteTodo(
  db: Db,
  userId: number,
  id: number,
): Promise<string[] | null> {
  if (!(await getTodo(db, userId, id))) return null;
  const keys = await db
    .select({ key: attachments.r2Key })
    .from(attachments)
    .where(eq(attachments.todoId, id));
  await db.delete(todos).where(and(eq(todos.id, id), eq(todos.userId, userId)));
  return keys.map((k) => k.key);
}

/* ── comments ─────────────────────────────────────────────── */

/** 持ち主の todo の ID だけを返すサブクエリ（他人の todo に付いた行を触らせない） */
const ownedTodoIds = (db: Db, userId: number) =>
  db.select({ id: todos.id }).from(todos).where(eq(todos.userId, userId));

/** 書いた順（古い順）に返す。経過のメモとして下へ伸びていく */
export async function listComments(
  db: Db,
  userId: number,
  todoId: number,
): Promise<Comment[]> {
  return db
    .select()
    .from(comments)
    .where(
      and(
        eq(comments.todoId, todoId),
        inArray(comments.todoId, ownedTodoIds(db, userId)),
      ),
    )
    .orderBy(asc(comments.id));
}

/** 持ち主の todo にだけ書く。書けたら true */
export async function addComment(
  db: Db,
  userId: number,
  todoId: number,
  body: string,
): Promise<boolean> {
  if (!(await getTodo(db, userId, todoId))) return false;
  await db.insert(comments).values({ todoId, body });
  return true;
}

export async function deleteComment(
  db: Db,
  userId: number,
  todoId: number,
  commentId: number,
): Promise<boolean> {
  const deleted = await db
    .delete(comments)
    .where(
      and(
        eq(comments.id, commentId),
        eq(comments.todoId, todoId),
        inArray(comments.todoId, ownedTodoIds(db, userId)),
      ),
    )
    .returning({ id: comments.id });
  return deleted.length > 0;
}

/* ── attachments ──────────────────────────────────────────── */

export async function listAttachments(
  db: Db,
  userId: number,
  todoId: number,
): Promise<Attachment[]> {
  return db
    .select()
    .from(attachments)
    .where(
      and(
        eq(attachments.todoId, todoId),
        inArray(attachments.todoId, ownedTodoIds(db, userId)),
      ),
    )
    .orderBy(asc(attachments.id));
}

/** 呼ぶ前に todo が持ち主のものか確かめておくこと */
export async function countAttachments(
  db: Db,
  todoId: number,
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(attachments)
    .where(eq(attachments.todoId, todoId));
  return row?.n ?? 0;
}

export async function getAttachment(
  db: Db,
  userId: number,
  id: number,
): Promise<Attachment | undefined> {
  return db
    .select()
    .from(attachments)
    .where(
      and(
        eq(attachments.id, id),
        inArray(attachments.todoId, ownedTodoIds(db, userId)),
      ),
    )
    .get();
}

export type NewAttachment = {
  r2Key: string;
  fileName: string;
  contentType: string;
  size: number;
};

/** 呼ぶ前に todo が持ち主のものか確かめておくこと */
export async function addAttachments(
  db: Db,
  todoId: number,
  rows: readonly NewAttachment[],
): Promise<void> {
  if (rows.length === 0) return;
  await db.insert(attachments).values(rows.map((r) => ({ todoId, ...r })));
}

/** 行を消し、R2 から消すべきキーを返す。持ち主でない・無いなら null */
export async function deleteAttachment(
  db: Db,
  userId: number,
  todoId: number,
  id: number,
): Promise<string | null> {
  const [deleted] = await db
    .delete(attachments)
    .where(
      and(
        eq(attachments.id, id),
        eq(attachments.todoId, todoId),
        inArray(attachments.todoId, ownedTodoIds(db, userId)),
      ),
    )
    .returning({ key: attachments.r2Key });
  return deleted?.key ?? null;
}
