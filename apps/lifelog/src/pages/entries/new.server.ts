import { defineHandler } from "void";
import type { InferProps } from "void";
import { entryFormShape } from "@/lib/entry-input";
import { nowWallClock } from "@/lib/datetime";
import { handleSaveEntry } from "@/server/entry-action";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");
  // 「いま」は loader で決めて props で渡す（SSR とハイドレーションでずれないように）
  return { defaultHappenedAt: nowWallClock() };
});

/** 本文は JSON（写真があるときは multipart）。保存したら詳細画面へ進む */
export const action = defineHandler.withValidator({ body: entryFormShape })(
  (c, { body }) => handleSaveEntry(c, null, body),
);
