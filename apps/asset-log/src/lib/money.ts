/**
 * 金額は円の整数で持つ（小数の誤差を避けるため。外貨は扱わない）。
 * 負債（ローン）も残っている額を正の数で持ち、純資産を出すときに引く。
 */

/** 1 口座の金額の上限（1 兆円）。桁の打ち間違いを弾くのと、合計しても安全な整数に収めるため */
export const MAX_AMOUNT = 1_000_000_000_000;

export type ParsedYen =
  { ok: true; value: number | null } | { ok: false; error: string };

/**
 * 入力欄の文字列を円の整数にする。空は null（入れていない）。
 * 証券会社の画面からの貼り付けを想定し、桁区切り・円記号・空白・全角数字を受け付ける。
 */
export function parseYen(raw: string): ParsedYen {
  const normalized = raw
    .replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
    .replace(/[－−‐]/g, "-")
    .replace(/[,，\s円¥￥]/g, "");
  if (normalized === "") return { ok: true, value: null };
  if (!/^-?\d+$/.test(normalized))
    return { ok: false, error: "金額は円の整数で入力してください" };
  const value = Number(normalized);
  if (!Number.isSafeInteger(value) || Math.abs(value) > MAX_AMOUNT)
    return { ok: false, error: "金額が大きすぎます" };
  return { ok: true, value };
}

const yen = new Intl.NumberFormat("ja-JP");

/** 12345 -> "¥12,345"、-12345 -> "-¥12,345" */
export function formatYen(value: number): string {
  return `${value < 0 ? "-" : ""}¥${yen.format(Math.abs(value))}`;
}

/** 増減の表示。0 は "±¥0" */
export function formatSignedYen(value: number): string {
  if (value === 0) return "±¥0";
  return `${value > 0 ? "+" : "-"}¥${yen.format(Math.abs(value))}`;
}

/** 入力欄の初期値。桁区切りを付けて読みやすくする（parseYen が受け付ける形） */
export function formatYenInput(value: number | null): string {
  return value === null ? "" : yen.format(value);
}

/** グラフの目盛り用の短い表示。"1,234万"、"1.2億" */
export function formatCompactYen(value: number): string {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs >= 100_000_000)
    return `${sign}${Number((abs / 100_000_000).toFixed(2))}億`;
  if (abs >= 10_000) return `${sign}${yen.format(Math.round(abs / 10_000))}万`;
  return `${sign}${yen.format(abs)}`;
}

/** 割合の表示（含み益率・配分）。小数 1 桁 */
export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

export function formatSignedPercent(ratio: number): string {
  const text = formatPercent(Math.abs(ratio));
  if (ratio === 0) return text;
  return `${ratio > 0 ? "+" : "-"}${text}`;
}
