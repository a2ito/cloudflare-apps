import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  addMenuItem,
  createExercise,
  createMenu,
  listExercises,
  listMenus,
  upsertUser,
} from "@/db/queries";
import {
  containsKey,
  fakeContext,
  run,
  succeeded,
  testUser,
} from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const { actions, loader } = await import("@/pages/plan.server");

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  await t.truncate();
  await upsertUser(t.db, {
    email: testUser.email,
    name: testUser.name,
    image: null,
  });
});

const otherUser = () =>
  upsertUser(t.db, { email: "other@example.com", name: null, image: null });

const validExercise = {
  name: "ベンチプレス",
  targetSets: "3",
  targetReps: "10",
  weight: "60",
  increment: "2.5",
};
const benchInput = {
  name: "ベンチプレス",
  targetSets: 3,
  targetReps: 10,
  weight: 60,
  increment: 2.5,
};

/** 自分のアクションとして呼ぶ。本文は画面と同じく JSON で送る */
const call = (handler: unknown, body: unknown) =>
  run(handler, fakeContext({ user: testUser, body }));

describe("addExercise", () => {
  it("種目と目標を自分のものとして保存する", async () => {
    expect(succeeded(await call(actions.addExercise, validExercise))).toBe(
      true,
    );
    expect(await listExercises(t.db, 1)).toMatchObject([
      { userId: 1, ...benchInput },
    ]);
  });

  it("自重種目として 0kg・上げ幅 0 を通す", async () => {
    const response = await call(actions.addExercise, {
      ...validExercise,
      weight: "0",
      increment: "0",
    });
    expect(succeeded(response)).toBe(true);
    expect(await listExercises(t.db, 1)).toHaveLength(1);
  });

  it.each([
    [{ name: " " }, "種目名を入力してください"],
    [{ targetSets: "" }, "セット数を入力してください"],
    [{ targetSets: "0" }, "セット数は 1 以上で入力してください"],
    [{ targetSets: "11" }, "セット数は 10 以下で入力してください"],
    [{ targetReps: "8.5" }, "回数は整数で入力してください"],
    [{ weight: "abc" }, "重量は数値で入力してください"],
    [{ weight: "60.1" }, "重量は 0〜500kg を 0.25kg 刻みで入力してください"],
    [{ increment: "25" }, "上げ幅は 0〜20kg を 0.25kg 刻みで入力してください"],
  ])(
    "不正な入力 %o は保存せず、画面に出すメッセージを 422 で返す",
    async (override, message) => {
      const response = await call(actions.addExercise, {
        ...validExercise,
        ...override,
      });
      expect(response?.status).toBe(422);
      expect(await response?.text()).toBe(message);
      expect(await listExercises(t.db, 1)).toHaveLength(0);
    },
  );

  it("未ログインなら 401 で、保存しない", async () => {
    const response = await run(
      actions.addExercise,
      fakeContext({ user: null, body: validExercise }),
    );
    expect(response?.status).toBe(401);
    expect(await listExercises(t.db, 1)).toHaveLength(0);
  });
});

