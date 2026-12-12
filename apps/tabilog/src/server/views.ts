import type {
  CommentWithAuthor,
  EntryWithMeta,
  TripSummary,
  TripWithCurrencies,
} from "@/db/queries";
import { photoFileName } from "@/lib/photo-name";
import { photoUrl } from "@/lib/photos";
import type {
  CommentView,
  EntryCardView,
  EntryView,
  TripCardView,
  TripView,
} from "@/lib/trip-view";

/**
 * drizzle の行を、画面（ブラウザ）へ渡す形（src/lib/trip-view.ts）に詰め替える。
 * 行をそのまま返すと、作成者の id（created_by / author_id）などの内部の列が
 * SSR の埋め込み JSON と JSON 取得でブラウザに渡る。
 */

export function toTripCardView(trip: TripSummary): TripCardView {
  return {
    id: trip.id,
    name: trip.name,
    startDate: trip.startDate,
    endDate: trip.endDate,
    entryCount: trip.entryCount,
    amounts: trip.amounts,
    currencies: trip.currencies.map(({ code, rateToJpy }) => ({
      code,
      rateToJpy,
    })),
  };
}

export function toTripView(trip: TripWithCurrencies): TripView {
  return {
    id: trip.id,
    name: trip.name,
    startDate: trip.startDate,
    endDate: trip.endDate,
    note: trip.note,
    currencies: trip.currencies.map(({ code, rateToJpy }) => ({
      code,
      rateToJpy,
    })),
    areas: trip.areas.map(({ id, name }) => ({ id, name })),
  };
}

export function toEntryCardView(
  entry: EntryWithMeta,
  photoBase: string | undefined,
): EntryCardView {
  // 並び順の先頭がサムネイル（詳細画面から差し替えられる）
  const cover = entry.photos[0];
  return {
    id: entry.id,
    kind: entry.kind,
    title: entry.title,
    place: entry.place,
    areaId: entry.areaId,
    happenedAt: entry.happenedAt,
    rating: entry.rating,
    commentCount: entry.commentCount,
    amountMinor: entry.amountMinor,
    amountCurrency: entry.amountCurrency,
    coverSrc: cover ? photoUrl(photoBase, cover.key) : null,
  };
}

export function toEntryView(
  entry: EntryWithMeta,
  photoBase: string | undefined,
): EntryView {
  return {
    id: entry.id,
    tripId: entry.tripId,
    kind: entry.kind,
    title: entry.title,
    place: entry.place,
    mapUrl: entry.mapUrl,
    areaId: entry.areaId,
    amountMinor: entry.amountMinor,
    amountCurrency: entry.amountCurrency,
    rating: entry.rating,
    note: entry.note,
    happenedAt: entry.happenedAt,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    authorName: entry.author.name ?? entry.author.email,
    photos: entry.photos.map((photo, index) => ({
      id: photo.id,
      src: photoUrl(photoBase, photo.key),
      downloadName: photoFileName(entry.title, index, photo.contentType),
    })),
  };
}

export function toCommentView(
  comment: CommentWithAuthor,
  currentUserId: number,
): CommentView {
  return {
    id: comment.id,
    parentId: comment.parentId,
    body: comment.body,
    createdAt: comment.createdAt,
    authorName: comment.author.name ?? comment.author.email,
    authorImage: comment.author.image,
    isMine: comment.authorId === currentUserId,
  };
}
