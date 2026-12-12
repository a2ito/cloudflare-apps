import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import {
  getProduct,
  listMergeTargets,
  listRecords,
  listStores,
  listVariants,
} from "@/db/queries";
import { parsePathId } from "@/lib/form";
import { defineFormAction } from "@/server/action";
import { deleteProduct, mergeProduct } from "@/server/actions/products";
import { createRecord, deleteRecord } from "@/server/actions/records";
import { createVariant, deleteVariant } from "@/server/actions/variants";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");
  const id = parsePathId(c.req.param("id"));
  if (id === null) return c.notFound();

  const db = await getDb();
  const product = await getProduct(db, id);
  if (!product) return c.notFound();
  const [variants, stores, mergeTargets] = await Promise.all([
    listVariants(db, id),
    listStores(db),
    listMergeTargets(db, product),
  ]);
  const recordsByVariant = await Promise.all(
    variants.map((v) => listRecords(db, v.id)),
  );

  return { product, variants, recordsByVariant, stores, mergeTargets };
});

/**
 * 商品ページからの書き込み。成功したら何も返さず、Void が loader を読み直して画面を更新する
 * （商品の削除と統合は、移り先へのリダイレクトを返す）
 */
export const actions = {
  createRecord: defineFormAction(createRecord),
  deleteRecord: defineFormAction(deleteRecord),
  createVariant: defineFormAction(createVariant),
  deleteVariant: defineFormAction(deleteVariant),
  deleteProduct: defineFormAction(deleteProduct),
  mergeProduct: defineFormAction(mergeProduct),
};
