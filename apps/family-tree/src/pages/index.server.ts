import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { listTreesFor } from "@/db/queries";
import { redirectAction } from "@/server/action";
import { requireUser } from "@/server/session";
import { createTreeAction } from "@/server/trees";

export type Props = InferProps<typeof loader>;

/** 自分が入っている家系図の一覧。画面に要る列だけを返す */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも家系図は渡さない
  if (!user) return c.redirect("/login");

  const trees = await listTreesFor(await getDb(), user.email);
  return {
    trees: trees.map(({ id, name, role, personCount }) => ({
      id,
      name,
      role,
      personCount,
    })),
  };
});

export const actions = {
  /** 作ったら、その家系図へ移る */
  createTree: redirectAction(
    createTreeAction,
    (result) => `/trees/${result.treeId}`,
  ),
};
