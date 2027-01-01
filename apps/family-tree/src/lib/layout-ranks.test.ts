import { describe, expect, it } from "vitest";
import { MAX_PERSONS_PER_TREE } from "./constants";
import { layoutFamily } from "./layout";
import { edgesForLayout } from "./layout-ranks";

const chain = (n: number) =>
  Array.from({ length: n - 1 }, (_, i) => ({ from: `${i}`, to: `${i + 1}` }));
const ids = (n: number) => Array.from({ length: n }, (_, i) => `${i}`);

describe("edgesForLayout", () => {
  it("上限に収まる家系図の線は、順番も含めてそのまま渡す", () => {
    const edges = [{ from: "3", to: "4" }, { from: "0", to: "2" }, ...chain(5)];
    expect(edgesForLayout(ids(5), edges)).toBe(edges);
    // 小さい図の近道を通らないとき
    expect(edgesForLayout(ids(5), edges, 10)).toBe(edges);
  });

  it("超えるときは長くまたぐ線から外し、残りの順番は変えない", () => {
    const edges = [
      { from: "0", to: "9" },
      { from: "0", to: "2" },
      ...chain(10),
    ];
    expect(edgesForLayout(ids(10), edges, 3)).toEqual(edges.slice(1));
  });

  it("結婚相手の両親は子のすぐ上に置かれるので、長い線とは数えない", () => {
    const n = 70;
    const edges = [
      ...chain(n),
      ...ids(n - 1).map((id, i) => ({ from: `p${id}`, to: `${i + 1}` })),
    ];
    const all = [...ids(n), ...ids(n - 1).map((id) => `p${id}`)];
    expect(edgesForLayout(all, edges)).toBe(edges);
  });

  it("一周するつながりは、大きな図では向きをそろえて、一周しない線にして渡す", () => {
    const edges = [...chain(5), { from: "4", to: "0" }];
    expect(edgesForLayout(ids(5), edges, 10)).toEqual([
      ...chain(5),
      { from: "0", to: "4" },
    ]);
  });
});

describe("layoutFamily", () => {
  it.each([
    ["一周しない", []],
    // 一番下の人の結婚相手が、上の方の人の親でもある
    ["一周する", [{ personAId: 1, personBId: MAX_PERSONS_PER_TREE }]],
  ])(
    "人数の上限いっぱいで、何百世代もまたぐ線ばかりでも終わり、線はすべて描く（%s）",
    (_name, partners) => {
      const n = MAX_PERSONS_PER_TREE;
      const persons = Array.from({ length: n }, (_, i) => ({ id: i + 1 }));
      const parents = [
        ...Array.from({ length: n - 1 }, (_, i) => ({
          parentId: i + 1,
          childId: i + 2,
        })),
        ...Array.from({ length: n - 2 }, (_, i) => ({
          parentId: 1,
          childId: i + 3,
        })),
      ];
      const startedAt = performance.now();
      const layout = layoutFamily(persons, parents, partners);
      // 速い環境で 0.3 秒ほど。遅い CI でも外れない幅を取る（以前は桁違いにかかった）
      expect(performance.now() - startedAt).toBeLessThan(5000);
      expect(layout.nodes).toHaveLength(n);
      expect(
        layout.edges.filter((edge) => edge.points.length > 0).length,
      ).toBeGreaterThanOrEqual(parents.length - 1);
    },
  );
});
