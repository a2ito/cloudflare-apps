import type { Drink } from "@/db/schema";

/**
 * 画面（ブラウザ）へ渡す記録の形。型だけを置く（サーバ側の詰め替えは src/server/views.ts）。
 * クライアントのコンポーネントから読めるよう、env にも drizzle の実体にも触れない。
 */

/** ビューアに渡す写真。URL とダウンロード名はサーバ側で作る（photoUrl は Cloudflare の env に触れるため） */
export type PhotoView = { id: number; src: string; downloadName: string };

/** 詳細と編集の画面が使う記録。記録者は名前だけ（id を含めない） */
export type DrinkView = Omit<Drink, "authorId"> & {
  authorName: string;
  ingredients: { id: number; name: string }[];
  photos: PhotoView[];
};

/** 一覧のカードに要る分だけ */
export type DrinkCardView = Pick<
  Drink,
  | "id"
  | "name"
  | "maker"
  | "category"
  | "style"
  | "year"
  | "priceMinor"
  | "priceCurrency"
  | "drunkAt"
  | "ratingOverall"
> & {
  ingredientNames: string[];
  /** 並び順の先頭の写真の URL。写真が無ければ null */
  coverSrc: string | null;
};
