/**
 * 締切は "2026-09-25" の文字列で持つ。時刻までは要らず、日付があれば足りるため。
 * タイムゾーン変換はしない。「今日」だけは日本時間で決める。
 */

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** <input type="date"> の値として妥当か */
export function isDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  // 2 月 30 日のような存在しない日付を弾く
  const probe = new Date(Date.UTC(y, m - 1, d));
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === m - 1 &&
    probe.getUTCDate() === d
  );
}

/** いまの日本時間の日付。Workers は UTC で動くため、そのまま Date を使うと朝 9 時まで前日になる */
export function today(now: Date = new Date()): string {
  // en-CA は YYYY-MM-DD で出るので <input type="date"> にそのまま渡せる
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** 日付を days 日ずらす。月末・年末・うるう年をまたいでも崩れないよう UTC の暦で計算する */
export function shiftDate(value: string, days: number): string {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** "2026-09-25" -> "9/25（金）" */
export function formatDay(value: string): string {
  const [y, m, d] = value.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}/${d}（${weekday}）`;
}

/** 締切と今日の関係。一覧で色を変えるのに使う */
export type DueState = "overdue" | "today" | "soon" | "later";

/** 3 日以内は「近い」として目立たせる */
const SOON_DAYS = 3;

export function dueState(dueOn: string, todayStr: string): DueState {
  if (dueOn < todayStr) return "overdue";
  if (dueOn === todayStr) return "today";
  return dueOn <= shiftDate(todayStr, SOON_DAYS) ? "soon" : "later";
}

/** 締切の表示。今日・明日・昨日は言葉にし、年が違えば年も付ける */
export function formatDue(dueOn: string, todayStr: string): string {
  if (dueOn === todayStr) return "今日";
  if (dueOn === shiftDate(todayStr, 1)) return "明日";
  if (dueOn === shiftDate(todayStr, -1)) return "昨日";
  const day = formatDay(dueOn);
  return dueOn.slice(0, 4) === todayStr.slice(0, 4)
    ? day
    : `${dueOn.slice(0, 4)}/${day}`;
}

/**
 * D1 の時刻（UTC の ISO 文字列）を日本時間の "2026/9/25 13:05" にする。
 * サーバで整えてから渡す（ブラウザのタイムゾーンで描くと SSR とハイドレーションでずれるため）。
 */
export function formatDateTime(iso: string): string {
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}/${get("month")}/${get("day")} ${get("hour")}:${get("minute")}`;
}
