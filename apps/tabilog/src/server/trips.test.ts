import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { getTrip, listTrips, upsertUser } from "@/db/queries";
import { createTestEnv, fakeImage, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/lib/cloudflare", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/env-string")>(
      "@/lib/env-string",
    );
  return { ...actual, getEnv: () => Promise.resolve(t.env) };
});
const { removeTrip, saveTrip } = await import("./trips");
const { saveEntry } = await import("./entries");

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  await t.truncate();
  await upsertUser(t.db, {
    email: "tester@example.com",
    name: "Tester",
    image: null,
  });
});

/** 画面が送る本文。通貨とエリアは行が増減するので配列で届く */
function tripBody(
  fields: Record<string, string> = {},
  currencies: { code: string; rate: string }[] = [{ code: "twd", rate: "4.7" }],
  areas: string[] = [],
) {
  return {
    name: "台湾旅行",
    startDate: "2026-03-01",
    endDate: "2026-03-05",
    note: "",
    ...fields,
    currencies,
    areas,
  };
}

/** 持ち主は 1 番のユーザ。新規は existingId を null にする */
const create = (body: Record<string, unknown>) => saveTrip(t.db, 1, null, body);
const update = (id: number, body: Record<string, unknown>) =>
  saveTrip(t.db, 1, id, body);

/** 成功を確かめて、旅行の ID を返す */
async function saved(result: ReturnType<typeof create>) {
  const r = await result;
  if (!r.ok) throw new Error(`保存に失敗しました: ${r.error}`);
  return r.data.id;
}

/** 失敗を確かめて、画面に出す文言を返す */
async function failure(result: ReturnType<typeof create>) {
  const r = await result;
  if (r.ok) throw new Error("保存できてしまいました");
  return r.error;
}

