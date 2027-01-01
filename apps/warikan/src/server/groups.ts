import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { parseAmountToMinor } from "@/lib/currency";
import { parseRate } from "@/lib/exchange";
import {
  MAX_GROUP_CURRENCIES,
  refreshRates,
  registerCurrencies,
} from "@/lib/group-currencies";
import type { ExpenseInput } from "@/lib/group-input";
import { MAX_GROUP_EXPENSES, MAX_GROUP_MEMBERS } from "@/lib/limits";
import { UserError } from "@/lib/user-error";

/**
 * グループの読み書き。グループの URL を知っていることが唯一の権限なので、
 * メンバー・立替・レートを読む・書く・消すクエリは、必ず groupId を条件に入れる。
 * ID だけで引くと、別のグループのデータを URL 越しに触れてしまう。
 * 利用者に見せてよい失敗は UserError で投げる（ページアクションが 4xx にして画面に出す）。
 */

async function getGroupOrThrow(db: Db, groupId: string) {
  const group = await db.query.groups.findFirst({
    where: eq(schema.groups.id, groupId),
  });
  if (!group) throw new UserError("グループが見つかりません", 404);
  return group;
}

/* ── グループ ─────────────────────────────────────────────── */

export async function createGroup(
  db: Db,
  input: { name: string; currency: string; currencies: string[] },
): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(schema.groups).values({
    id,
    name: input.name,
    currency: input.currency,
    createdAt: new Date(),
  });
  await registerCurrencies(db, id, input.currency, input.currencies);
  return id;
}

/** 管理画面からの削除。メンバー・立替・為替レートもまとめて消える */
export async function deleteGroup(db: Db, groupId: string): Promise<void> {
  await getGroupOrThrow(db, groupId);

  // expense_participants と expenses は members を restrict で参照しているので、
  // 参照する側から順に消す。batch は 1 つのトランザクションで流れ、途中で失敗しても半端に残らない
  const expenseIds = db
    .select({ id: schema.expenses.id })
    .from(schema.expenses)
    .where(eq(schema.expenses.groupId, groupId));
  await db.batch([
    db
      .delete(schema.expenseParticipants)
      .where(inArray(schema.expenseParticipants.expenseId, expenseIds)),
    db.delete(schema.expenses).where(eq(schema.expenses.groupId, groupId)),
    db
      .delete(schema.exchangeRates)
      .where(eq(schema.exchangeRates.groupId, groupId)),
    db.delete(schema.members).where(eq(schema.members.groupId, groupId)),
    db.delete(schema.groups).where(eq(schema.groups.id, groupId)),
  ]);
}

/* ── メンバー ─────────────────────────────────────────────── */

export async function addMember(
  db: Db,
  groupId: string,
  name: string,
): Promise<void> {
  await getGroupOrThrow(db, groupId);
  const count = await db.$count(
    schema.members,
    eq(schema.members.groupId, groupId),
  );
  if (count >= MAX_GROUP_MEMBERS) {
    throw new UserError(`メンバーは ${MAX_GROUP_MEMBERS} 人までです`);
  }
  await db.insert(schema.members).values({
    id: crypto.randomUUID(),
    groupId,
    name,
    createdAt: new Date(),
  });
}

// 立替は ID でメンバーを指しているので、名前を変えても精算結果は変わらない
export async function renameMember(
  db: Db,
  groupId: string,
  memberId: string,
  name: string,
): Promise<void> {
  await getGroupOrThrow(db, groupId);
  const updated = await db
    .update(schema.members)
    .set({ name })
    .where(
      and(eq(schema.members.id, memberId), eq(schema.members.groupId, groupId)),
    )
    .returning();
  if (updated.length === 0)
    throw new UserError("メンバーが見つかりません", 404);
}

export async function removeMember(
  db: Db,
  groupId: string,
  memberId: string,
): Promise<void> {
  await getGroupOrThrow(db, groupId);

  // payer または participant として立替に紐づいている場合は削除不可
  const asPayer = await db.query.expenses.findFirst({
    where: and(
      eq(schema.expenses.groupId, groupId),
      eq(schema.expenses.payerId, memberId),
    ),
  });
  const asParticipant = await db.query.expenseParticipants.findFirst({
    where: eq(schema.expenseParticipants.memberId, memberId),
  });
  if (asPayer || asParticipant) {
    throw new UserError(
      "このメンバーは立替に紐づいているため削除できません。先に該当の立替を削除してください。",
    );
  }

  await db
    .delete(schema.members)
    .where(
      and(eq(schema.members.id, memberId), eq(schema.members.groupId, groupId)),
    );
}

