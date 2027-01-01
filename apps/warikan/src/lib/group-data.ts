import { asc, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { convertToBase } from "@/lib/exchange";
import type { GroupView } from "@/lib/group-view";
import {
  calculateSettlement,
  type SettlementParticipant,
} from "@/lib/settlement";

// グループ 1 件ぶんの行と精算結果をまとめて読む。公開ページと管理画面で同じ計算を使うため
export async function loadGroupData(
  db: Db,
  groupId: string,
): Promise<GroupView | null> {
  const group = await db.query.groups.findFirst({
    where: eq(schema.groups.id, groupId),
  });
  if (!group) return null;

  const members = await db.query.members.findMany({
    where: eq(schema.members.groupId, groupId),
    orderBy: asc(schema.members.createdAt),
  });

  const expenses = await db.query.expenses.findMany({
    where: eq(schema.expenses.groupId, groupId),
    orderBy: desc(schema.expenses.createdAt),
  });

  // 立替の ID を並べて渡すと、D1 の 1 文あたり 100 個の上限を超えて画面が開けなくなるので、副問い合わせで絞る
  const participants = await db.query.expenseParticipants.findMany({
    where: inArray(
      schema.expenseParticipants.expenseId,
      db
        .select({ id: schema.expenses.id })
        .from(schema.expenses)
        .where(eq(schema.expenses.groupId, groupId)),
    ),
  });

  const participantsByExpense = new Map<string, SettlementParticipant[]>();
  for (const p of participants) {
    const arr = participantsByExpense.get(p.expenseId) ?? [];
    arr.push({ memberId: p.memberId, weight: p.weight });
    participantsByExpense.set(p.expenseId, arr);
  }

  const rates = await db.query.exchangeRates.findMany({
    where: eq(schema.exchangeRates.groupId, groupId),
  });
  const rateByCurrency = new Map(rates.map((r) => [r.currency, r.rate]));

  // 各立替を精算通貨に換算する。レートが無い外貨の立替は精算から外す。
  const baseAmountById = new Map<string, number | null>();
  for (const e of expenses) {
    const rate = rateByCurrency.get(e.currency);
    baseAmountById.set(
      e.id,
      e.currency === group.currency
        ? e.amount
        : rate
          ? convertToBase(e.amount, e.currency, group.currency, rate)
          : null,
    );
  }

  const settlement = calculateSettlement(
    members.map((m) => ({ id: m.id, name: m.name })),
    expenses.flatMap((e) => {
      const amount = baseAmountById.get(e.id);
      if (amount == null) return [];
      return [
        {
          id: e.id,
          payerId: e.payerId,
          amount,
          participants: participantsByExpense.get(e.id) ?? [],
        },
      ];
    }),
  );

  return {
    group: {
      id: group.id,
      name: group.name,
      currency: group.currency,
      createdAt: group.createdAt,
    },
    members: members.map((m) => ({ id: m.id, name: m.name })),
    expenses: expenses.map((e) => ({
      id: e.id,
      payerId: e.payerId,
      amount: e.amount,
      currency: e.currency,
      description: e.description,
      createdAt: e.createdAt,
      baseAmount: baseAmountById.get(e.id) ?? null,
      participants: participantsByExpense.get(e.id) ?? [],
    })),
    rates: rates.map((r) => ({
      currency: r.currency,
      rate: r.rate,
      rateSource: r.rateSource,
      rateDate: r.rateDate,
    })),
    settlement,
  };
}