describe("updateExercise", () => {
  it("自分の種目の目標を書き換える", async () => {
    const bench = await createExercise(t.db, 1, benchInput);
    const response = await call(actions.updateExercise, {
      ...validExercise,
      id: String(bench.id),
      weight: "55",
    });
    expect(succeeded(response)).toBe(true);
    expect((await listExercises(t.db, 1))[0]?.weight).toBe(55);
  });

  it("他人の種目は書き換えない", async () => {
    const other = await otherUser();
    const theirs = await createExercise(t.db, other.id, benchInput);
    const response = await call(actions.updateExercise, {
      ...validExercise,
      id: String(theirs.id),
      weight: "10",
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("種目が見つかりません");
    expect((await listExercises(t.db, other.id))[0]?.weight).toBe(60);
  });

  it("ID が不正なら 422", async () => {
    const response = await call(actions.updateExercise, {
      ...validExercise,
      id: "abc",
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("ID が不正です");
  });
});

describe("menus", () => {
  it("メニューを作り、種目を入れて外せる", async () => {
    const bench = await createExercise(t.db, 1, benchInput);
    expect(succeeded(await call(actions.addMenu, { name: "A" }))).toBe(true);
    const [menu] = await listMenus(t.db, 1);
    if (!menu) throw new Error("メニューが作られていない");

    const item = { menuId: String(menu.id), exerciseId: String(bench.id) };
    expect(succeeded(await call(actions.addMenuItem, item))).toBe(true);
    const again = await call(actions.addMenuItem, item);
    expect(again?.status).toBe(422);
    expect(await again?.text()).toBe("この種目はすでに入っています");

    const [withItem] = await listMenus(t.db, 1);
    expect(withItem?.exercises.map((e) => e.name)).toEqual(["ベンチプレス"]);

    await call(actions.removeMenuItem, { id: withItem?.exercises[0]?.itemId });
    expect((await listMenus(t.db, 1))[0]?.exercises).toEqual([]);
  });

  it.each([
    [{ name: " " }, "メニュー名を入力してください"],
    [{ name: "あ".repeat(31) }, "メニュー名が長すぎます"],
  ])("不正なメニュー %o は 422", async (body, message) => {
    const response = await call(actions.addMenu, body);
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe(message);
    expect(await listMenus(t.db, 1)).toEqual([]);
  });

  it("種目を選んでいなければ 422", async () => {
    const menu = await createMenu(t.db, 1, "A");
    const response = await call(actions.addMenuItem, {
      menuId: String(menu.id),
      exerciseId: "",
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("種目を選んでください");
  });

  it("他人の種目は自分のメニューに入れられない", async () => {
    const other = await otherUser();
    const theirs = await createExercise(t.db, other.id, benchInput);
    const menu = await createMenu(t.db, 1, "A");
    const response = await call(actions.addMenuItem, {
      menuId: String(menu.id),
      exerciseId: String(theirs.id),
    });
    expect(response?.status).toBe(422);
    expect((await listMenus(t.db, 1))[0]?.exercises).toEqual([]);
  });

  it("他人のメニューの種目は外せない", async () => {
    const other = await otherUser();
    const theirs = await createExercise(t.db, other.id, benchInput);
    const theirMenu = await createMenu(t.db, other.id, "A");
    await addMenuItem(t.db, other.id, theirMenu.id, theirs.id);
    const [menu] = await listMenus(t.db, other.id);

    await call(actions.removeMenuItem, { id: menu?.exercises[0]?.itemId });
    expect((await listMenus(t.db, other.id))[0]?.exercises).toHaveLength(1);
  });

  it("種目を消すとメニューからも外れる。メニューを消しても種目は残る", async () => {
    const bench = await createExercise(t.db, 1, benchInput);
    const squat = await createExercise(t.db, 1, {
      ...benchInput,
      name: "スクワット",
    });
    const menu = await createMenu(t.db, 1, "A");
    await addMenuItem(t.db, 1, menu.id, bench.id);
    await addMenuItem(t.db, 1, menu.id, squat.id);

    await call(actions.deleteExercise, { id: bench.id });
    expect((await listMenus(t.db, 1))[0]?.exercises.map((e) => e.name)).toEqual(
      ["スクワット"],
    );

    await call(actions.deleteMenu, { id: menu.id });
    expect(await listMenus(t.db, 1)).toEqual([]);
    expect((await listExercises(t.db, 1)).map((e) => e.name)).toEqual([
      "スクワット",
    ]);
  });

  it("他人の種目・メニューは消せない", async () => {
    const other = await otherUser();
    const theirs = await createExercise(t.db, other.id, benchInput);
    const theirMenu = await createMenu(t.db, other.id, "A");

    await call(actions.deleteExercise, { id: theirs.id });
    await call(actions.deleteMenu, { id: theirMenu.id });
    expect(await listExercises(t.db, other.id)).toHaveLength(1);
    expect(await listMenus(t.db, other.id)).toHaveLength(1);
  });
});

describe("削除系のアクションの入口", () => {
  it.each(["deleteExercise", "deleteMenu", "removeMenuItem"] as const)(
    "%s: 不正な ID は 400、JSON でなければ 415、未ログインは 401",
    async (name) => {
      expect((await call(actions[name], { id: "abc" }))?.status).toBe(400);
      expect(
        (
          await run(
            actions[name],
            fakeContext({
              user: testUser,
              body: "id=1",
              contentType: "text/plain",
            }),
          )
        )?.status,
      ).toBe(415);
      expect(
        (await run(actions[name], fakeContext({ user: null, body: { id: 1 } })))
          ?.status,
      ).toBe(401);
    },
  );
});

describe("loader", () => {
  it("未ログインなら /login へ送る", async () => {
    const response = await run(loader, fakeContext({ user: null }));
    expect(response?.headers.get("location")).toBe("/login");
  });

  it("自分の種目とメニューだけを返す", async () => {
    const other = await otherUser();
    await createExercise(t.db, 1, benchInput);
    await createExercise(t.db, other.id, { ...benchInput, name: "他人" });
    await createMenu(t.db, other.id, "他人の A");

    const result = (await run(
      loader,
      fakeContext({ user: testUser }),
    )) as unknown as { exercises: { name: string }[]; menus: unknown[] };
    expect(result.exercises.map((e) => e.name)).toEqual(["ベンチプレス"]);
    expect(result.menus).toEqual([]);
  });

  it("戻り値のどこにも userId が無い（入れ子も含む）", async () => {
    const bench = await createExercise(t.db, 1, benchInput);
    const menu = await createMenu(t.db, 1, "A");
    await addMenuItem(t.db, 1, menu.id, bench.id);

    const result = (await run(
      loader,
      fakeContext({ user: testUser }),
    )) as unknown as { menus: { exercises: unknown[] }[] };
    expect(result.menus[0]?.exercises).toHaveLength(1);
    expect(containsKey(result, "userId")).toBe(false);
  });
});
