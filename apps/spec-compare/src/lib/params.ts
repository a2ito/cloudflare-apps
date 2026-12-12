/** URL の [id] などを正の整数として読む。読めなければ null */
export function parseId(value: string | string[] | undefined): number | null {
  if (typeof value !== "string") return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** 検索パラメータ。同じキーが 1 つなら文字列、複数なら配列（Next.js の searchParams と同じ形） */
export type SearchRecord = Record<string, string | string[]>;

/** URL の検索パラメータを、比較の条件を読む関数（parseCompareQuery など）が受ける形にする */
export function searchRecord(search: URLSearchParams): SearchRecord {
  const record: SearchRecord = {};
  for (const key of new Set(search.keys())) {
    const values = search.getAll(key);
    record[key] = values.length === 1 ? (values[0] ?? "") : values;
  }
  return record;
}
