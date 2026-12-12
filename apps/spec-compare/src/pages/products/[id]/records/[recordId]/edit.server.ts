import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getProduct, getRecord, listStores } from "@/db/queries";
import { today } from "@/lib/date";
import { parseId } from "@/lib/params";
import { updateRecord } from "@/server/actions/records";
import { pageAction } from "@/server/page-action";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const productId = parseId(c.req.param("id"));
  const recordId = parseId(c.req.param("recordId"));
  if (productId === null || recordId === null) return c.notFound();

  const db = await getDb();
  const [product, record, stores] = await Promise.all([
    getProduct(db, productId),
    getRecord(db, recordId),
    listStores(db),
  ]);
  if (!product || !record || record.productId !== productId)
    return c.notFound();

  return {
    product: { id: product.id, name: product.name },
    record: {
      id: record.id,
      store: record.store,
      price: record.price,
      used: record.used,
      recordedAt: record.recordedAt,
      url: record.url,
      memo: record.memo,
    },
    stores,
    today: today(),
  };
});

export const actions = {
  updateRecord: pageAction(updateRecord),
};
