import type { Db } from "@/db";
import {
  addPhotos,
  createDrink,
  deleteDrink,
  deletePhoto,
  getDrink,
  getPhoto,
  listDrinkPhotoKeys,
  setCoverPhoto,
  updateDrink,
} from "@/db/queries";
import { parseDrinkInput } from "@/lib/drink-input";
import {
  deletePhotos,
  nonEmptyFiles,
  storePhotos,
  validatePhotos,
} from "@/lib/photos";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * 記録の保存。新規は existingId を null にする。成功したら記録の ID を返す。
 * 失敗は、画面にそのまま出す文言で返す（アクションが 422 にする）。
 */
export async function saveDrink(
  db: Db,
  userId: number,
  existingId: number | null,
  raw: unknown,
  photoFiles: readonly File[],
): Promise<Result<{ id: number }>> {
  const parsed = parseDrinkInput(raw);
  if (!parsed.ok) return parsed;
  const input = parsed.data;

  // 何も選ばずに送られた空のファイルは写真として扱わない
  const files = nonEmptyFiles(photoFiles);
  // 記録を書き込む前に写真を確かめる。写真で失敗したのに記録だけ保存されると、
  // 送り直したときに同じ記録が 2 件になる
  const photoError = validatePhotos(files);
  if (photoError) return { ok: false, error: photoError };

  try {
    let drinkId: number;
    if (existingId !== null) {
      if (!(await getDrink(db, existingId)))
        return { ok: false, error: "記録が見つかりません" };
      await updateDrink(db, existingId, input);
      drinkId = existingId;
    } else {
      drinkId = (await createDrink(db, input, userId)).id;
    }
    const stored = await storePhotos(files, drinkId);
    if (stored.length > 0) await addPhotos(db, drinkId, stored);
    return { ok: true, data: { id: drinkId } };
  } catch (e) {
    console.error("記録の保存に失敗しました", e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "保存に失敗しました",
    };
  }
}

/** 記録と、R2 に置いた写真の実体を消す */
export async function removeDrink(db: Db, id: number): Promise<void> {
  const keys = await listDrinkPhotoKeys(db, id);
  await deleteDrink(db, id);
  // 外部キーの cascade では R2 の実体は消えないので、ここでまとめて消す
  await deletePhotos(keys);
}

/**
 * 一覧に出すサムネイルを、この写真に差し替える。
 * 写真が無い、または別の記録の写真なら何もしない。
 */
export async function makeCover(
  db: Db,
  drinkId: number,
  photoId: number,
): Promise<void> {
  const photo = await getPhoto(db, photoId);
  if (!photo || photo.drinkId !== drinkId) return;
  await setCoverPhoto(db, photo.id);
}

/** 写真を 1 枚だけ消す（行と R2 の実体）。写真が無い、または別の記録の写真なら何もしない */
export async function removePhoto(
  db: Db,
  drinkId: number,
  photoId: number,
): Promise<void> {
  const photo = await getPhoto(db, photoId);
  if (!photo || photo.drinkId !== drinkId) return;
  await deletePhoto(db, photo.id);
  await deletePhotos([photo.key]);
}
