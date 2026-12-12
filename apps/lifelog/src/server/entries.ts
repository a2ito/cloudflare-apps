import type { Db } from "@/db";
import {
  addPhotos,
  createEntry,
  deleteEntry,
  deletePhotoRow,
  getEntry,
  getOwnedPhoto,
  updateEntry,
} from "@/db/queries";
import { parseEntryInput, type ParseResult } from "@/lib/entry-input";
import {
  deletePhotos,
  nonEmptyFiles,
  storePhotos,
  validatePhotos,
} from "@/lib/photos";

/**
 * 日記の保存。新規は existingId を null にする。成功したら日記の ID を返す。
 * 失敗は、画面にそのまま出す文言で返す（アクションが 422 にする）。
 *
 * 日記は持ち主でしか触れない（queries.ts が user_id で絞る）。
 */
export async function saveEntry(
  db: Db,
  userId: number,
  existingId: number | null,
  raw: unknown,
  photoFiles: readonly File[],
): Promise<ParseResult<{ id: number }>> {
  const parsed = parseEntryInput(raw);
  if (!parsed.ok) return parsed;
  const input = parsed.data;

  // 何も選ばずに送られた空のファイルは写真として扱わない
  const files = nonEmptyFiles(photoFiles);

  const existing =
    existingId === null ? null : await getEntry(db, userId, existingId);
  if (existingId !== null && !existing)
    return { ok: false, error: "日記が見つかりません" };

  // 写真だけの日もあるので、本文か写真のどちらかがあればよい
  const photoCount = (existing?.photos.length ?? 0) + files.length;
  if (input.body === "" && photoCount === 0)
    return { ok: false, error: "本文か写真のどちらかを入れてください" };

  // 日記を書き込む前に写真を確かめる。写真で失敗したのに本文だけ保存されると、
  // 送り直したときに同じ日記が 2 件になる
  const photoError = validatePhotos(files, existing?.photos.length ?? 0);
  if (photoError) return { ok: false, error: photoError };

  try {
    let entryId: number;
    if (existing) {
      await updateEntry(db, userId, existing.id, input);
      entryId = existing.id;
    } else {
      entryId = (await createEntry(db, userId, input)).id;
    }
    const stored = await storePhotos(files, entryId);
    await addPhotos(db, entryId, stored);
    return { ok: true, data: { id: entryId } };
  } catch (e) {
    console.error("日記の保存に失敗しました", e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "保存に失敗しました",
    };
  }
}

/** 日記と、R2 に置いた写真の実体を消す。持ち主の日記でなければ何もしない */
export async function removeEntry(
  db: Db,
  userId: number,
  id: number,
): Promise<void> {
  const keys = await deleteEntry(db, userId, id);
  // 外部キーの cascade では R2 の実体は消えないので、ここでまとめて消す
  if (keys) await deletePhotos(keys);
}

/** 写真を 1 枚だけ消す（行と R2 の実体）。持ち主の写真でなければ何もしない */
export async function removePhoto(
  db: Db,
  userId: number,
  id: number,
): Promise<void> {
  const photo = await getOwnedPhoto(db, userId, id);
  if (!photo) return;
  await deletePhotoRow(db, photo.id);
  await deletePhotos([photo.key]);
}
