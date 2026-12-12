import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import {
  createSentences,
  deleteDeck,
  deleteSentence,
  getDeck,
  listSentences,
  renameDeck,
} from "@/db/queries";
import { parseBulk } from "@/lib/bulk";
import { today } from "@/lib/date";
import { parseId, parseInput } from "@/lib/form";
import {
  bulkFormShape,
  bulkSchema,
  deckFormShape,
  deckSchema,
  idBodyShape,
  newSentenceFormShape,
  sentenceSchema,
} from "@/lib/input";
import { toSentenceView } from "@/lib/view";
import { withUser } from "@/server/action";
import { type HandlerContext, requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/** URL の [id]。不正なら undefined */
const deckIdOf = (c: HandlerContext) => parseId(c.req.param("id"));

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときもセットは渡さない
  if (!user) return c.redirect("/login");

  const id = deckIdOf(c);
  if (id === undefined) return c.notFound();

  const db = await getDb();
  const deck = await getDeck(db, user.id, id);
  if (!deck) return c.notFound();
  const sentences = await listSentences(db, user.id, deck.id);
  return {
    deck: { id: deck.id, name: deck.name },
    sentences: sentences.map(toSentenceView),
    // 「今日」は loader で決めて props で渡す（SSR とハイドレーションでずれないように）
    todayStr: today(),
  };
});

/**
 * セットと文の変更。成功したら何も返さず、Void が loader を読み直して画面を更新する。
 * 入力の誤りは 422 で返し、画面（form.error）がそのまま出す。
 * データは持ち主でしか触れない（queries.ts が user_id で絞る。他人のセットには文を足せない）。
 */
export const actions = {
  addSentence: defineHandler.withValidator({ body: newSentenceFormShape })(
    async (c, { body }) =>
      withUser(c, async (user) => {
        const deckId = deckIdOf(c);
        if (deckId === undefined) return c.text("セットが見つかりません", 422);
        const parsed = parseInput(sentenceSchema, { ...body, deckId });
        if (!parsed.ok) return c.text(parsed.error, 422);

        const { ja, en, note } = parsed.data;
        if (
          (await createSentences(
            await getDb(),
            user.id,
            deckId,
            [{ ja, en, note }],
            today(),
          )) === 0
        )
          return c.text("セットが見つかりません", 422);
      }),
  ),

  addBulk: defineHandler.withValidator({ body: bulkFormShape })(
    async (c, { body }) =>
      withUser(c, async (user) => {
        const deckId = deckIdOf(c);
        if (deckId === undefined) return c.text("セットが見つかりません", 422);
        const parsed = parseInput(bulkSchema, body);
        if (!parsed.ok) return c.text(parsed.error, 422);
        const bulk = parseBulk(parsed.data.text);
        if (!bulk.ok) return c.text(bulk.error, 422);

        const count = await createSentences(
          await getDb(),
          user.id,
          deckId,
          bulk.pairs,
          today(),
        );
        if (count === 0) return c.text("セットが見つかりません", 422);
      }),
  ),

  rename: defineHandler.withValidator({ body: deckFormShape })(
    async (c, { body }) =>
      withUser(c, async (user) => {
        const deckId = deckIdOf(c);
        if (deckId === undefined) return c.text("セットが見つかりません", 422);
        const parsed = parseInput(deckSchema, body);
        if (!parsed.ok) return c.text(parsed.error, 422);

        if (
          !(await renameDeck(await getDb(), user.id, deckId, parsed.data.name))
        )
          return c.text(`「${parsed.data.name}」は既にあります`, 422);
      }),
  ),

  /** セットを消して一覧へ戻る。中の文も一緒に消える */
  deleteDeck: defineHandler((c) =>
    withUser(c, async (user) => {
      const deckId = deckIdOf(c);
      if (deckId === undefined) return c.text("ID が不正です", 400);
      await deleteDeck(await getDb(), user.id, deckId);
      return c.redirect("/");
    }),
  ),

  deleteSentence: defineHandler.withValidator({ body: idBodyShape })(
    async (c, { body }) =>
      withUser(c, async (user) => {
        const id = parseId(body.id);
        if (id === undefined) return c.text("ID が不正です", 400);
        await deleteSentence(await getDb(), user.id, id);
      }),
  ),
};
