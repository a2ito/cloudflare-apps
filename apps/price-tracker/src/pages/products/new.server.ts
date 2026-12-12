import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { listCategories, listMakers } from "@/db/queries";
import { defineFormAction } from "@/server/action";
import { createProduct } from "@/server/actions/products";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");
  const db = await getDb();
  const [categories, makers] = await Promise.all([
    listCategories(db),
    listMakers(db),
  ]);
  return {
    categories: categories.map(({ id, name }) => ({ id, name })),
    makers,
  };
});

/** 商品の登録（最初の荷姿と画像もあわせて受け取る）。成功したら商品ページへ移る */
export const action = defineFormAction(createProduct);
