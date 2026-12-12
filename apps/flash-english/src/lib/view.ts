import type { DeckWithStats } from "@/db/queries";
import type { Sentence } from "@/db/schema";

/**
 * 画面（ブラウザ）に渡す形。loader の戻り値は SSR の埋め込み JSON と JSON 取得でそのままブラウザに届くので、
 * 持ち主の id（user_id）は落として、画面に要る列だけを返す。
 */

export type DeckView = Pick<DeckWithStats, "id" | "name" | "total" | "due">;

/** セットの一覧（ID と名前だけ。文の編集でセットを選ぶのに使う） */
export type DeckOption = Pick<DeckWithStats, "id" | "name">;

export type SentenceView = Pick<
  Sentence,
  "id" | "ja" | "en" | "note" | "dueOn" | "correctCount" | "wrongCount"
>;

export type EditSentenceView = Pick<
  Sentence,
  "id" | "deckId" | "ja" | "en" | "note"
>;

export const toDeckView = ({
  id,
  name,
  total,
  due,
}: DeckWithStats): DeckView => ({
  id,
  name,
  total,
  due,
});

export const toDeckOption = ({ id, name }: DeckWithStats): DeckOption => ({
  id,
  name,
});

export const toSentenceView = ({
  id,
  ja,
  en,
  note,
  dueOn,
  correctCount,
  wrongCount,
}: Sentence): SentenceView => ({
  id,
  ja,
  en,
  note,
  dueOn,
  correctCount,
  wrongCount,
});

export const toEditSentenceView = ({
  id,
  deckId,
  ja,
  en,
  note,
}: Sentence): EditSentenceView => ({ id, deckId, ja, en, note });
