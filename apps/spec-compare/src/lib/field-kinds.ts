/**
 * スペック項目の値の型と、良し悪しの向き。DB のスキーマ（src/db/schema.ts）と画面（フォーム）が共有する。
 * 画面（.tsx）から src/db を辿るとドライバがブラウザ用のバンドルに混ざるので、定数はここに置く。
 */

/**
 * スペック項目の値の型。
 * number は数値で大小を比べる。bool は「あり / なし」で、あり = 1 として数値と同じ列に持つ。
 * text は型番や CPU 名など、大小を決められないもの
 */
export const FIELD_KINDS = ["number", "text", "bool"] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];

/** どちらの値が良いか。none は比べない（色や型番など） */
export const BETTER = ["higher", "lower", "none"] as const;
export type Better = (typeof BETTER)[number];
