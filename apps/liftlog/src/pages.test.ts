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
  latestWorkout,
  listExercises,
  listWorkouts,
  saveWorkout,
  upsertUser,
} from "@/db/queries";
import type { AppUser } from "@/server/auth";
import { repsField, weightField } from "@/lib/workout-form";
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

const { actions, loader } = await import("@/pages/index.server");
const history = await import("@/pages/history.server");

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

/** ベンチプレス 60kg × 10 回 × 2 セットだけが入ったメニュー A を作る */
async function setupMenu(userId = 1) {
  const bench = await createExercise(t.db, userId, {
    name: "ベンチプレス",
    targetSets: 2,
    targetReps: 10,
    weight: 60,
    increment: 2.5,
  });
  const menu = await createMenu(t.db, userId, "A");
  await addMenuItem(t.db, userId, menu.id, bench.id);
  return { bench, menu };
}

/** 画面が送る本文（欄名 → 文字列） */
function sets(exerciseId: number, done: [weight: string, reps: string][]) {
  return Object.fromEntries(
    done.flatMap(([w, r], i) => [
      [weightField(exerciseId, i + 1), w],
      [repsField(exerciseId, i + 1), r],
    ]),
  );
}

const record = (
  body: Record<string, string>,
  user: AppUser | null = testUser,
) => run(actions.record, fakeContext({ user, body }));

