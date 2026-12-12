import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createMeal, listMealsOn, upsertUser } from "@/db/queries";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const { actions, loader } = await import("@/pages/index.server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
const run = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await (handler as Handler)(c as never)) as Response | undefined;

/** 成功したアクションは何も返さない（Void が 204 にして loader を読み直す。バリデータ付きは 204 を返す） */
const succeeded = (response: Response | undefined) =>
  response === undefined || response.status === 204;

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

const valid = {
  eatenOn: "2026-09-25",
  foodName: "おにぎり（鮭）",
  kcal: "180",
};

describe("add", () => {
  it("食品名とカロリーを自分の記録として保存する", async () => {
    const response = await run(
      actions.add,
      fakeContext({ user: testUser, body: valid }),
    );
    expect(succeeded(response)).toBe(true);

    expect(await listMealsOn(t.db, 1, "2026-09-25")).toMatchObject([
      {
        userId: 1,
        eatenOn: "2026-09-25",
        foodName: "おにぎり（鮭）",
        kcal: 180,
      },
    ]);
  });

  it("0 kcal は記録できる（お茶など）", async () => {
    const response = await run(
      actions.add,
      fakeContext({ user: testUser, body: { ...valid, kcal: "0" } }),
    );
    expect(succeeded(response)).toBe(true);
    expect(await listMealsOn(t.db, 1, valid.eatenOn)).toHaveLength(1);
  });

  it.each([
    [{ foodName: "  " }, "食品名を入力してください"],
    [{ kcal: "" }, "カロリーを入力してください"],
    [{ kcal: "abc" }, "カロリーは数値で入力してください"],
    [{ kcal: "12.5" }, "カロリーは整数で入力してください"],
    [{ kcal: "-1" }, "カロリーは 0 以上で入力してください"],
    [{ kcal: "10000" }, "カロリーは 9999 以下で入力してください"],
    [{ eatenOn: "2026-02-30" }, "日付の形式が不正です"],
  ])(
    "不正な入力 %o は保存せず、画面に出すメッセージを 422 で返す",
    async (override, message) => {
      const response = await run(
        actions.add,
        fakeContext({ user: testUser, body: { ...valid, ...override } }),
      );
      expect(response?.status).toBe(422);
      expect(await response?.text()).toBe(message);
      expect(await listMealsOn(t.db, 1, valid.eatenOn)).toHaveLength(0);
    },
  );

  it("未ログインなら 401 で、保存しない", async () => {
    const response = await run(
      actions.add,
      fakeContext({ user: null, body: valid }),
    );
    expect(response?.status).toBe(401);
    expect(await listMealsOn(t.db, 1, valid.eatenOn)).toHaveLength(0);
  });
});

describe("delete", () => {
  it("自分の記録を消す", async () => {
    const meal = await createMeal(t.db, 1, {
      eatenOn: "2026-09-25",
      foodName: "ラーメン",
      kcal: 600,
    });
    const response = await run(
      actions.delete,
      fakeContext({ user: testUser, body: { id: meal.id } }),
    );
    expect(succeeded(response)).toBe(true);
    expect(await listMealsOn(t.db, 1, "2026-09-25")).toHaveLength(0);
  });

  it("他人の記録は消さない", async () => {
    const other = await upsertUser(t.db, {
      email: "other@example.com",
      name: null,
      image: null,
    });
    const meal = await createMeal(t.db, other.id, {
      eatenOn: "2026-09-25",
      foodName: "カレー",
      kcal: 800,
    });
    await run(
      actions.delete,
      fakeContext({ user: testUser, body: { id: meal.id } }),
    );
    expect(await listMealsOn(t.db, other.id, "2026-09-25")).toHaveLength(1);
  });

  it.each([{ id: "abc" }, { id: 0 }, {}])(
    "不正な ID %o は 400",
    async (body) => {
      const response = await run(
        actions.delete,
        fakeContext({ user: testUser, body }),
      );
      expect(response?.status).toBe(400);
    },
  );

  it("本文が JSON でなければ 415", async () => {
    const response = await run(
      actions.delete,
      fakeContext({ user: testUser, body: "id=1", contentType: "text/plain" }),
    );
    expect(response?.status).toBe(415);
  });

  it("未ログインなら 401 で、消さない", async () => {
    const meal = await createMeal(t.db, 1, {
      eatenOn: "2026-09-25",
      foodName: "ラーメン",
      kcal: 600,
    });
    const response = await run(
      actions.delete,
      fakeContext({ user: null, body: { id: meal.id } }),
    );
    expect(response?.status).toBe(401);
    expect(await listMealsOn(t.db, 1, "2026-09-25")).toHaveLength(1);
  });
});

describe("loader", () => {
  it("持ち主とその日の記録だけを返す", async () => {
    const other = await upsertUser(t.db, {
      email: "other@example.com",
      name: null,
      image: null,
    });
    await createMeal(t.db, 1, {
      eatenOn: "2026-09-25",
      foodName: "朝",
      kcal: 300,
    });
    await createMeal(t.db, 1, {
      eatenOn: "2026-09-24",
      foodName: "前日",
      kcal: 500,
    });
    await createMeal(t.db, other.id, {
      eatenOn: "2026-09-25",
      foodName: "他人",
      kcal: 700,
    });

    const result = (await run(
      loader,
      fakeContext({ user: testUser, query: { date: "2026-09-25" } }),
    )) as unknown as { day: string; meals: { foodName: string }[] };
    expect(result.day).toBe("2026-09-25");
    expect(result.meals.map((m) => m.foodName)).toEqual(["朝"]);
  });

  it("戻り値のどこにも userId を含めない（入れ子も含む。ブラウザに渡るため）", async () => {
    await createMeal(t.db, 1, {
      eatenOn: "2026-09-25",
      foodName: "朝",
      kcal: 300,
    });
    const result = await run(
      loader,
      fakeContext({ user: testUser, query: { date: "2026-09-25" } }),
    );
    // 入れ子の中も含めて、キー名を全部集める
    const keys = (v: unknown): string[] =>
      Array.isArray(v)
        ? v.flatMap(keys)
        : v !== null && typeof v === "object"
          ? Object.entries(v).flatMap(([k, x]) => [k, ...keys(x)])
          : [];
    const found = keys(result);
    expect(found).toContain("foodName"); // 空の戻り値で素通りしていないこと
    expect(found.filter((k) => /^user_?id$/i.test(k))).toEqual([]);
  });

  it("date が不正なら今日にする", async () => {
    const result = (await run(
      loader,
      fakeContext({ user: testUser, query: { date: "2026-02-30" } }),
    )) as unknown as { day: string; todayStr: string };
    expect(result.day).toBe(result.todayStr);
  });

  it("未ログインなら /login へ送り、記録は渡さない", async () => {
    const response = await run(loader, fakeContext({ user: null }));
    expect(response).toBeInstanceOf(Response);
    expect(response?.headers.get("location")).toBe("/login");
  });
});
