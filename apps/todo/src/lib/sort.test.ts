import { describe, expect, it } from "vitest";
import { sortTodos } from "./sort";

const t = (
  id: number,
  overrides: Partial<{
    status: string;
    priority: string;
    dueOn: string | null;
    completedAt: string | null;
  }> = {},
) => ({
  id,
  status: "todo",
  priority: "medium",
  dueOn: null,
  completedAt: null,
  ...overrides,
});

const ids = (items: { id: number }[]) => items.map((i) => i.id);

describe("sortTodos", () => {
  it("進行中 → 未着手 → 完了の順", () => {
    expect(
      ids(
        sortTodos([
          t(1, { status: "done", completedAt: "x" }),
          t(2),
          t(3, { status: "doing" }),
        ]),
      ),
    ).toEqual([3, 2, 1]);
  });

  it("締切の近い順で、締切なしは後ろ", () => {
    expect(
      ids(
        sortTodos([
          t(1),
          t(2, { dueOn: "2026-12-20" }),
          t(3, { dueOn: "2026-12-14" }),
        ]),
      ),
    ).toEqual([3, 2, 1]);
  });

  it("締切が同じなら優先度の高い順、それも同じなら新しい順", () => {
    expect(
      ids(
        sortTodos([
          t(1, { priority: "low" }),
          t(2, { priority: "high" }),
          t(3),
          t(4),
        ]),
      ),
    ).toEqual([2, 4, 3, 1]);
  });

  it("完了は完了にした新しい順", () => {
    expect(
      ids(
        sortTodos([
          t(1, { status: "done", completedAt: "2026-12-01T00:00:00Z" }),
          t(2, { status: "done", completedAt: "2026-12-10T00:00:00Z" }),
        ]),
      ),
    ).toEqual([2, 1]);
  });

  it("元の配列は並べ替えない", () => {
    const items = [t(1), t(2)];
    sortTodos(items);
    expect(ids(items)).toEqual([1, 2]);
  });
});
