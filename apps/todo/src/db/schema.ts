import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

/** ログインした Google アカウント。todo の持ち主 */
export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    email: text("email").notNull(),
    name: text("name"),
    image: text("image"),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)],
);

/**
 * todo 1 件。
 *
 * 自分専用のアプリなので、todo は持ち主にしか見せない（user_id で絞る）。
 * コメントと添付は todo に属し、todo の持ち主を通して絞る。
 */
export const todos = sqliteTable(
  "todos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** 内容。空文字は「書いていない」 */
    body: text("body").notNull().default(""),
    /** high / medium / low（src/lib/todo-fields.ts の PRIORITIES） */
    priority: text("priority").notNull().default("medium"),
    /** todo / doing / done（src/lib/todo-fields.ts の STATUSES） */
    status: text("status").notNull().default("todo"),
    /** 締切の日付（"2026-12-24"）。時刻までは要らないので日付の文字列で持つ。null は締切なし */
    dueOn: text("due_on"),
    /** GitHub の組織（またはユーザ）。null は紐付けなし */
    githubOwner: text("github_owner"),
    /** GitHub のリポジトリ。組織だけ決まっていてリポジトリを決めない todo もあるので、別に持つ */
    githubRepo: text("github_repo"),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now),
    /** 完了にした時刻。完了の一覧を新しい順に並べるのに使う */
    completedAt: text("completed_at"),
  },
  (t) => [
    index("todos_user_status_idx").on(t.userId, t.status),
    index("todos_user_github_idx").on(t.userId, t.githubOwner, t.githubRepo),
  ],
);

/** todo へのコメント。経過のメモとして時系列に並べる */
export const comments = sqliteTable(
  "comments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    todoId: integer("todo_id")
      .notNull()
      .references(() => todos.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [index("comments_todo_idx").on(t.todoId)],
);

/**
 * 添付ファイル。実体は R2（ATTACHMENTS_BUCKET）に置き、ここにはキーと表示に要る情報を持つ。
 * todo を消すと行は cascade で消えるが、R2 の実体は消えないので、消す側（src/server/todos.ts）がまとめて消す。
 */
export const attachments = sqliteTable(
  "attachments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    todoId: integer("todo_id")
      .notNull()
      .references(() => todos.id, { onDelete: "cascade" }),
    r2Key: text("r2_key").notNull(),
    /** 送られてきたときの名前。ダウンロードするときの名前に使う */
    fileName: text("file_name").notNull(),
    /** 中身の先頭から判定した形式（送り手の申告は使わない） */
    contentType: text("content_type").notNull(),
    size: integer("size").notNull(),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [
    index("attachments_todo_idx").on(t.todoId),
    uniqueIndex("attachments_r2_key_idx").on(t.r2Key),
  ],
);

export type User = typeof users.$inferSelect;
export type Todo = typeof todos.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type Attachment = typeof attachments.$inferSelect;
