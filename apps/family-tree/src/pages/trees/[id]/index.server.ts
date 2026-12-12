import { defineHandler } from "void";
import type { InferProps } from "void";
import { loadFamily } from "@/db/queries";
import { resultAction } from "@/server/action";
import { treeAccessFromParam } from "@/server/access";
import {
  deletePersonAction,
  linkPersonsAction,
  savePersonAction,
  unlinkPersonsAction,
} from "@/server/persons";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/**
 * 家系図の画面。メンバーでなければ、家系図が存在するかどうかも含めて何も見せずに 404 にする。
 * 返すのは画面に要るものだけ（人物とつながり。ユーザの id やメンバーのメールは含めない）。
 */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const access = await treeAccessFromParam(user, c.req.param("id"));
  if (!access) return c.notFound();

  const { db, tree, role } = access;
  const family = await loadFamily(db, tree.id);
  return {
    tree: { id: tree.id, name: tree.name },
    role,
    persons: family.persons,
    parents: family.parents,
    partners: family.partners,
  };
});

/**
 * 人物とつながりの更新。権限は本文ではなく URL の id の家系図で確かめる（src/server/action.ts）。
 * 家系図のメンバー（編集者以上）でなければ 422 で断る。
 */
export const actions = {
  savePerson: resultAction(savePersonAction),
  deletePerson: resultAction(deletePersonAction),
  linkPersons: resultAction(linkPersonsAction),
  unlinkPersons: resultAction(unlinkPersonsAction),
};
