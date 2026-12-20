/**
 * 残高は月ごとに 1 件持つ。月は "2026-12" の文字列で表す（日付まで要らず、並べ替えも文字列で済むため）。
 * 「今月」だけは日本時間で決める。
 */

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isMonth(value: string): boolean {
  return MONTH.test(value);
}

/** いまの日本時間の月。Workers は UTC で動くため、そのまま Date を使うと月初の朝 9 時まで前月になる */
export function currentMonth(now: Date = new Date()): string {
  // en-CA は YYYY-MM-DD で出るので、先頭 7 文字が月になる
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .slice(0, 7);
}

const toIndex = (month: string): number => {
  const [y, m] = month.split("-").map(Number);
  return y * 12 + (m - 1);
};

const fromIndex = (index: number): string => {
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
};

/** 月を n か月ずらす */
export function shiftMonth(month: string, n: number): string {
  return fromIndex(toIndex(month) + n);
}

/** from から to まで何か月か（to が後なら正） */
export function monthsBetween(from: string, to: string): number {
  return toIndex(to) - toIndex(from);
}

/** from から to までの月（両端を含む）。from が後なら空 */
export function monthRange(from: string, to: string): string[] {
  const length = monthsBetween(from, to) + 1;
  return Array.from({ length: Math.max(0, length) }, (_, i) =>
    shiftMonth(from, i),
  );
}

/** "2026-12" -> "2026年12月" */
export function formatMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${y}年${m}月`;
}

/** グラフの目盛り用。"2026-12" -> "26/12" */
export function formatMonthShort(month: string): string {
  return `${month.slice(2, 4)}/${month.slice(5, 7)}`;
}
