import { and, asc, desc, eq, inArray, max, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { AccountInput } from "@/lib/account-input";
import type { MonthEntry } from "@/lib/month-input";
import type { Db } from "./index";
import {
  type Account,
  accounts,
  type Snapshot,
  snapshots,
  type User,
  users,
} from "./schema";

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

/*
 * どのクエリも持ち主（user_id）で絞る。残高は口座を通して絞る。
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

/* ── accounts ──────────────────────────────────────────────── */

/** 並び順（使っている口座が先、その中で sort_order の順） */
export async function listAccounts(db: Db, userId: number): Promise<Account[]> {
  return db
    .select()
    .from(accounts)
    .where(eq(accounts.userId, userId))
    .orderBy(asc(accounts.archived), asc(accounts.sortOrder), asc(accounts.id));
}

export async function getAccount(
  db: Db,
  userId: number,
  id: number,
): Promise<Account | undefined> {
  return db
    .select()
    .from(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .get();
}

const toColumns = (input: AccountInput) => ({
  name: input.name,
  kind: input.kind,
  monthlyContribution: input.monthlyContribution,
  debitAccountId: input.debitAccountId,
});

/** 新しい口座はいちばん下に足す */
export async function createAccount(
  db: Db,
  userId: number,
  input: AccountInput,
): Promise<Account> {
  const [last] = await db
    .select({ order: max(accounts.sortOrder) })
    .from(accounts)
    .where(eq(accounts.userId, userId));
  const [row] = await db
    .insert(accounts)
    .values({
      userId,
      sortOrder: (last?.order ?? -1) + 1,
      ...toColumns(input),
    })
    .returning();
  if (!row) throw new Error("口座の保存に失敗しました");
  return row;
}

/**
 * 書き換えたら true。持ち主でない・無いなら false。
 * 預金でなくなった口座は、ほかの口座の引き落とし口座から外す（引き落とせない種別のまま残さない）。
 */
export async function updateAccount(
  db: Db,
  userId: number,
  id: number,
  input: AccountInput,
): Promise<boolean> {
  const updated = await db
    .update(accounts)
    .set({ ...toColumns(input), updatedAt: now })
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .returning({ id: accounts.id });
  if (updated.length === 0) return false;
  if (input.kind !== "cash")
    await db
      .update(accounts)
      .set({ debitAccountId: null, updatedAt: now })
      .where(and(eq(accounts.userId, userId), eq(accounts.debitAccountId, id)));
  return true;
}

/**
 * 使わなくなった口座にする（戻す）。使わなくなった口座は、ほかの口座の引き落とし口座から外す
 * （編集画面の候補に出なくなり、設定が見えないまま残るため）。
 */
export async function setAccountArchived(
  db: Db,
  userId: number,
  id: number,
  archived: boolean,
): Promise<boolean> {
  const updated = await db
    .update(accounts)
    .set({ archived, updatedAt: now })
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .returning({ id: accounts.id });
  if (updated.length === 0) return false;
  if (archived)
    await db
      .update(accounts)
      .set({ debitAccountId: null, updatedAt: now })
      .where(and(eq(accounts.userId, userId), eq(accounts.debitAccountId, id)));
  return true;
}

/** 口座を消す（残高は cascade で消え、引き落とし口座の設定は外れる）。消したら true */
export async function deleteAccount(
  db: Db,
  userId: number,
  id: number,
): Promise<boolean> {
  const deleted = await db
    .delete(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .returning({ id: accounts.id });
  return deleted.length > 0;
}

/**
 * 並び順で 1 つ上（下）の口座と入れ替える。使っている口座と使わなくなった口座は別々に並べるので、
 * 同じ側の中で動かす。端で押されたら何もしない。持ち主でない・無いなら false。
 */
export async function moveAccount(
  db: Db,
  userId: number,
  id: number,
  direction: "up" | "down",
): Promise<boolean> {
  const all = await listAccounts(db, userId);
  const target = all.find((a) => a.id === id);
  if (!target) return false;
  const group = all.filter((a) => a.archived === target.archived);
  const index = group.indexOf(target);
  const neighbor = group[direction === "up" ? index - 1 : index + 1];
  if (!neighbor) return true;

  // 並び順の値が重なっていても入れ替わるよう、いまの並びの位置で振り直す
  const order = group.map((a) => a.id);
  order[index] = neighbor.id;
  order[group.indexOf(neighbor)] = target.id;
  const [first, ...rest] = order.map((accountId, position) =>
    db
      .update(accounts)
      .set({ sortOrder: position })
      .where(and(eq(accounts.id, accountId), eq(accounts.userId, userId))),
  );
  await db.batch([first, ...rest]);
  return true;
}

/* ── snapshots ─────────────────────────────────────────────── */

/** 持ち主の口座の ID だけを返すサブクエリ（他人の口座の残高を触らせない） */
const ownedAccountIds = (db: Db, userId: number) =>
  db
    .select({ id: accounts.id })
    .from(accounts)
    .where(eq(accounts.userId, userId));

/** 持ち主の全口座の残高 */
export async function listSnapshots(
  db: Db,
  userId: number,
): Promise<Snapshot[]> {
  return db
    .select()
    .from(snapshots)
    .where(inArray(snapshots.accountId, ownedAccountIds(db, userId)))
    .orderBy(asc(snapshots.month));
}

/** 1 口座の残高（新しい月から） */
export async function listAccountSnapshots(
  db: Db,
  userId: number,
  accountId: number,
): Promise<Snapshot[]> {
  return db
    .select()
    .from(snapshots)
    .where(
      and(
        eq(snapshots.accountId, accountId),
        inArray(snapshots.accountId, ownedAccountIds(db, userId)),
      ),
    )
    .orderBy(desc(snapshots.month));
}

/**
 * 1 か月分の残高をまとめて書く。金額が null の口座は、その月の記録を消す（空欄にして保存したとき）。
 * 途中で失敗して一部の口座だけ書かれないよう、1 回の batch（トランザクション）で書く。
 * 口座が持ち主のものかは、呼ぶ前に parseMonthEntries（持ち主の口座の一覧と突き合わせる）で確かめておくこと。
 */
export async function saveMonth(
  db: Db,
  userId: number,
  month: string,
  entries: readonly MonthEntry[],
): Promise<void> {
  const statements: BatchItem<"sqlite">[] = entries.map((entry) =>
    entry.amount === null
      ? db
          .delete(snapshots)
          .where(
            and(
              eq(snapshots.accountId, entry.accountId),
              eq(snapshots.month, month),
              inArray(snapshots.accountId, ownedAccountIds(db, userId)),
            ),
          )
      : db
          .insert(snapshots)
          .values({
            accountId: entry.accountId,
            month,
            amount: entry.amount,
            principal: entry.principal,
          })
          .onConflictDoUpdate({
            target: [snapshots.accountId, snapshots.month],
            set: {
              amount: entry.amount,
              principal: entry.principal,
              updatedAt: now,
            },
          }),
  );
  const [first, ...rest] = statements;
  if (first) await db.batch([first, ...rest]);
}
