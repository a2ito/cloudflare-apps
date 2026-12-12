import { z } from "zod";
import { MAX_DECK_NAME, MAX_NOTE, MAX_SENTENCE } from "@/lib/limits";
import { idSchema } from "@/lib/form";

/**
 * 画面のフォームが送る本文の検証。誤りは先頭のメッセージだけを 422 で返し、画面がそのまま出す。
 * 画面の欄はすべて文字列で持つので、数は coerce で読む。
 */

const nameSchema = z
  .string()
  .trim()
  .min(1, "セット名を入力してください")
  .max(MAX_DECK_NAME, `セット名は ${MAX_DECK_NAME} 文字までです`);

export const deckSchema = z.object({ name: nameSchema });

export const sentenceSchema = z.object({
  deckId: idSchema,
  ja: z
    .string()
    .trim()
    .min(1, "日本文を入力してください")
    .max(MAX_SENTENCE, `日本文は ${MAX_SENTENCE} 文字までです`),
  en: z
    .string()
    .trim()
    .min(1, "英文を入力してください")
    .max(MAX_SENTENCE, `英文は ${MAX_SENTENCE} 文字までです`),
  note: z
    .string()
    .trim()
    .max(MAX_NOTE, `メモは ${MAX_NOTE} 文字までです`)
    .transform((s) => (s === "" ? null : s))
    .optional(),
});

export const bulkSchema = z.object({ text: z.string() });

/** 練習画面が送る形。型が違うものは受け付けない（coerce しない） */
export const reviewSchema = z.object({
  id: z.number().int().positive(),
  correct: z.boolean(),
});

/**
 * ページアクションの型付けにだけ使う本文の形（検証は上のスキーマが行う）。
 * 欄はすべて文字列。ID は URL のパラメータか本文の id で受ける。
 */
export const deckFormShape = z.object({ name: z.string() });
/** セットの画面の「文を登録」。セットは URL のパラメータで決まる */
export const newSentenceFormShape = z.object({
  ja: z.string(),
  en: z.string(),
  note: z.string(),
});
/** 文の編集。セットは移せるので本文で受ける。文は URL のパラメータで決まる */
export const sentenceFormShape = newSentenceFormShape.extend({
  deckId: z.string(),
});
export const bulkFormShape = z.object({ text: z.string() });
export const idBodyShape = z.object({ id: z.union([z.string(), z.number()]) });
export const reviewBodyShape = z.object({
  id: z.unknown(),
  correct: z.unknown(),
});
