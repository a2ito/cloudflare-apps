import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import {
  getProduct,
  listCompareItems,
  listFields,
  listRecords,
  listStores,
} from "@/db/queries";
import { latestListings, rankIn } from "@/lib/compare";
import { today } from "@/lib/date";
import { parseId } from "@/lib/params";
import {
  deleteProduct,
  setProductFavorite,
  setProductHidden,
} from "@/server/actions/products";
import {
  createRecord,
  deleteRecord,
  setRecordSoldOut,
} from "@/server/actions/records";
import { pageAction } from "@/server/page-action";
import { requireUser } from "@/server/session";
import { toFieldView } from "@/lib/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const id = parseId(c.req.param("id"));
  if (id === null) return c.notFound();

  const db = await getDb();
  const product = await getProduct(db, id);
  if (!product) return c.notFound();
  const [fields, items, records, stores] = await Promise.all([
    listFields(db, product.categoryId),
    // 比較表の既定（中古を含める）とそろえる
    listCompareItems(db, product.categoryId, true),
    listRecords(db, id),
    listStores(db),
  ]);
  const self = items.find((i) => i.id === id);
  // 順位は買える候補の中で数える。非表示は候補から外したもの、売り切れは今は買えないものなので入れない
  // （その商品自身は、非表示・売り切れでも自分の順位が分かるように入れる）
  const ranked = items.filter((i) => (!i.hidden && !i.soldOut) || i.id === id);
  // 同じ出品（同じ URL・店名）の記録は最新の 1 件だけが比較表に効く。古い記録には売り切れの印を付けさせない
  const latestIds = new Set(latestListings(records).map((r) => r.id));

  // 画面に要る列だけを詰め替える
  return {
    product: {
      id: product.id,
      categoryId: product.categoryId,
      categoryName: product.categoryName,
      name: product.name,
      maker: product.maker,
      imageKey: product.imageKey,
      memo: product.memo,
      hidden: product.hidden,
      favorite: product.favorite,
    },
    fields: fields.map(toFieldView),
    // 項目ごとの値と、カテゴリの中での順位
    specs: fields.map((f) => ({
      fieldId: f.id,
      cell: self?.specs[f.id] ?? null,
      rank: rankIn(ranked, f, id),
    })),
    soldOut: self?.soldOut ?? false,
    best: self?.best ?? null,
    records: records.map((r) => ({
      id: r.id,
      store: r.store,
      price: r.price,
      used: r.used,
      recordedAt: r.recordedAt,
      url: r.url,
      memo: r.memo,
      soldOut: r.soldOut,
      isLatest: latestIds.has(r.id),
    })),
    stores,
    today: today(),
  };
});

export const actions = {
  setFavorite: pageAction(setProductFavorite),
  setHidden: pageAction(setProductHidden),
  deleteProduct: pageAction(deleteProduct),
  createRecord: pageAction(createRecord),
  deleteRecord: pageAction(deleteRecord),
  setRecordSoldOut: pageAction(setRecordSoldOut),
};
