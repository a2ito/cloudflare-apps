export type BlockEdge = { from: string; to: string };

/**
 * 段をまたぐ線が通る段の数の合計の上限。dagre は通る段ごとに見えない点を足して並べるので、
 * 何百世代もまたぐ線が多いと計算が終わらない。普通の家系図（またいでも 1〜2 段）では届かない。
 */
export const MAX_CROSSED_RANKS = 2000;

const keyOf = ({ from, to }: BlockEdge) => `${from}>${to}`;

/** 同じまとまりどうしの線（両親がまとまりになっている子など）は、dagre でも 1 本になる */
const uniqueEdges = (edges: readonly BlockEdge[]): BlockEdge[] => [
  ...new Map(edges.map((edge) => [keyOf(edge), edge])).values(),
];

/**
 * 深さ優先でたどり、一周するつながりの戻る線を見つける。
 * たどり終えた順の逆（order）では、戻る線を除いて親が必ず先に来る。
 */
function traverse(ids: readonly string[], edges: readonly BlockEdge[]) {
  const outgoing = new Map<string, BlockEdge[]>(ids.map((id) => [id, []]));
  for (const edge of edges) outgoing.get(edge.from)?.push(edge);

  const state = new Map<string, "open" | "done">();
  const finished: string[] = [];
  const backEdges = new Set<BlockEdge>();
  for (const root of ids) {
    if (state.has(root)) continue;
    state.set(root, "open");
    // 世代が深いとあふれるので、再帰にしない
    const stack = [{ id: root, next: 0 }];
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const edge = outgoing.get(top.id)?.[top.next];
      if (edge === undefined) {
        state.set(top.id, "done");
        finished.push(top.id);
        stack.pop();
        continue;
      }
      top.next += 1;
      if (state.get(edge.to) === "open") backEdges.add(edge);
      else if (!state.has(edge.to)) {
        state.set(edge.to, "open");
        stack.push({ id: edge.to, next: 0 });
      }
    }
  }
  return { order: finished.reverse(), backEdges };
}

/** 一周しない線から、各まとまりの段を決める */
function ranksOf(
  order: readonly string[],
  edges: readonly BlockEdge[],
): Map<string, number> {
  const children = new Map<string, string[]>(order.map((id) => [id, []]));
  const hasParent = new Set(edges.map((edge) => edge.to));
  for (const { from, to } of edges) children.get(from)?.push(to);

  const ranks = new Map<string, number>(order.map((id) => [id, 0]));
  const rank = (id: string) => ranks.get(id) ?? 0;
  for (const id of order)
    for (const child of children.get(id) ?? [])
      ranks.set(child, Math.max(rank(child), rank(id) + 1));
  // 親のいないまとまり（結婚相手の両親など）は、一番上ではなく子のすぐ上に置かれる
  for (const id of order) {
    const below = (children.get(id) ?? []).map(rank);
    if (!hasParent.has(id) && below.length > 0)
      ranks.set(id, below.reduce((a, b) => Math.min(a, b)) - 1);
  }
  return ranks;
}

/**
 * dagre に渡す線を選ぶ。またぐ段の合計が上限に収まるなら、そのまま渡す（順番も見た目に効くので変えない）。
 * 超えるときだけ、長くまたぐ線から外す。外した線も、配置が済んだ後に親子の線として描くので、図からは消えない。
 *
 * dagre は線の長さの合計が最も短くなるように段を決めるので、ここで見積もった合計を超えない。
 * ただし一周するつながりがあると、どの線を逆向きとみなすかで長さが変わる。大きな図では、
 * 見積もりと食い違わないよう、ここで決めた向きにそろえて渡す。
 */
export function edgesForLayout(
  ids: readonly string[],
  edges: readonly BlockEdge[],
  maxCrossedRanks: number = MAX_CROSSED_RANKS,
): readonly BlockEdge[] {
  const unique = uniqueEdges(edges);
  // どう並べても上限を超えない大きさ
  if (unique.length * ids.length <= maxCrossedRanks) return edges;

  const { order, backEdges } = traverse(ids, unique);
  const oriented = uniqueEdges(
    unique.map((edge) =>
      backEdges.has(edge) ? { from: edge.to, to: edge.from } : edge,
    ),
  );
  const ranks = ranksOf(order, oriented);
  const crossed = ({ from, to }: BlockEdge) =>
    (ranks.get(to) ?? 0) - (ranks.get(from) ?? 0) - 1;

  let total = 0;
  const kept = new Set(
    [...oriented]
      .sort((a, b) => crossed(a) - crossed(b))
      .filter((edge) => {
        total += crossed(edge);
        return total <= maxCrossedRanks;
      }),
  );
  if (backEdges.size === 0 && kept.size === oriented.length) return edges;
  return oriented.filter((edge) => kept.has(edge));
}