/* ── 立替 ─────────────────────────────────────────────────── */

async function assertMembersBelong(db: Db, groupId: string, ids: string[]) {
  const members = await db.query.members.findMany({
    where: eq(schema.members.groupId, groupId),
  });
  const valid = new Set(members.map((m) => m.id));
  for (const id of ids) {
    if (!valid.has(id)) throw new UserError("不正なメンバーが指定されました");
  }
}

// 金額を立替の通貨の最小単位にする。通貨は精算通貨かグループに登録した外貨に限る。
async function parseExpenseAmount(
  db: Db,
  groupId: string,
  baseCurrency: string,
  input: ExpenseInput,
): Promise<number> {
  if (input.currency !== baseCurrency) {
    const registered = await db.query.exchangeRates.findFirst({
      where: and(
        eq(schema.exchangeRates.groupId, groupId),
        eq(schema.exchangeRates.currency, input.currency),
      ),
    });
    if (!registered) throw new UserError("このグループで使っていない通貨です");
  }
  const amount = parseAmountToMinor(input.amount, input.currency);
  if (amount === null) throw new UserError("金額が不正です");
  return amount;
}

// 1 行に変数を 3 個使う。D1 は 1 文に 100 個までなので、33 行を超える前に文を分ける
const PARTICIPANTS_PER_INSERT = 30;

/**
 * 割り勘対象を入れる文。立替の行と同じ batch（1 つのトランザクション）で流すこと。
 * 別々に流すと、途中で失敗したときに割り勘対象の無い立替が残る。
 */
function insertParticipants(
  db: Db,
  expenseId: string,
  participants: ExpenseInput["participants"],
) {
  const rows = participants.map(({ memberId, weight }) => ({
    expenseId,
    memberId,
    weight,
  }));
  return Array.from(
    { length: Math.ceil(rows.length / PARTICIPANTS_PER_INSERT) },
    (_, i) =>
      db
        .insert(schema.expenseParticipants)
        .values(
          rows.slice(
            i * PARTICIPANTS_PER_INSERT,
            (i + 1) * PARTICIPANTS_PER_INSERT,
          ),
        ),
  );
}

export async function addExpense(
  db: Db,
  groupId: string,
  input: ExpenseInput,
): Promise<void> {
  const group = await getGroupOrThrow(db, groupId);
  const amount = await parseExpenseAmount(db, groupId, group.currency, input);
  await assertMembersBelong(db, groupId, [
    input.payerId,
    ...input.participants.map((p) => p.memberId),
  ]);

  const count = await db.$count(
    schema.expenses,
    eq(schema.expenses.groupId, groupId),
  );
  if (count >= MAX_GROUP_EXPENSES) {
    throw new UserError(`立替は ${MAX_GROUP_EXPENSES} 件までです`);
  }

  const expenseId = crypto.randomUUID();
  await db.batch([
    db.insert(schema.expenses).values({
      id: expenseId,
      groupId,
      payerId: input.payerId,
      amount,
      currency: input.currency,
      description: input.description,
      createdAt: new Date(),
    }),
    ...insertParticipants(db, expenseId, input.participants),
  ]);
}

export async function updateExpense(
  db: Db,
  groupId: string,
  expenseId: string,
  input: ExpenseInput,
): Promise<void> {
  const group = await getGroupOrThrow(db, groupId);
  const amount = await parseExpenseAmount(db, groupId, group.currency, input);

  const existing = await db.query.expenses.findFirst({
    where: and(
      eq(schema.expenses.id, expenseId),
      eq(schema.expenses.groupId, groupId),
    ),
  });
  if (!existing) throw new UserError("立替が見つかりません", 404);

  await assertMembersBelong(db, groupId, [
    input.payerId,
    ...input.participants.map((p) => p.memberId),
  ]);

  await db.batch([
    db
      .update(schema.expenses)
      .set({
        payerId: input.payerId,
        amount,
        currency: input.currency,
        description: input.description,
      })
      .where(eq(schema.expenses.id, expenseId)),
    db
      .delete(schema.expenseParticipants)
      .where(eq(schema.expenseParticipants.expenseId, expenseId)),
    ...insertParticipants(db, expenseId, input.participants),
  ]);
}

