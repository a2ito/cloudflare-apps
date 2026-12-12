import { z } from "zod";
import { toWallClock } from "@/lib/datetime";
import { MAX_BODY_LENGTH } from "@/lib/limits";

/**
 * 画面のフォームが送る形。ページアクションの型付けにだけ使い、値の検証は parseEntryInput が行う
 * （先頭のメッセージだけを画面に出すため）。
 * 写真（photos）は multipart で届く File の配列。写真が無いときは JSON になりキー自体が無い。
 * 形が違っても 400 にせず、readPhotoFiles が File だけを拾う。
 */
export const entryFormShape = z.object({
  happenedAt: z.string(),
  body: z.string(),
  photos: z.unknown().optional(),
});

const entrySchema = z.object({
  happenedAt: z.string(),
  body: z
    .string()
    .trim()
    .max(
      MAX_BODY_LENGTH,
      `本文は ${MAX_BODY_LENGTH.toLocaleString("ja-JP")} 文字までです`,
    ),
});

export type EntryInput = { happenedAt: string; body: string };

export type ParseResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

/** 日記の入力を検証し、失敗時は先頭のメッセージを返す */
export function parseEntryInput(raw: unknown): ParseResult<EntryInput> {
  const parsed = entrySchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: first ? first.message : "入力内容が不正です" };
  }
  const happenedAt = toWallClock(parsed.data.happenedAt);
  if (!happenedAt) return { ok: false, error: "日時の形式が不正です" };
  return { ok: true, data: { happenedAt, body: parsed.data.body } };
}

/** フォームの photos から File だけを取り出す（File が 1 つだけでも配列でも受ける） */
export function readPhotoFiles(raw: unknown): File[] {
  const values = Array.isArray(raw) ? raw : [raw];
  return values.filter((value): value is File => value instanceof File);
}

const idSchema = z.coerce.number().int().positive();

/** URL や本文の ID（日記・写真）。不正なら null */
export function parseId(raw: unknown): number | null {
  const id = idSchema.safeParse(raw);
  return id.success ? id.data : null;
}

/** 本文 `{ id }` の ID（写真の削除）。不正なら null */
export function parseBodyId(raw: unknown): number | null {
  return parseId(
    typeof raw === "object" && raw !== null
      ? (raw as { id?: unknown }).id
      : undefined,
  );
}
