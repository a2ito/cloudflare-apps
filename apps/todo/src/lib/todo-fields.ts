/**
 * 優先度と状態の定義。画面（ラベル・並び順）とサーバ（入力の検証）の両方から読むので、
 * Cloudflare の env に触れないここに置く。
 */

export const PRIORITIES = ["high", "medium", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PRIORITY_LABELS: Record<Priority, string> = {
  high: "高",
  medium: "中",
  low: "低",
};

export const STATUSES = ["todo", "doing", "done"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  todo: "未着手",
  doing: "進行中",
  done: "完了",
};

export function isPriority(value: unknown): value is Priority {
  return (PRIORITIES as readonly unknown[]).includes(value);
}

export function isStatus(value: unknown): value is Status {
  return (STATUSES as readonly unknown[]).includes(value);
}

/** 一覧の絞り込み。open は未着手と進行中（既定）、done は完了だけ、all は全部 */
export const LIST_FILTERS = ["open", "done", "all"] as const;
export type ListFilter = (typeof LIST_FILTERS)[number];

export const LIST_FILTER_LABELS: Record<ListFilter, string> = {
  open: "未完了",
  done: "完了",
  all: "すべて",
};

export function toListFilter(value: unknown): ListFilter {
  return (LIST_FILTERS as readonly unknown[]).includes(value)
    ? (value as ListFilter)
    : "open";
}

export const MAX_TITLE_LENGTH = 200;
export const MAX_BODY_LENGTH = 10_000;
export const MAX_COMMENT_LENGTH = 4_000;
