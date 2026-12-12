import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { countByCategory } from "@/db/queries";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");

  // 記録のある種類を先に見たいので、画面が件数で並べ替えられるよう件数を渡す
  const counts = await countByCategory(await getDb());
  return { counts: Object.fromEntries(counts) };
});

export const head = defineHead(() => ({
  title: "お酒のガイド | さけログ",
  meta: [
    {
      name: "description",
      content: "種類ごとの成り立ちと、品種・ホップ・酒米・ボタニカルの特性",
    },
  ],
}));
