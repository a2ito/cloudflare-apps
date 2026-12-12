import { defineHandler, definePageAction } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getDeck, listPracticeCandidates, recordReview } from "@/db/queries";
import { today } from "@/lib/date";
import { parseId, parseInput } from "@/lib/form";
import { reviewBodyShape, reviewSchema } from "@/lib/input";
import { pickQuestions } from "@/lib/srs";
import { withUser } from "@/server/action";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも文は渡さない
  if (!user) return c.redirect("/login");

  // ?deck= が ID として読めないときは、セットを絞らず全セットから出す
  const deckId = parseId(c.req.query("deck"));

  const db = await getDb();
  const deck = deckId === undefined ? null : await getDeck(db, user.id, deckId);
  if (deckId !== undefined && !deck) return c.notFound();

  const candidates = await listPracticeCandidates(db, user.id, deck?.id);
  // 答えの英文まで渡すのは、答えを見るたびにサーバーへ問い合わせず、すぐ出すため
  const questions = pickQuestions(candidates, today()).map(
    ({ id, ja, en, note }) => ({ id, ja, en, note }),
  );
  return {
    deck: deck ? { id: deck.id, name: deck.name } : null,
    questions,
  };
});

/**
 * 練習中の○×を記録する。練習画面から直接呼ぶので、本文を検証し直す。
 *
 * reload: false で loader を読み直さない。読み直すと出題が選び直されてしまう。
 * セット一覧の「今日の数」は、一覧を開いたときに読み直されるので困らない。
 */
export const actions = {
  review: definePageAction(
    defineHandler.withValidator({ body: reviewBodyShape })(
      async (c, { body }) =>
        withUser(c, async (user) => {
          const parsed = parseInput(reviewSchema, body);
          if (!parsed.ok) return c.text("記録する内容が不正です", 422);

          const recorded = await recordReview(
            await getDb(),
            user.id,
            parsed.data.id,
            parsed.data.correct,
            today(),
          );
          if (!recorded) return c.text("文が見つかりません", 422);
        }),
    ),
    { reload: false },
  ),
};
