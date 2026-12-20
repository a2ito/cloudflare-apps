import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { z } from "zod";
import { getDb } from "@/db";
import { listAccounts, listSnapshots, moveAccount } from "@/db/queries";
import { groupByAccount } from "@/lib/ledger";
import { formatMonth } from "@/lib/month";
import { requireUser } from "@/server/session";
import { toAccountView, toLedgerSnapshot } from "@/server/views";

export type Props = InferProps<typeof loader>;

/** 口座の一覧。使っている口座と、使わなくなった口座を分けて出す */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const db = await getDb();
  const [accounts, snapshots] = await Promise.all([
    listAccounts(db, user.id),
    listSnapshots(db, user.id),
  ]);
  const grouped = groupByAccount(snapshots.map(toLedgerSnapshot));
  return {
    accounts: accounts.map((account) => {
      const list = grouped.get(account.id);
      const last = list?.[list.length - 1];
      return {
        ...toAccountView(account),
        latest: last
          ? { amount: last.amount, month: formatMonth(last.month) }
          : null,
      };
    }),
  };
});

export const actions = {
  /** 並び順を 1 つ上・下へ動かす */
  move: defineHandler.withValidator({
    body: z.object({
      id: z.number().int().positive(),
      direction: z.enum(["up", "down"]),
    }),
  })(async (c, { body }) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);
    if (!(await moveAccount(await getDb(), user.id, body.id, body.direction)))
      return c.text("口座が見つかりません", 404);
  }),
};

export const head = defineHead(() => ({ title: "口座 | 資産ログ" }));
