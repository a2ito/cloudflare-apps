import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { createDeck, listDecksWithStats } from "@/db/queries";
import { today } from "@/lib/date";
import { parseInput } from "@/lib/form";
import { deckFormShape, deckSchema } from "@/lib/input";
import { toDeckView } from "@/lib/view";
import { withUser } from "@/server/action";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときもセットは渡さない
  if (!user) return c.redirect("/login");

  const decks = await listDecksWithStats(await getDb(), user.id, today());
  return { decks: decks.map(toDeckView) };
});

/**
 * セットの作成。成功したら何も返さず、Void が loader を読み直して画面を更新する。
 * 入力の誤りは 422 で返し、画面（form.error）がそのまま出す。
 */
export const actions = {
  addDeck: defineHandler.withValidator({ body: deckFormShape })(
    async (c, { body }) =>
      withUser(c, async (user) => {
        const parsed = parseInput(deckSchema, body);
        if (!parsed.ok) return c.text(parsed.error, 422);

        const deck = await createDeck(await getDb(), user.id, parsed.data.name);
        if (!deck) return c.text(`「${parsed.data.name}」は既にあります`, 422);
      }),
  ),
};
