import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { listCategories } from "@/db/queries";
import { createCategory } from "@/server/actions/categories";
import { pageAction } from "@/server/page-action";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときもデータは渡さない
  if (!user) return c.redirect("/login");

  const rows = await listCategories(await getDb());
  // 画面に要る列だけを詰め替える
  const categories = rows.map(({ id, name, productCount, fieldCount }) => ({
    id,
    name,
    productCount,
    fieldCount,
  }));
  return { categories };
});

export const actions = {
  /** カテゴリを作って、その比較表へ移る */
  createCategory: pageAction(createCategory),
};
