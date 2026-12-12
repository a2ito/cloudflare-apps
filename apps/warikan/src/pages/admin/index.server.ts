import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { summarizeGroups } from "@/lib/admin-summary";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/** 全グループの一覧。管理者だけが開ける（ミドルウェアが先に /admin/login へ送るので、ここに来ない。来たときも一覧は渡さない） */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/admin/login");

  const db = await getDb();
  const [groups, members, expenses, rates] = await Promise.all([
    db.query.groups.findMany(),
    db.query.members.findMany({ columns: { groupId: true } }),
    db.query.expenses.findMany({
      columns: { groupId: true, amount: true, currency: true, createdAt: true },
    }),
    db.query.exchangeRates.findMany({
      columns: { groupId: true, currency: true, rate: true },
    }),
  ]);
  return {
    email: user.email,
    rows: summarizeGroups(groups, members, expenses, rates),
  };
});
