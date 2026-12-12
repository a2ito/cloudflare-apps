import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getCategory, listFields, listMakers, listStores } from "@/db/queries";
import { parseId } from "@/lib/params";
import { createProduct } from "@/server/actions/products";
import { pageAction } from "@/server/page-action";
import { requireUser } from "@/server/session";
import { toFieldView } from "@/lib/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  // スペック項目はカテゴリが決めるので、どのカテゴリに足すかを必ず受け取る
  const categoryId = parseId(c.req.query("category"));
  if (categoryId === null) return c.notFound();

  const db = await getDb();
  const [category, fields, makers, stores] = await Promise.all([
    getCategory(db, categoryId),
    listFields(db, categoryId),
    listMakers(db),
    listStores(db),
  ]);
  if (!category) return c.notFound();

  return {
    category: { id: category.id, name: category.name },
    fields: fields.map(toFieldView),
    makers,
    stores,
  };
});

export const actions = {
  /** 商品を登録して、その商品ページへ移る。画像を含むので multipart で届く */
  createProduct: pageAction(createProduct),
};
