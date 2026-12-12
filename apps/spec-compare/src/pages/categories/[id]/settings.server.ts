import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getCategory, listFields } from "@/db/queries";
import { parseId } from "@/lib/params";
import {
  createField,
  deleteField,
  moveField,
  updateField,
} from "@/server/actions/fields";
import {
  deleteCategory,
  renameCategory,
  setDefaultCostField,
  setScoreWeights,
} from "@/server/actions/categories";
import { pageAction } from "@/server/page-action";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const id = parseId(c.req.param("id"));
  if (id === null) return c.notFound();

  const db = await getDb();
  const [category, fields] = await Promise.all([
    getCategory(db, id),
    listFields(db, id),
  ]);
  if (!category) return c.notFound();

  // 画面に要る列だけを詰め替える
  return {
    category: {
      id: category.id,
      name: category.name,
      defaultCostFieldId: category.defaultCostFieldId,
      priceScoreWeight: category.priceScoreWeight,
    },
    fields: fields.map(
      ({
        id,
        categoryId,
        name,
        unit,
        kind,
        better,
        quickFilter,
        scoreWeight,
      }) => ({
        id,
        categoryId,
        name,
        unit,
        kind,
        better,
        quickFilter,
        scoreWeight,
      }),
    ),
  };
});

export const actions = {
  renameCategory: pageAction(renameCategory),
  deleteCategory: pageAction(deleteCategory),
  setDefaultCostField: pageAction(setDefaultCostField),
  setScoreWeights: pageAction(setScoreWeights),
  createField: pageAction(createField),
  updateField: pageAction(updateField),
  deleteField: pageAction(deleteField),
  moveField: pageAction(moveField),
};
