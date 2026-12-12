import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import {
  countByCategory,
  type DrinkFilter,
  listDrinks,
  listIngredientNames,
} from "@/db/queries";
import { parseMinRating, parseSort, trimmedParam } from "@/lib/list-options";
import { getPhotoBaseUrl } from "@/lib/photos";
import { requireUser } from "@/server/session";
import { toDrinkCardView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも記録は渡さない
  if (!(await requireUser(c))) return c.redirect("/login");

  const q = trimmedParam(c.req.query("q"));
  const category = trimmedParam(c.req.query("category"));
  const ingredient = trimmedParam(c.req.query("ingredient"));
  const minRating = parseMinRating(c.req.query("minRating"));
  const sort = parseSort(c.req.query("sort"));

  const filter: DrinkFilter = { q, category, ingredient, minRating };

  const db = await getDb();
  const [drinks, ingredientNames, counts, photoBase] = await Promise.all([
    listDrinks(db, filter, sort),
    // 種類を選んでいるときは、その種類で使われている材料だけを候補に出す
    listIngredientNames(db, category),
    countByCategory(db),
    getPhotoBaseUrl(),
  ]);

  return {
    q: q ?? null,
    category: category ?? null,
    ingredient: ingredient ?? null,
    minRating: minRating ?? null,
    sort,
    hasFilter: Boolean(q || category || ingredient || minRating),
    // 行をそのまま返すと記録者の id もブラウザに渡る。画面に要る列だけを詰め替える
    drinks: drinks.map((drink) => toDrinkCardView(drink, photoBase)),
    ingredientNames,
    counts: Object.fromEntries(counts),
  };
});
