import type { Priority, Status } from "@/lib/todo-fields";

type Sortable = {
  id: number;
  status: Status | string;
  priority: Priority | string;
  dueOn: string | null;
  completedAt: string | null;
};

const STATUS_ORDER: Record<string, number> = { doing: 0, todo: 1, done: 2 };
const PRIORITY_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };

/**
 * 一覧の並び。
 * - 未完了: 進行中 → 未着手、その中で締切の近い順（締切なしは後ろ）→ 優先度の高い順 → 新しい順
 * - 完了: 完了にした新しい順（最近片付けたものを見返すため）
 * 同じ条件なら新しく作ったものを上にする。
 */
export function sortTodos<T extends Sortable>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const status =
      (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
    if (status !== 0) return status;
    if (a.status === "done")
      return (
        (b.completedAt ?? "").localeCompare(a.completedAt ?? "") || b.id - a.id
      );
    if (a.dueOn !== b.dueOn) {
      if (a.dueOn === null) return 1;
      if (b.dueOn === null) return -1;
      return a.dueOn.localeCompare(b.dueOn);
    }
    const priority =
      (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
    return priority !== 0 ? priority : b.id - a.id;
  });
}