describe("saveTrip", () => {
  it("作成して、旅行の ID を返す", async () => {
    expect(await saved(create(tripBody()))).toBe(1);

    const trip = await getTrip(t.db, 1);
    expect(trip).toMatchObject({
      name: "台湾旅行",
      startDate: "2026-03-01",
      createdBy: 1,
    });
    // 通貨コードは大文字に揃える
    expect(trip?.currencies.map((c) => c.code)).toEqual(["TWD"]);
    expect(trip?.currencies[0]?.rateToJpy).toBeCloseTo(4.7);
  });

  it("通貨を複数登録できる（並べた順のまま）", async () => {
    await saved(
      create(
        tripBody({}, [
          { code: "thb", rate: "4.3" },
          { code: "vnd", rate: "0.0059" },
        ]),
      ),
    );
    const trip = await getTrip(t.db, 1);
    expect(trip?.currencies.map((c) => c.code)).toEqual(["THB", "VND"]);
  });

  it("円は主通貨なので保存しない", async () => {
    await saved(
      create(
        tripBody({}, [
          { code: "JPY", rate: "1" },
          { code: "TWD", rate: "4.7" },
        ]),
      ),
    );
    expect((await getTrip(t.db, 1))?.currencies.map((c) => c.code)).toEqual([
      "TWD",
    ]);
  });

  it("通貨を 1 つも選ばない旅行も作れる", async () => {
    await saved(create(tripBody({}, [])));
    expect((await getTrip(t.db, 1))?.currencies).toEqual([]);
  });

  it("選んでいない行（通貨コードが空）は無視する", async () => {
    await saved(
      create(
        tripBody({}, [
          { code: "TWD", rate: "4.7" },
          { code: "", rate: "" },
        ]),
      ),
    );
    expect((await getTrip(t.db, 1))?.currencies.map((c) => c.code)).toEqual([
      "TWD",
    ]);
  });

  it("同じ通貨が重複しているとエラー", async () => {
    expect(
      await failure(
        create(
          tripBody({}, [
            { code: "TWD", rate: "4.7" },
            { code: "twd", rate: "4.8" },
          ]),
        ),
      ),
    ).toMatch(/重複/);
    expect(await listTrips(t.db)).toHaveLength(0);
  });

  it("既存の旅行を更新すると通貨も入れ替わる", async () => {
    await saved(create(tripBody()));
    await saved(
      update(
        1,
        tripBody({ name: "台湾旅行（改）" }, [{ code: "KRW", rate: "0.11" }]),
      ),
    );
    const trip = await getTrip(t.db, 1);
    expect(trip?.name).toBe("台湾旅行（改）");
    expect(trip?.currencies.map((c) => c.code)).toEqual(["KRW"]);
    expect(await listTrips(t.db)).toHaveLength(1);
  });

  it.each([
    ["旅行名が空", { name: "" }, undefined, /旅行名を入力/],
    [
      "通貨コードが 3 文字でない",
      {},
      [{ code: "JPYY", rate: "1" }],
      /通貨コード/,
    ],
    ["レートが 0", {}, [{ code: "TWD", rate: "0" }], /換算レート/],
    ["レートが空欄", {}, [{ code: "TWD", rate: "" }], /換算レート/],
    ["日付の形式が不正", { startDate: "2026/03/01" }, undefined, /日付の形式/],
    [
      "終了日が開始日より前",
      { startDate: "2026-03-05", endDate: "2026-03-01" },
      undefined,
      /終了日/,
    ],
  ] as [
    string,
    Record<string, string>,
    { code: string; rate: string }[] | undefined,
    RegExp,
  ][])(
    "%s なら保存せずエラーを返す",
    async (_name, override, currencies, pattern) => {
      expect(await failure(create(tripBody(override, currencies)))).toMatch(
        pattern,
      );
      expect(await listTrips(t.db)).toHaveLength(0);
    },
  );

  it("エリアを登録できる（並べた順のまま）", async () => {
    await saved(create(tripBody({}, undefined, ["ミラノ", "ピサ", "ローマ"])));
    const trip = await getTrip(t.db, 1);
    expect(trip?.areas.map((a) => a.name)).toEqual([
      "ミラノ",
      "ピサ",
      "ローマ",
    ]);
  });

  it("空欄のエリアは無視し、前後の空白は落とす", async () => {
    await saved(create(tripBody({}, undefined, [" ミラノ ", "", "  "])));
    expect((await getTrip(t.db, 1))?.areas.map((a) => a.name)).toEqual([
      "ミラノ",
    ]);
  });

  it("同じエリア名が重複しているとエラー", async () => {
    expect(
      await failure(create(tripBody({}, undefined, ["ミラノ", "ミラノ"]))),
    ).toMatch(/重複/);
    expect(await listTrips(t.db)).toHaveLength(0);
  });

  it("存在しない旅行の更新はエラー", async () => {
    expect(await failure(update(999, tripBody()))).toMatch(/見つかりません/);
  });

  it("通貨やエリアが配列でない本文でも落ちず、通貨・エリアなしとして扱う", async () => {
    await saved(
      create({ name: "国内旅行", startDate: "", endDate: "", note: "" }),
    );
    expect(await getTrip(t.db, 1)).toMatchObject({
      name: "国内旅行",
      currencies: [],
      areas: [],
    });
  });
});

describe("removeTrip", () => {
  it("旅行と、記録・写真の実体を消す", async () => {
    await saved(create(tripBody()));
    await saveEntry(
      t.db,
      1,
      1,
      null,
      { kind: "food", title: "小籠包", happenedAt: "2026-03-01T12:30" },
      [fakeImage("image/jpeg", 2048, "a.jpg")],
    );
    const keys = (await t.bucket.list()).objects.map((o) => o.key);
    expect(keys).toHaveLength(1);

    expect(await removeTrip(t.db, 1)).toBe(true);
    expect(await getTrip(t.db, 1)).toBeNull();
    expect(await t.bucket.get(keys[0])).toBeNull();
  });

  it("存在しない旅行は何もしない", async () => {
    expect(await removeTrip(t.db, 999)).toBe(false);
  });
});
