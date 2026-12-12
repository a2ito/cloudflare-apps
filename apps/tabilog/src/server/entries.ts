import type { Db } from "@/db";
import {
  addPhotos,
  createEntry,
  deleteEntry,
  deletePhoto,
  getEntry,
  getPhoto,
  getTrip,
  listEntryPhotoKeys,
  setCoverPhoto,
  updateEntry,
} from "@/db/queries";
import { toWallClock } from "@/lib/datetime";
import { entrySchema } from "@/lib/entry-input";
import { parseInput } from "@/lib/form";
import { MAP_URL_EXAMPLE, normalizeMapUrl } from "@/lib/map-url";
import {
  DEFAULT_CURRENCY,
  normalizeCurrency,
  parseAmountToMinor,
} from "@/lib/money";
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
export async function saveEntry(
  db: Db,
  userId: number,
  tripId: number,
  existingId: number | null,
  raw: unknown,
  photoFiles: readonly File[],
): Promise<Result<{ id: number }>> {
  const parsed = parseInput(entrySchema, raw);
  if (!parsed.ok) return parsed;
  const {
    amount,
    amountCurrency,
    areaId,
    rating,
    happenedAt,
    mapUrl,
    ...rest
  } = parsed.data;

  const wallClock = toWallClock(happenedAt);
  if (!wallClock) return { ok: false, error: "日時の形式が不正です" };

  // リンクとして出すので、Google マップの URL 以外は入れさせない
  let normalizedMapUrl: string | undefined;
  if (mapUrl !== undefined) {
    const normalized = normalizeMapUrl(mapUrl);
    if (!normalized)
      return {
        ok: false,
        error: `Google マップの URL を貼ってください（例: ${MAP_URL_EXAMPLE}）`,
      };
    normalizedMapUrl = normalized;
  }

  const trip = await getTrip(db, tripId);
  if (!trip) return { ok: false, error: "旅行が見つかりません" };

  // 現地で払ったか日本円で払ったかは記録ごとに変わるので、入力通貨も一緒に残す。
  // 円はどの旅行でも使えるが、現地通貨は旅行に登録されたものだけ
  const currency = normalizeCurrency(amountCurrency);
  if (
    currency !== DEFAULT_CURRENCY &&
    !trip.currencies.some((c) => c.code === currency)
  ) {
    return { ok: false, error: "この旅行で使えない通貨です" };
  }

  let amountMinor: number | undefined;
  if (amount !== undefined) {
    const minor = parseAmountToMinor(amount, currency);
    if (minor === null)
      return { ok: false, error: "金額は 0 以上の数値で入力してください" };
    amountMinor = minor;
  }

  // 他の旅行のエリアを指されないよう、この旅行のものか確かめる
  if (areaId !== 0 && !trip.areas.some((a) => a.id === areaId)) {
    return { ok: false, error: "この旅行にないエリアです" };
  }

  // 何も選ばずに送られた空のファイルは写真として扱わない
  const files = nonEmptyFiles(photoFiles);
  // 記録を書き込む前に写真を確かめる。写真で失敗したのに記録だけ保存されると、
  // 送り直したときに同じ記録が 2 件になる
  const photoError = validatePhotos(files);
  if (photoError) return { ok: false, error: photoError };

  const input = {
    ...rest,
    areaId: areaId === 0 ? undefined : areaId,
    mapUrl: normalizedMapUrl,
    amountMinor,
    amountCurrency: amountMinor === undefined ? undefined : currency,
    rating: rating === 0 ? undefined : rating,
    happenedAt: wallClock,
  };

  try {
    let entryId: number;
    if (existingId !== null) {
      const existing = await getEntry(db, existingId);
      if (!existing || existing.tripId !== tripId)
        return { ok: false, error: "記録が見つかりません" };
      await updateEntry(db, existingId, input);
      entryId = existingId;
    } else {
      entryId = (await createEntry(db, tripId, input, userId)).id;
    }
    const stored = await storePhotos(files, tripId);
    if (stored.length > 0) await addPhotos(db, entryId, stored);
    return { ok: true, data: { id: entryId } };
  } catch (e) {
    console.error("記録の保存に失敗しました", e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "保存に失敗しました",
    };
  }
}

/**
 * 記録と、R2 に置いた写真の実体を消す。
 * 記録が無い、または別の旅行の記録なら何もせず false を返す。
 */
export async function removeEntry(
  db: Db,
  tripId: number,
  entryId: number,
): Promise<boolean> {
  const entry = await getEntry(db, entryId);
  if (!entry || entry.tripId !== tripId) return false;
  const keys = await listEntryPhotoKeys(db, entryId);
  await deleteEntry(db, entryId);
  // 外部キーの cascade では R2 の実体は消えないので、ここでまとめて消す
  await deletePhotos(keys);
  return true;
}

/**
 * 一覧に出すサムネイルを、この写真に差し替える。
 * 写真が無い、または別の記録の写真なら何もしない。
 */
export async function makeCover(
  db: Db,
  entryId: number,
  photoId: number,
): Promise<void> {
  const photo = await getPhoto(db, photoId);
  if (!photo || photo.entryId !== entryId) return;
  await setCoverPhoto(db, photo.id);
}

/** 写真を 1 枚だけ消す（行と R2 の実体）。写真が無い、または別の記録の写真なら何もしない */
export async function removePhoto(
  db: Db,
  entryId: number,
  photoId: number,
): Promise<void> {
  const photo = await getPhoto(db, photoId);
  if (!photo || photo.entryId !== entryId) return;
  await deletePhoto(db, photo.id);
  await deletePhotos([photo.key]);
}
