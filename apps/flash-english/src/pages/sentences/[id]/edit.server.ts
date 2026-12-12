import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getSentence, listDecksWithStats, updateSentence } from "@/db/queries";
import { today } from "@/lib/date";
import { parseId, parseInput } from "@/lib/form";
import { sentenceFormShape, sentenceSchema } from "@/lib/input";
import { toDeckOption, toEditSentenceView } from "@/lib/view";
import { withUser } from "@/server/action";
import { type HandlerContext, requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/** URL の [id]。不正なら undefined */
const sentenceIdOf = (c: HandlerContext) => parseId(c.req.param("id"));

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも文は渡さない
  if (!user) return c.redirect("/login");

  const id = sentenceIdOf(c);
  if (id === undefined) return c.notFound();

  const db = await getDb();
  const [sentence, decks] = await Promise.all([
    getSentence(db, user.id, id),
    listDecksWithStats(db, user.id, today()),
  ]);
  if (!sentence) return c.notFound();
  return {
    sentence: toEditSentenceView(sentence),
    decks: decks.map(toDeckOption),
  };
});

/**
 * 文を直して、セットの画面へ戻る。別のセットへ移すこともできるが、移し先も自分のセットに限る
 * （updateSentence が持ち主で確かめる）。
 */
export const actions = {
  update: defineHandler.withValidator({ body: sentenceFormShape })(
    async (c, { body }) =>
      withUser(c, async (user) => {
        const id = sentenceIdOf(c);
        if (id === undefined) return c.text("文かセットが見つかりません", 422);
        const parsed = parseInput(sentenceSchema, body);
        if (!parsed.ok) return c.text(parsed.error, 422);

        if (!(await updateSentence(await getDb(), user.id, id, parsed.data)))
          return c.text("文かセットが見つかりません", 422);
        return c.redirect(`/decks/${parsed.data.deckId}`);
      }),
  ),
};
