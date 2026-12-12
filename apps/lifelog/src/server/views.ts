import type { EntryWithPhotos } from "@/db/queries";
import { photoFileName } from "@/lib/photo-name";
import { photoUrl } from "@/lib/photos";

/*
 * loader の戻り値は SSR の埋め込み JSON と JSON 取得でブラウザに渡る。
 * drizzle の行をそのまま返すと持ち主の id（user_id）まで載るので、画面に要る列だけを選んで返す。
 */

/** 一覧のカードに要るもの */
export type EntryCardView = {
  id: number;
  happenedAt: string;
  body: string;
  photos: { id: number; src: string }[];
};

export function toCardView(entry: EntryWithPhotos): EntryCardView {
  return {
    id: entry.id,
    happenedAt: entry.happenedAt,
    body: entry.body,
    photos: entry.photos.map((p) => ({ id: p.id, src: photoUrl(p.key) })),
  };
}

/** 詳細画面の写真。ダウンロード名は日時から付ける（"2026-09-25-1230-1.jpg"） */
export type EntryDetailView = {
  id: number;
  happenedAt: string;
  body: string;
  photos: { id: number; src: string; downloadName: string }[];
};

export function toDetailView(entry: EntryWithPhotos): EntryDetailView {
  const title = entry.happenedAt.replace("T", "-").replace(":", "");
  return {
    id: entry.id,
    happenedAt: entry.happenedAt,
    body: entry.body,
    photos: entry.photos.map((p, i) => ({
      id: p.id,
      src: photoUrl(p.key),
      downloadName: photoFileName(title, i, p.contentType),
    })),
  };
}
