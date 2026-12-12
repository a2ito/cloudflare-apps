import type { DrinkWithMeta } from "@/db/queries";
import type { Drink } from "@/db/schema";
import type { DrinkCardView, DrinkView } from "@/lib/drink-view";
import { photoFileName } from "@/lib/photo-name";
import { photoUrl } from "@/lib/photos";

/**
 * drizzle の行を、画面（ブラウザ）へ渡す形（src/lib/drink-view.ts）に詰め替える。
 * 行をそのまま返すと、記録者の id（authorId）などの内部の列が SSR の埋め込み JSON と
 * JSON 取得でブラウザに渡る。
 */

/** 行から authorId だけを外す */
function withoutAuthorId(drink: Drink): Omit<Drink, "authorId"> {
  return Object.fromEntries(
    Object.entries(drink).filter(([key]) => key !== "authorId"),
  ) as Omit<Drink, "authorId">;
}

export function toDrinkView(
  drink: DrinkWithMeta,
  photoBase: string | undefined,
): DrinkView {
  const { author, ingredients, photos, ...columns } = drink;
  return {
    ...withoutAuthorId(columns),
    authorName: author.name ?? author.email,
    ingredients: ingredients.map(({ id, name }) => ({ id, name })),
    photos: photos.map((photo, index) => ({
      id: photo.id,
      src: photoUrl(photoBase, photo.key),
      downloadName: photoFileName(drink.name, index, photo.contentType),
    })),
  };
}

export function toDrinkCardView(
  drink: DrinkWithMeta,
  photoBase: string | undefined,
): DrinkCardView {
  // 並び順の先頭がサムネイル（詳細画面から差し替えられる）
  const cover = drink.photos[0];
  return {
    id: drink.id,
    name: drink.name,
    maker: drink.maker,
    category: drink.category,
    style: drink.style,
    year: drink.year,
    priceMinor: drink.priceMinor,
    priceCurrency: drink.priceCurrency,
    drunkAt: drink.drunkAt,
    ratingOverall: drink.ratingOverall,
    ingredientNames: drink.ingredients.map((i) => i.name),
    coverSrc: cover ? photoUrl(photoBase, cover.key) : null,
  };
}
