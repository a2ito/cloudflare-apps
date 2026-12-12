/**
 * 画面遷移を待つあいだに出す骨組みの選び方。
 *
 * Void の遷移は loader が終わるまで前の画面のまま。そのままだと固まって見えるので、
 * 行き先の形をした骨組みをレイアウトが代わりに出す（旧版は loading.tsx がこれを担っていた）。
 */

export type SkeletonKind = "list" | "trip" | "detail" | "form";

/** 行き先のパスに合う骨組み。骨組みを持たない画面（ログインなど）は null */
export function skeletonKind(pathname: string): SkeletonKind | null {
  if (pathname === "/") return "list";
  if (pathname === "/trips/new") return "form";
  if (/^\/trips\/[^/]+\/edit$/.test(pathname)) return "form";
  // /entries/new は /entries/[entryId] にも当てはまるので、詳細より先に見る
  if (/^\/trips\/[^/]+\/entries\/new$/.test(pathname)) return "form";
  if (/^\/trips\/[^/]+\/entries\/[^/]+\/edit$/.test(pathname)) return "form";
  if (/^\/trips\/[^/]+\/entries\/[^/]+$/.test(pathname)) return "detail";
  if (/^\/trips\/[^/]+$/.test(pathname)) return "trip";
  return null;
}

type NavigationLike = {
  state: "idle" | "loading" | "submitting";
  location: URL | null;
};

/**
 * いま骨組みを出すべきか。別の画面へ移るあいだ（読み込み中）だけ出す。
 * 同じ画面の読み直し（絞り込み、アクションのあとの再取得）は、画面を消さずそのまま見せる。
 */
export function pendingSkeleton(
  navigation: NavigationLike,
  currentPath: string,
): SkeletonKind | null {
  if (navigation.state !== "loading" || !navigation.location) return null;
  if (navigation.location.pathname === currentPath) return null;
  return skeletonKind(navigation.location.pathname);
}
