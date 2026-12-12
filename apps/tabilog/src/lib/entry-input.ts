import { z } from "zod";
import { ENTRY_KINDS } from "@/lib/entry-kinds";
import { optionalText } from "@/lib/form";
import { DEFAULT_CURRENCY } from "@/lib/money";

/**
 * 画面のフォームが送る形。ページアクションの型付けにだけ使い、値の検証は saveEntry
 * （src/server/entries.ts）が行う（先頭のメッセージだけを画面に出すため）。画面は欄をすべて文字列で送る。
 * 写真（photos）は multipart で届く File の配列。写真が無いときは JSON になりキー自体が無い。
 * 形が違っても 400 にせず、readPhotoFiles が File だけを拾う。
 */
export const entryFormShape = z.object({
  kind: z.string(),
  title: z.string(),
  areaId: z.string(),
  place: z.string(),
  mapUrl: z.string(),
  amount: z.string(),
  amountCurrency: z.string(),
  happenedAt: z.string(),
  rating: z.string(),
  note: z.string(),
  photos: z.unknown().optional(),
});

export const entrySchema = z.object({
  kind: z.enum(ENTRY_KINDS),
  title: z
    .string()
    .trim()
    .min(1, "何を食べた・買ったかを入力してください")
    .max(200, "タイトルが長すぎます"),
  place: optionalText(200),
  /** Google マップの URL（任意）。形は後段で検証する */
  mapUrl: optionalText(2000),
  /** 通貨ごとの桁数が要るので、ここでは文字列のまま受けて後段で最小単位に直す */
  amount: optionalText(30),
  /** 金額をどの通貨で入力したか。旅行に登録された通貨か円のみ受け付ける */
  amountCurrency: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z
      .string()
      .trim()
      .regex(/^[A-Za-z]{3}$/, "通貨コードは 3 文字で入力してください")
      .default(DEFAULT_CURRENCY),
  ),
  /** どのエリアの記録か。0 または空は「指定しない」 */
  areaId: z.coerce.number().int().min(0).default(0),
  /** 0 は「未評価」 */
  rating: z.coerce.number().int().min(0).max(5).default(0),
  note: optionalText(2000),
  happenedAt: z.string().trim().min(1, "日時を入力してください"),
});

/** フォームの photos から File だけを取り出す（File が 1 つだけでも配列でも受ける） */
export function readPhotoFiles(raw: unknown): File[] {
  const values = Array.isArray(raw) ? raw : [raw];
  return values.filter((value): value is File => value instanceof File);
}
