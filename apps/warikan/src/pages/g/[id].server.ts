import { defineHandler } from "void";
import type { InferProps } from "void";
import type { PageParams } from "void/routes";
import { getDb } from "@/db";
import { loadGroupData } from "@/lib/group-data";
import {
  parseCurrency,
  parseExpense,
  parseExpenseId,
  parseMemberId,
  parseMemberName,
  parseRateUpdate,
  parseRenameMember,
} from "@/lib/group-input";
import { readJsonBody, respondUserError } from "@/server/action";
import {
  addCurrency,
  addExpense,
  addMember,
  refreshGroupRates,
  removeCurrency,
  removeExpense,
  removeMember,
  renameMember,
  updateExpense,
  updateRate,
} from "@/server/groups";
import type { HandlerContext } from "@/server/session";

export type Props = InferProps<typeof loader>;

const groupIdOf = (c: HandlerContext): string =>
  (c.req.param() as PageParams<"/g/[id]">).id;

/** グループの画面。ログインは要らない。無いグループは 404 */
export const loader = defineHandler(async (c) => {
  const data = await loadGroupData(await getDb(), groupIdOf(c));
  if (!data) return c.notFound();
  return data;
});

/**
 * グループの操作。ログインは無く、グループの URL を知っていることが権限なので、
 * どの操作も groupId を条件にする（server/groups.ts）。
 * 成功したら何も返さず、Void が loader を読み直す。入力の誤りは 422、対象が無ければ 404 で返し、画面がそのまま出す。
 */
export const actions = {
  addMember: defineHandler((c) =>
    respondUserError(c, async () => {
      const { name } = parseMemberName(await readJsonBody(c));
      await addMember(await getDb(), groupIdOf(c), name);
    }),
  ),

  renameMember: defineHandler((c) =>
    respondUserError(c, async () => {
      const { memberId, name } = parseRenameMember(await readJsonBody(c));
      await renameMember(await getDb(), groupIdOf(c), memberId, name);
    }),
  ),

  removeMember: defineHandler((c) =>
    respondUserError(c, async () => {
      const { memberId } = parseMemberId(await readJsonBody(c));
      await removeMember(await getDb(), groupIdOf(c), memberId);
    }),
  ),

  addExpense: defineHandler((c) =>
    respondUserError(c, async () => {
      const input = parseExpense(await readJsonBody(c));
      await addExpense(await getDb(), groupIdOf(c), input);
    }),
  ),

  updateExpense: defineHandler((c) =>
    respondUserError(c, async () => {
      const body = await readJsonBody(c);
      const { expenseId } = parseExpenseId(body);
      await updateExpense(
        await getDb(),
        groupIdOf(c),
        expenseId,
        parseExpense(body),
      );
    }),
  ),

  removeExpense: defineHandler((c) =>
    respondUserError(c, async () => {
      const { expenseId } = parseExpenseId(await readJsonBody(c));
      await removeExpense(await getDb(), groupIdOf(c), expenseId);
    }),
  ),

  addCurrency: defineHandler((c) =>
    respondUserError(c, async () => {
      const { currency } = parseCurrency(await readJsonBody(c));
      await addCurrency(await getDb(), groupIdOf(c), currency);
    }),
  ),

  removeCurrency: defineHandler((c) =>
    respondUserError(c, async () => {
      const { currency } = parseCurrency(await readJsonBody(c));
      await removeCurrency(await getDb(), groupIdOf(c), currency);
    }),
  ),

  updateRate: defineHandler((c) =>
    respondUserError(c, async () => {
      const { currency, rate } = parseRateUpdate(await readJsonBody(c));
      await updateRate(await getDb(), groupIdOf(c), currency, rate);
    }),
  ),

  refreshRates: defineHandler((c) =>
    respondUserError(c, async () => {
      await refreshGroupRates(await getDb(), groupIdOf(c));
    }),
  ),
};
