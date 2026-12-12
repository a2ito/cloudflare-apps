import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import {
  countProductsByCategory,
  listCategories,
  listProducts,
} from "@/db/queries";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/** 未分類を選んだときの category パラメータの値 */
const UNCATEGORIZED = "none";

/** 戻り値の null は未分類、undefined はカテゴリ未選択 */
function parseCategoryId(value: string | undefined): number | null | undefined {
  if (value === undefined || value === "") return undefined;
  if (value === UNCATEGORIZED) return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export const loader = defineHandler(async (c) => {
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも中身は渡さない
  if (!(await requireUser(c))) return c.redirect("/login");

  const categoryId = parseCategoryId(c.req.query("category"));
  const rawQuery = c.req.query("q");
  const query =
    rawQuery !== undefined && rawQuery.trim() !== ""
      ? rawQuery.trim()
      : undefined;

  // 一覧はカテゴリを選ぶか検索したときだけ出す。全件を並べると長くて目当ての商品にたどり着けないため
  const showList = categoryId !== undefined || query !== undefined;

  const db = await getDb();
  const [categories, counts, items] = await Promise.all([
    listCategories(db),
    countProductsByCategory(db),
    showList ? listProducts(db, { categoryId, query }) : Promise.resolve([]),
  ]);

  return {
    categories: categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      count: counts.get(cat.id) ?? 0,
    })),
    total: [...counts.values()].reduce((a, b) => a + b, 0),
    uncategorized: counts.get(null) ?? 0,
    /** 選択中のカテゴリ。"all" は未選択、"none" は未分類 */
    selected:
      categoryId === undefined
        ? ("all" as const)
        : categoryId === null
          ? ("none" as const)
          : categoryId,
    query: query ?? "",
    showList,
    items,
  };
});