export async function removeExpense(
  db: Db,
  groupId: string,
  expenseId: string,
): Promise<void> {
  await getGroupOrThrow(db, groupId);

  // expense_participants は groupId を持たないので、先に立替がこのグループのものか確かめる。
  // 確かめずに消すと、別のグループの立替 ID を送られたときにそちらの割り勘対象が消える
  const existing = await db.query.expenses.findFirst({
    where: and(
      eq(schema.expenses.id, expenseId),
      eq(schema.expenses.groupId, groupId),
    ),
  });
  if (!existing) throw new UserError("立替が見つかりません", 404);

  await db
    .delete(schema.expenseParticipants)
    .where(eq(schema.expenseParticipants.expenseId, expenseId));
  await db
    .delete(schema.expenses)
    .where(
      and(
        eq(schema.expenses.id, expenseId),
        eq(schema.expenses.groupId, groupId),
      ),
    );
}

/* ── 通貨と為替レート ─────────────────────────────────────── */

export async function addCurrency(
  db: Db,
  groupId: string,
  currency: string,
): Promise<void> {
  const group = await getGroupOrThrow(db, groupId);
  if (currency === group.currency) {
    throw new UserError("精算通貨はすでに使えます");
  }
  const registered = await db.query.exchangeRates.findMany({
    where: eq(schema.exchangeRates.groupId, groupId),
  });
  if (registered.some((r) => r.currency === currency)) {
    throw new UserError("この通貨はすでに追加されています");
  }
  if (registered.length >= MAX_GROUP_CURRENCIES) {
    throw new UserError(`外貨は ${MAX_GROUP_CURRENCIES} つまでです`);
  }
  await registerCurrencies(db, groupId, group.currency, [currency]);
}

export async function removeCurrency(
  db: Db,
  groupId: string,
  currency: string,
): Promise<void> {
  await getGroupOrThrow(db, groupId);
  const used = await db.query.expenses.findFirst({
    where: and(
      eq(schema.expenses.groupId, groupId),
      eq(schema.expenses.currency, currency),
    ),
  });
  if (used) {
    throw new UserError(
      "この通貨の立替があるため外せません。先に該当の立替を削除してください。",
    );
  }
  await db
    .delete(schema.exchangeRates)
    .where(
      and(
        eq(schema.exchangeRates.groupId, groupId),
        eq(schema.exchangeRates.currency, currency),
      ),
    );
}

// レートを手入力で上書きする
export async function updateRate(
  db: Db,
  groupId: string,
  currency: string,
  rawRate: string,
): Promise<void> {
  await getGroupOrThrow(db, groupId);
  const rate = parseRate(rawRate);
  if (rate === null) throw new UserError("為替レートが不正です");
  const updated = await db
    .update(schema.exchangeRates)
    .set({ rate, rateSource: "manual", rateDate: null, updatedAt: new Date() })
    .where(
      and(
        eq(schema.exchangeRates.groupId, groupId),
        eq(schema.exchangeRates.currency, currency),
      ),
    )
    .returning();
  if (updated.length === 0)
    throw new UserError("このグループで使っていない通貨です");
}

/**
 * 登録済みの外貨のレートをすべて最新に取り直す（手入力したレートも上書きする）。
 * 取得できなかった通貨があっても、取れた分は保存したうえで UserError を投げる。
 */
export async function refreshGroupRates(
  db: Db,
  groupId: string,
): Promise<void> {
  const group = await getGroupOrThrow(db, groupId);
  const registered = await db.query.exchangeRates.findMany({
    where: eq(schema.exchangeRates.groupId, groupId),
  });
  const failed = await refreshRates(
    db,
    groupId,
    group.currency,
    registered.map((r) => r.currency),
  );
  if (failed.length > 0) {
    throw new UserError(
      `${failed.join(", ")} のレートを取得できませんでした。時間をおくか、手で入力してください。`,
    );
  }
}
