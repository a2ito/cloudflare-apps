import { defineHandler } from "void";
import type { InferProps } from "void";
import { listMembers } from "@/db/queries";
import { redirectAction, resultAction } from "@/server/action";
import { treeAccessFromParam } from "@/server/access";
import { requireUser } from "@/server/session";
import {
  addMemberAction,
  deleteTreeAction,
  removeMemberAction,
  renameTreeAction,
} from "@/server/trees";

export type Props = InferProps<typeof loader>;

/** 家系図の設定・共有。メンバーでなければ 404。メンバーの一覧は画面に出す（メールと役割だけ） */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const access = await treeAccessFromParam(user, c.req.param("id"));
  if (!access) return c.notFound();

  const { db, tree, role } = access;
  const members = await listMembers(db, tree.id);
  return {
    tree: { id: tree.id, name: tree.name },
    role,
    members: members.map(({ email, role }) => ({ email, role })),
  };
});

/** 名前の変更・共有・削除は持ち主だけ（server/trees.ts が確かめる） */
export const actions = {
  rename: resultAction(renameTreeAction),
  addMember: resultAction(addMemberAction),
  removeMember: resultAction(removeMemberAction),
  /** 消したら一覧へ戻る */
  deleteTree: redirectAction(deleteTreeAction, () => "/"),
};
