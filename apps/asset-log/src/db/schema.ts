import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

/** ログインした Google アカウント。口座の持ち主 */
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
 * 口座 1 つ（銀行・証券・投信・ローンなど）。
 *
 * 自分専用のアプリなので、口座は持ち主にしか見せない（user_id で絞る）。残高は口座を通して絞る。
 */
export const accounts = sqliteTable(
  "accounts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** src/lib/account-fields.ts の ACCOUNT_KINDS */
    kind: text("kind").notNull(),
    /** 一覧と入力画面の並び順（小さいほど上） */
    sortOrder: integer("sort_order").notNull().default(0),
    /** 使わなくなった口座。過去の記録は残し、入力画面には出さない */
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    /** 毎月の積立額（円）。投資の口座だけ。null は積立なし */
    monthlyContribution: integer("monthly_contribution"),
    /**
     * 積立の引き落とし口座。入力画面の初期値で、ここから積立額を引く。
     * 引き落とし口座を消したら設定だけ外す（積立の口座は残す）
     */
    debitAccountId: integer("debit_account_id").references(
      (): AnySQLiteColumn => accounts.id,
      { onDelete: "set null" },
    ),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [index("accounts_user_idx").on(t.userId, t.sortOrder)],
);

/**
 * 口座の月末（記録した時点）の残高。口座と月の組で 1 件。
 * 負債は残っている額を正の数で持つ。
 */
export const snapshots = sqliteTable(
  "snapshots",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    /** "2026-12" */
    month: text("month").notNull(),
    /** 評価額（円） */
    amount: integer("amount").notNull(),
    /** 元本（積み立てた総額、円）。投資の口座だけ。null は記録していない */
    principal: integer("principal"),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [uniqueIndex("snapshots_account_month_idx").on(t.accountId, t.month)],
);

export type User = typeof users.$inferSelect;
export type Account = typeof accounts.$inferSelect;
export type Snapshot = typeof snapshots.$inferSelect;
