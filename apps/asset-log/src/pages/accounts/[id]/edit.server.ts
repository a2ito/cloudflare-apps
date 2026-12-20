import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { listAccounts, updateAccount } from "@/db/queries";
import { accountFormShape, parseAccountInput } from "@/lib/account-input";
import { checkDebitAccount } from "@/server/account-form";
import { accountIdOf } from "@/server/route-id";
import { type HandlerContext, requireUser } from "@/server/session";
import { debitCandidates, toAccountView, toFormValues } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");
  const id = accountIdOf(c);
  if (id === null) return c.notFound();

  const db = await getDb();
  const all = await listAccounts(db, user.id);
  const account = all.find((a) => a.id === id);
  if (!account) return c.notFound();
  return {
    account: toAccountView(account),
    values: toFormValues(account),
    debitCandidates: debitCandidates(all, id),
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

/** 口座を直す。保存したら詳細画面へ戻る */
export const action = defineHandler.withValidator({ body: accountFormShape })(
  async (c, { body }) => {
    const ctx = await context(c);
    if ("error" in ctx) return ctx.error;

    const parsed = parseAccountInput(body);
    if (!parsed.ok) return c.text(parsed.error, 422);
    const db = await getDb();
    const error = checkDebitAccount(
      parsed.data,
      await listAccounts(db, ctx.user.id),
      ctx.id,
    );
    if (error) return c.text(error, 422);
    if (!(await updateAccount(db, ctx.user.id, ctx.id, parsed.data)))
      return c.text("口座が見つかりません", 404);
    return c.redirect(`/accounts/${ctx.id}`);
  },
);

export const head = defineHead(() => ({ title: "口座を編集 | 資産ログ" }));
