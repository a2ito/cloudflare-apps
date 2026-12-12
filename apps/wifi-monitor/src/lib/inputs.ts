import { z } from "zod";
import { MAX_DEVICE_NAME_LENGTH, MAX_NETWORK_NAME_LENGTH } from "./limits";

export type ParseResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

const deviceNameSchema = z
  .string()
  .trim()
  .min(1, "端末名を入力してください")
  .max(
    MAX_DEVICE_NAME_LENGTH,
    `端末名は ${MAX_DEVICE_NAME_LENGTH} 文字以内で入力してください`,
  );

const networkNameSchema = z
  .string()
  .trim()
  .min(1, "名前を入力してください")
  .max(
    MAX_NETWORK_NAME_LENGTH,
    `名前は ${MAX_NETWORK_NAME_LENGTH} 文字以内で入力してください`,
  );

/** 本文のオブジェクトから 1 つの項目を取り出す。オブジェクトでなければ undefined */
function field(raw: unknown, key: string): unknown {
  return typeof raw === "object" && raw !== null
    ? (raw as Record<string, unknown>)[key]
    : undefined;
}

function parseField(
  schema: z.ZodType<string>,
  raw: unknown,
  key: string,
  invalid: string,
): ParseResult<string> {
  const result = schema.safeParse(field(raw, key) ?? "");
  if (result.success) return { ok: true, data: result.data };
  // 画面には先頭のメッセージだけを出す
  return { ok: false, error: result.error.issues[0]?.message ?? invalid };
}

/**
 * 画面のフォームが送る形（ネットワーク名の変更）。ページアクションの型付けにだけ使い、
 * 値の検証は parseNetworkName が行う（先頭のメッセージだけを画面に出すため）。
 */
export const networkFormShape = z.object({ name: z.string() });

/** 端末の登録の入力（{ name }）。失敗時は画面に出す先頭のメッセージを返す */
export function parseDeviceName(raw: unknown): ParseResult<string> {
  return parseField(deviceNameSchema, raw, "name", "端末名が不正です");
}

/** ネットワークの名前の変更の入力（{ name }） */
export function parseNetworkName(raw: unknown): ParseResult<string> {
  return parseField(networkNameSchema, raw, "name", "入力が不正です");
}

const idSchema = z.coerce.number().int().positive();

/** URL の ID（/devices/[id] など）。不正なら null */
export function parseId(raw: unknown): number | null {
  const id = idSchema.safeParse(raw);
  return id.success ? id.data : null;
}
