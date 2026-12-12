import { describe, expect, it } from "vitest";
import { pendingSkeleton, skeletonKind } from "./loading-view";

describe("skeletonKind", () => {
  it.each([
    ["/", "list"],
    ["/guide", "guide"],
    ["/drinks/new", "form"],
    ["/drinks/12/edit", "form"],
    ["/drinks/12", "detail"],
  ] as const)("%s は %s の骨組み", (path, kind) =>
    expect(skeletonKind(path)).toBe(kind),
  );

  // 遷移の待ちが起きないページ（ログインなど）と、画面でないパスには出さない
  it.each(["/login", "/offline", "/drinks", "/drinks/12/x", "/api/photos/a"])(
    "%s は骨組みを持たない",
    (path) => expect(skeletonKind(path)).toBeNull(),
  );
});

describe("pendingSkeleton", () => {
  const nav = (
    state: "idle" | "loading" | "submitting",
    path: string | null,
  ) => ({
    state,
    location: path === null ? null : new URL(path, "http://localhost"),
  });

  it("別の画面へ移る読み込み中は、行き先の骨組みを出す", () => {
    expect(pendingSkeleton(nav("loading", "/drinks/3"), "/")).toBe("detail");
    expect(pendingSkeleton(nav("loading", "/guide"), "/drinks/3")).toBe(
      "guide",
    );
  });

  it("同じ画面の読み直し（絞り込み・アクションのあとの再取得）では出さない", () => {
    expect(pendingSkeleton(nav("loading", "/?category=wine"), "/")).toBeNull();
    expect(
      pendingSkeleton(nav("loading", "/drinks/3"), "/drinks/3"),
    ).toBeNull();
  });

  it("送信中・待機中・行き先が不明のときは出さない", () => {
    expect(pendingSkeleton(nav("submitting", "/drinks/3"), "/")).toBeNull();
    expect(pendingSkeleton(nav("idle", null), "/")).toBeNull();
    expect(pendingSkeleton(nav("loading", null), "/")).toBeNull();
  });
});
