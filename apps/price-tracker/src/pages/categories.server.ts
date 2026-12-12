import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { listCategories } from "@/db/queries";
import { defineFormAction } from "@/server/action";
import {
  createCategory,
  deleteCategory,
  renameCategory,
} from "@/server/actions/categories";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");
  const categories = await listCategories(await getDb());
  return {
    categories: categories.map(({ id, name }) => ({ id, name })),
  };
});

/** カテゴリの追加・名前の変更・削除。成功したら何も返さず、Void が loader を読み直す */
export const actions = {
  create: defineFormAction(createCategory),
  rename: defineFormAction(renameCategory),
  delete: defineFormAction(deleteCategory),
};