describe("record", () => {
  it("実績を保存し、全セットで目標回数に届いたら次回の重量を上げる。成功したら / へ戻す", async () => {
    const { bench, menu } = await setupMenu();

    const response = await record({
      menuId: String(menu.id),
      performedOn: "2026-09-25",
      ...sets(bench.id, [
        ["60", "10"],
        ["60", "11"],
      ]),
    });
    expect(response?.status).toBe(302);
    // ?menu= を引き継がず、記録したメニューの次に回るローテーションへ戻る
    expect(response?.headers.get("location")).toBe("/");

    const [workout] = await listWorkouts(t.db, 1, 10);
    expect(workout).toMatchObject({
      menuId: menu.id,
      menuName: "A",
      performedOn: "2026-09-25",
    });
    expect(workout?.sets).toMatchObject([
      {
        exerciseName: "ベンチプレス",
        setNumber: 1,
        weight: 60,
        reps: 10,
        targetReps: 10,
      },
      {
        exerciseName: "ベンチプレス",
        setNumber: 2,
        weight: 60,
        reps: 11,
        targetReps: 10,
      },
    ]);
    expect((await listExercises(t.db, 1))[0]?.weight).toBe(62.5);
  });

  it("届かなかったセットがあれば重量は据え置く", async () => {
    const { bench, menu } = await setupMenu();
    await record({
      menuId: String(menu.id),
      performedOn: "2026-09-25",
      ...sets(bench.id, [
        ["60", "10"],
        ["60", "7"],
      ]),
    });
    expect((await listExercises(t.db, 1))[0]?.weight).toBe(60);
  });

  it("入力が不正なら何も保存せず、画面に出すメッセージを 422 で返す", async () => {
    const { bench, menu } = await setupMenu();
    const response = await record({
      menuId: String(menu.id),
      performedOn: "2026-09-25",
      ...sets(bench.id, [["60", "abc"]]),
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe(
      "ベンチプレス の 1 セット目: 回数は 0〜100 の整数で入力してください",
    );
    expect(await latestWorkout(t.db, 1)).toBeUndefined();
  });

  it("1 セットも入っていなければ保存せず、ローテーションも進めない", async () => {
    const { menu } = await setupMenu();
    const response = await record({
      menuId: String(menu.id),
      performedOn: "2026-09-25",
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("1 セット以上入力してください");
    expect(await latestWorkout(t.db, 1)).toBeUndefined();
  });

  it("他人のメニューには記録できない", async () => {
    const other = await otherUser();
    const menu = await createMenu(t.db, other.id, "他人の A");
    const response = await record({
      menuId: String(menu.id),
      performedOn: "2026-09-25",
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("メニューが見つかりません");
  });

  it("メニューの ID が不正なら 422", async () => {
    const response = await record({
      menuId: "abc",
      performedOn: "2026-09-25",
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("メニューが不正です");
  });

  it("種目やメニューを消しても、履歴は記録したときの名前で残る", async () => {
    const { bench, menu } = await setupMenu();
    await record({
      menuId: String(menu.id),
      performedOn: "2026-09-25",
      ...sets(bench.id, [["60", "10"]]),
    });
    await t.d1.batch([
      t.d1.prepare("DELETE FROM exercises"),
      t.d1.prepare("DELETE FROM menus"),
    ]);

    const [workout] = await listWorkouts(t.db, 1, 10);
    expect(workout).toMatchObject({ menuId: null, menuName: "A" });
    expect(workout?.sets).toMatchObject([
      { exerciseId: null, exerciseName: "ベンチプレス", weight: 60, reps: 10 },
    ]);
  });

  it("日付が不正なら保存しない", async () => {
    const { bench, menu } = await setupMenu();
    const response = await record({
      menuId: String(menu.id),
      performedOn: "2026-02-30",
      ...sets(bench.id, [["60", "10"]]),
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("日付の形式が不正です");
    expect(await latestWorkout(t.db, 1)).toBeUndefined();
  });

  it("未ログインなら 401 で、保存しない", async () => {
    const { bench, menu } = await setupMenu();
    const response = await record(
      {
        menuId: String(menu.id),
        performedOn: "2026-09-25",
        ...sets(bench.id, [["60", "10"]]),
      },
      null,
    );
    expect(response?.status).toBe(401);
    expect(await latestWorkout(t.db, 1)).toBeUndefined();
  });
});

describe("history の delete", () => {
  /** 自分と他人の記録を 1 件ずつ作る */
  async function setupWorkouts() {
    const { bench, menu } = await setupMenu();
    await record({
      menuId: String(menu.id),
      performedOn: "2026-09-25",
      ...sets(bench.id, [["60", "10"]]),
    });
    const mine = await latestWorkout(t.db, 1);

    const other = await otherUser();
    const { bench: otherBench, menu: otherMenu } = await setupMenu(other.id);
    const theirs = await saveWorkout(t.db, other.id, {
      menu: otherMenu,
      performedOn: "2026-09-25",
      entries: [
        {
          exerciseId: otherBench.id,
          sets: [{ setNumber: 1, weight: 80, reps: 5 }],
        },
      ],
    });
    return { other, mine, theirs };
  }

  it("自分の記録を消す。他人の記録は消さない", async () => {
    const { other, mine, theirs } = await setupWorkouts();

    await run(
      history.actions.delete,
      fakeContext({ user: testUser, body: { id: theirs.id } }),
    );
    expect(await listWorkouts(t.db, other.id, 10)).toHaveLength(1);

    const response = await run(
      history.actions.delete,
      fakeContext({ user: testUser, body: { id: mine?.id } }),
    );
    expect(succeeded(response)).toBe(true);
    expect(await listWorkouts(t.db, 1, 10)).toHaveLength(0);
    expect(await listWorkouts(t.db, other.id, 10)).toHaveLength(1);
  });

  it.each([{ id: "abc" }, { id: 0 }, {}])(
    "不正な ID %o は 400",
    async (body) => {
      const response = await run(
        history.actions.delete,
        fakeContext({ user: testUser, body }),
      );
      expect(response?.status).toBe(400);
    },
  );

  it("本文が JSON でなければ 415", async () => {
    const response = await run(
      history.actions.delete,
      fakeContext({ user: testUser, body: "id=1", contentType: "text/plain" }),
    );
    expect(response?.status).toBe(415);
  });

  it("未ログインなら 401 で、消さない", async () => {
    const { mine } = await setupWorkouts();
    const response = await run(
      history.actions.delete,
      fakeContext({ user: null, body: { id: mine?.id } }),
    );
    expect(response?.status).toBe(401);
    expect(await listWorkouts(t.db, 1, 10)).toHaveLength(1);
  });
});

describe("loader", () => {
  it("未ログインなら /login へ送る", async () => {
    const response = await run(loader, fakeContext({ user: null }));
    expect(response?.headers.get("location")).toBe("/login");
  });

  it("前回のメニューの次をおすすめにし、?menu= で別のメニューに切り替えられる", async () => {
    const { bench, menu: a } = await setupMenu();
    const b = await createMenu(t.db, 1, "B");
    await record({
      menuId: String(a.id),
      performedOn: "2026-09-25",
      ...sets(bench.id, [["60", "10"]]),
    });

    const suggested = (await run(
      loader,
      fakeContext({ user: testUser }),
    )) as unknown as { suggestedId: number; chosenId: number };
    expect(suggested).toMatchObject({ suggestedId: b.id, chosenId: b.id });

    const chosen = (await run(
      loader,
      fakeContext({ user: testUser, query: { menu: String(a.id) } }),
    )) as unknown as { suggestedId: number; chosenId: number };
    expect(chosen).toMatchObject({ suggestedId: b.id, chosenId: a.id });
  });

  it("他人のメニューは返さない。メニューが無ければ chosenId は null", async () => {
    const other = await otherUser();
    await createMenu(t.db, other.id, "他人の A");
    const result = (await run(
      loader,
      fakeContext({ user: testUser }),
    )) as unknown as { menus: unknown[]; chosenId: number | null };
    expect(result.menus).toEqual([]);
    expect(result.chosenId).toBeNull();
  });
});

describe("ブラウザへ渡す値", () => {
  it("loader の戻り値のどこにも userId が無い（入れ子も含む）", async () => {
    const { bench, menu } = await setupMenu();
    await record({
      menuId: String(menu.id),
      performedOn: "2026-09-25",
      ...sets(bench.id, [["60", "10"]]),
    });
    for (const handler of [loader, history.loader]) {
      const result = await run(handler, fakeContext({ user: testUser }));
      expect(result).toBeDefined();
      expect(containsKey(result, "userId")).toBe(false);
    }
    // 空でないこと（確認が素通りしていないこと）
    const home = (await run(
      loader,
      fakeContext({ user: testUser }),
    )) as unknown as {
      menus: { exercises: unknown[] }[];
    };
    expect(home.menus[0]?.exercises).toHaveLength(1);
  });
});

describe("history の loader", () => {
  it("自分の記録だけを返す", async () => {
    const { bench, menu } = await setupMenu();
    await record({
      menuId: String(menu.id),
      performedOn: "2026-09-25",
      ...sets(bench.id, [["60", "10"]]),
    });
    const other = await otherUser();
    const { bench: otherBench, menu: otherMenu } = await setupMenu(other.id);
    await saveWorkout(t.db, other.id, {
      menu: otherMenu,
      performedOn: "2026-09-25",
      entries: [
        {
          exerciseId: otherBench.id,
          sets: [{ setNumber: 1, weight: 80, reps: 5 }],
        },
      ],
    });

    const result = (await run(
      history.loader,
      fakeContext({ user: testUser }),
    )) as unknown as { workouts: { menuName: string }[] };
    expect(result.workouts).toHaveLength(1);
  });
});
