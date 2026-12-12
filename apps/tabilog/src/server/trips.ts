import type { Db } from "@/db";
import {
  createTrip,
  deleteTrip,
  getTrip,
  listTripPhotoKeys,
  updateTrip,
} from "@/db/queries";
import { deletePhotos } from "@/lib/photos";
import { parseTripInput } from "@/lib/trip-input";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * 旅行の保存。新規は existingId を null にする。成功したら旅行の ID を返す。
 * 失敗は、画面にそのまま出す文言で返す（アクションが 422 にする）。
 */
export async function saveTrip(
  db: Db,
  userId: number,
  existingId: number | null,
  raw: unknown,
): Promise<Result<{ id: number }>> {
  const parsed = parseTripInput(raw);
  if (!parsed.ok) return parsed;

  if (existingId !== null) {
    if (!(await getTrip(db, existingId)))
      return { ok: false, error: "旅行が見つかりません" };
    await updateTrip(db, existingId, parsed.data);
    return { ok: true, data: { id: existingId } };
  }
  const created = await createTrip(db, parsed.data, userId);
  return { ok: true, data: { id: created.id } };
}

/** 旅行と、R2 に置いた写真の実体を消す。旅行が無ければ何もせず false を返す */
export async function removeTrip(db: Db, id: number): Promise<boolean> {
  if (!(await getTrip(db, id))) return false;
  // R2 の実体は外部キーの cascade では消えないので、先にキーを集めて削除する
  const keys = await listTripPhotoKeys(db, id);
  await deleteTrip(db, id);
  await deletePhotos(keys);
  return true;
}
