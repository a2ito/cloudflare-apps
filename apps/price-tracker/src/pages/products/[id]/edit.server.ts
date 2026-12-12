import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getProduct, listCategories, listMakers } from "@/db/queries";
import { parsePathId } from "@/lib/form";
import { defineFormAction } from "@/server/action";
import { updateProduct } from "@/server/actions/products";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");
  const id = parsePathId(c.req.param("id"));
  if (id === null) return c.notFound();

  const db = await getDb();
  const [product, categories, makers] = await Promise.all([
    getProduct(db, id),
    listCategories(db),
    listMakers(db),
  ]);
  if (!product) return c.notFound();

  return {
    product,
    categories: categories.map(({ id, name }) => ({ id, name })),
    makers,
  };
});

/** 商品の更新（画像の差し替え・削除を含む）。成功したら商品ページへ戻る */
export const action = defineFormAction(updateProduct);
