import { desc, inArray } from "drizzle-orm";
import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { summarizeGroups } from "@/lib/admin-summary";
import { ADMIN_PAGE_SIZE } from "@/lib/limits";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/** `?page=` の値。1 以上の整数でなければ 1 ページ目として扱う */
function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

/** 全グループの一覧。管理者だけが開ける（ミドルウェアが先に /admin/login へ送るので、ここに来ない。来たときも一覧は渡さない） */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/admin/login");

  const db = await getDb();
  // グループは誰でも作れるので、全件を一度に読まずにページごとに読む
  const total = await db.$count(schema.groups);
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const page = Math.min(parsePage(c.req.query("page")), pageCount);
  const groups = await db.query.groups.findMany({
    orderBy: [desc(schema.groups.createdAt), desc(schema.groups.id)],
    limit: ADMIN_PAGE_SIZE,
    offset: (page - 1) * ADMIN_PAGE_SIZE,
  });
  const ids = groups.map((g) => g.id);
  const [members, expenses, rates] = await Promise.all([
    db.query.members.findMany({
      columns: { groupId: true },
      where: inArray(schema.members.groupId, ids),
    }),
    db.query.expenses.findMany({
      columns: { groupId: true, amount: true, currency: true, createdAt: true },
      where: inArray(schema.expenses.groupId, ids),
    }),
    db.query.exchangeRates.findMany({
      columns: { groupId: true, currency: true, rate: true },
      where: inArray(schema.exchangeRates.groupId, ids),
    }),
  ]);
  return {
    email: user.email,
    total,
    page,
    pageCount,
    rows: summarizeGroups(groups, members, expenses, rates),
  };
});
