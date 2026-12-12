import { z } from "zod";
import { getDb } from "@/db";
import {
  addMember,
  countMembers,
  createTree,
  deleteTree,
  normalizeEmail,
  removeEditor,
  renameTree,
} from "@/db/queries";
import { MAX_MEMBERS_PER_TREE, MAX_TREE_NAME } from "@/lib/constants";
import { type ActionBody, type ActionState, parseForm } from "@/lib/form";
import { accessFromBody } from "./access";
import type { AppUser } from "./auth";

const treeNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "家系図の名前を入力してください")
    .max(MAX_TREE_NAME, "家系図の名前が長すぎます"),
});

/** 作った家系図の id を返す。画面（ページのアクション）が、その家系図へリダイレクトする */
export async function createTreeAction(
  user: AppUser,
  body: ActionBody,
): Promise<ActionState & { treeId?: number }> {
  const parsed = parseForm(treeNameSchema, body);
  if (!parsed.ok) return { error: parsed.error };

  const tree = await createTree(await getDb(), user.email, parsed.data.name);
  return { success: "作成しました", treeId: tree.id };
}

export async function renameTreeAction(
  user: AppUser,
  body: ActionBody,
): Promise<ActionState> {
  const r = await accessFromBody(user, body, "owner");
  if ("error" in r) return { error: r.error };
  const parsed = parseForm(treeNameSchema, body);
  if (!parsed.ok) return { error: parsed.error };

  const { db, tree } = r.access;
  await renameTree(db, tree.id, parsed.data.name);
  return { success: "名前を変えました" };
}

export async function deleteTreeAction(
  user: AppUser,
  body: ActionBody,
): Promise<ActionState> {
  const r = await accessFromBody(user, body, "owner");
  if ("error" in r) return { error: r.error };
  // 打ち間違いで消さないよう、家系図の名前をそのまま打ってもらう
  if (String(body.confirm ?? "").trim() !== r.access.tree.name)
    return { error: "確認のため、家系図の名前を正しく入力してください" };

  await deleteTree(r.access.db, r.access.tree.id);
  return { success: "削除しました" };
}

const memberSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email("メールアドレスの形式が正しくありません"))
    .transform(normalizeEmail),
});

export async function addMemberAction(
  user: AppUser,
  body: ActionBody,
): Promise<ActionState> {
  const r = await accessFromBody(user, body, "owner");
  if ("error" in r) return { error: r.error };
  const parsed = parseForm(memberSchema, body);
  if (!parsed.ok) return { error: parsed.error };

  const { db, tree } = r.access;
  if ((await countMembers(db, tree.id)) >= MAX_MEMBERS_PER_TREE)
    return { error: `共有できるのは ${MAX_MEMBERS_PER_TREE} 人までです` };
  const added = await addMember(db, tree.id, parsed.data.email);
  if (!added) return { error: "すでに共有しています" };

  return { success: `${parsed.data.email} と共有しました` };
}

export async function removeMemberAction(
  user: AppUser,
  body: ActionBody,
): Promise<ActionState> {
  const r = await accessFromBody(user, body, "owner");
  if ("error" in r) return { error: r.error };
  const email = z.string().min(1).safeParse(body.email);
  if (!email.success) return { error: "メールアドレスが不正です" };

  const { db, tree } = r.access;
  // 持ち主は removeEditor では消えない（家系図を消すしかない）
  const removed = await removeEditor(db, tree.id, email.data);
  if (!removed) return { error: "外せるのは編集者だけです" };

  return { success: `${normalizeEmail(email.data)} との共有をやめました` };
}
