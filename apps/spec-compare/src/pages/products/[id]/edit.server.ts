import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import {
  getProduct,
  getProductSpecs,
  listFields,
  listMakers,
} from "@/db/queries";
import { parseId } from "@/lib/params";
import { updateProduct } from "@/server/actions/products";
import { pageAction } from "@/server/page-action";
import { requireUser } from "@/server/session";
import { toFieldView, toProductView } from "@/lib/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const id = parseId(c.req.param("id"));
  if (id === null) return c.notFound();

  const db = await getDb();
  const product = await getProduct(db, id);
  if (!product) return c.notFound();
  const [fields, specs, makers] = await Promise.all([
    listFields(db, product.categoryId),
    getProductSpecs(db, id),
    listMakers(db),
  ]);

  return {
    product: toProductView(product),
    fields: fields.map(toFieldView),
    specs,
    makers,
  };
});

export const actions = {
  /** 商品を更新して、その商品ページへ戻る。画像を含むので multipart で届く */
  updateProduct: pageAction(updateProduct),
};
