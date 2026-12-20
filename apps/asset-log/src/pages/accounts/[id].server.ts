import { defineHandler } from "void";
import type { InferProps } from "void";
import { z } from "zod";
import { getDb } from "@/db";
import {
  deleteAccount,
  getAccount,
  listAccountSnapshots,
  listAccounts,
  setAccountArchived,
} from "@/db/queries";
import { isInvestment } from "@/lib/account-fields";
import { formatMonth } from "@/lib/month";
import { accountIdOf } from "@/server/route-id";
import { type HandlerContext, requireUser } from "@/server/session";
import { kindOf, toAccountView } from "@/server/views";

export type Props = InferProps<typeof loader>;

/** 口座の詳細。残高（と元本）の推移と、月ごとの記録 */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");
  const id = accountIdOf(c);
  if (id === null) return c.notFound();

  const db = await getDb();
  const [account, snapshots, all] = await Promise.all([
    getAccount(db, user.id, id),
    listAccountSnapshots(db, user.id, id),
    listAccounts(db, user.id),
  ]);
  if (!account) return c.notFound();
  const investment = isInvestment(kindOf(account.kind));
  const debit = all.find((a) => a.id === account.debitAccountId);
  return {
    account: toAccountView(account),
    debitAccountName: debit?.name ?? null,
    // 古い月から（グラフは左から右へ）
    chart: [...snapshots].reverse().map((s) => ({
      month: s.month,
      amount: s.amount,
      principal: investment ? s.principal : null,
    })),
    // 新しい月から（表は上から）
    records: snapshots.map((s) => ({
      month: s.month,
      label: formatMonth(s.month),
      amount: s.amount,
      principal: investment ? s.principal : null,
      gain: investment && s.principal !== null ? s.amount - s.principal : null,
    })),
  };
});

/** アクションに共通の前置き。ログインと URL の ID を確かめる */
async function context(c: HandlerContext) {
  const user = await requireUser(c);
  if (!user) return { error: c.text("Unauthorized", 401) } as const;
  const id = accountIdOf(c);
  if (id === null)
    return { error: c.text("ID が正しくありません", 400) } as const;
  return { user, id } as const;
}

export const actions = {
  /** 使わなくなった口座にする（戻す）。記録は残し、入力画面には出さない */
  archive: defineHandler.withValidator({
    body: z.object({ archived: z.boolean() }),
  })(async (c, { body }) => {
    const ctx = await context(c);
    if ("error" in ctx) return ctx.error;
    if (
      !(await setAccountArchived(
        await getDb(),
        ctx.user.id,
        ctx.id,
        body.archived,
      ))
    )
      return c.text("口座が見つかりません", 404);
    return c.redirect(`/accounts/${ctx.id}`);
  }),

  /** 口座と、その口座の記録をすべて消す */
  delete: defineHandler(async (c) => {
    const ctx = await context(c);
    if ("error" in ctx) return ctx.error;
    if (!(await deleteAccount(await getDb(), ctx.user.id, ctx.id)))
      return c.text("口座が見つかりません", 404);
    return c.redirect("/accounts");
  }),
};
