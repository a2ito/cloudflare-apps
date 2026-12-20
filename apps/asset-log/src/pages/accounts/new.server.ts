import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { createAccount, listAccounts } from "@/db/queries";
import { accountFormShape, parseAccountInput } from "@/lib/account-input";
import { checkDebitAccount } from "@/server/account-form";
import { requireUser } from "@/server/session";
import { debitCandidates } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");
  return {
    debitCandidates: debitCandidates(
      await listAccounts(await getDb(), user.id),
    ),
  };
});

/** 口座を足す。保存したら口座の一覧へ戻る */
export const action = defineHandler.withValidator({ body: accountFormShape })(
  async (c, { body }) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);

    const parsed = parseAccountInput(body);
    if (!parsed.ok) return c.text(parsed.error, 422);
    const db = await getDb();
    const error = checkDebitAccount(
      parsed.data,
      await listAccounts(db, user.id),
      null,
    );
    if (error) return c.text(error, 422);
    await createAccount(db, user.id, parsed.data);
    return c.redirect("/accounts");
  },
);

export const head = defineHead(() => ({ title: "口座を追加 | 資産ログ" }));
