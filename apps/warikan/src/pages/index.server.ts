import { defineHandler } from "void";
import { getDb } from "@/db";
import { parseCreateGroup } from "@/lib/group-input";
import { readJsonBody, respondUserError } from "@/server/action";
import { createGroup } from "@/server/groups";

/**
 * グループを作って、その画面へ移る。ログインは要らない（グループの URL を知っていることが権限）。
 * 入力の誤りは 422 のテキストで返し、画面がそのまま出す。
 */
export const actions = {
  create: defineHandler((c) =>
    respondUserError(c, async () => {
      const input = parseCreateGroup(await readJsonBody(c));
      const id = await createGroup(await getDb(), input);
      return c.redirect(`/g/${id}`);
    }),
  ),
};
