import { defineHandler } from "void";
import type { InferProps } from "void";
import type { PageParams } from "void/routes";
import { getDb } from "@/db";
import { loadGroupData } from "@/lib/group-data";
import { respondUserError } from "@/server/action";
import { deleteGroup } from "@/server/groups";
import { type HandlerContext, requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

const groupIdOf = (c: HandlerContext): string =>
  (c.req.param() as PageParams<"/admin/g/[id]">).id;

/** 管理者がグループの中身を確かめる画面。編集はさせず、削除だけできる */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/admin/login");

  const data = await loadGroupData(await getDb(), groupIdOf(c));
  if (!data) return c.notFound();
  return { email: user.email, ...data };
});

/**
 * グループの削除。URL さえ分かれば外から直接呼べるので、ミドルウェアの確認に頼らず、ここでも管理者か確かめる。
 * 消したら一覧へ戻る。
 */
export const actions = {
  delete: defineHandler(async (c) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);
    return respondUserError(c, async () => {
      await deleteGroup(await getDb(), groupIdOf(c));
      return c.redirect("/admin");
    });
  }),
};
