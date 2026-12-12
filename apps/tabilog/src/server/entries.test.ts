import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createTrip, getEntry, listEntries, upsertUser } from "@/db/queries";
import { createTestEnv, fakeImage, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/lib/cloudflare", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/env-string")>(
      "@/lib/env-string",
    );
  return { ...actual, getEnv: () => Promise.resolve(t.env) };
});
const { makeCover, removeEntry, removePhoto, saveEntry } =
  await import("./entries");

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  await t.truncate();
  const user = await upsertUser(t.db, {
    email: "tester@example.com",
    name: "Tester",
    image: null,
  });
  // 現地通貨のある旅行（TWD・THB）と、円だけの旅行を用意する
  await createTrip(
    t.db,
    {
      name: "台湾・タイ旅行",
      currencies: [
        { code: "TWD", rateToJpy: 4.7 },
        { code: "THB", rateToJpy: 4.3 },
      ],
      areas: [],
    },
    user.id,
  );
  await createTrip(
    t.db,
    { name: "国内旅行", currencies: [], areas: [] },
    user.id,
  );
});

/** 画面が送る本文のうち、必須の欄 */
const valid = {
  kind: "food",
  title: "小籠包",
  happenedAt: "2026-03-01T12:30",
};

/** 画面が送る本文（旅行は URL から来るので含めない）を、写真つきで保存する。持ち主は 1 番のユーザ */
const save = (
  tripId: number,
  body: Record<string, unknown>,
  files: File[] = [],
) => saveEntry(t.db, 1, tripId, null, body, files);
const update = (
  tripId: number,
  id: number,
  body: Record<string, unknown>,
  files: File[] = [],
) => saveEntry(t.db, 1, tripId, id, body, files);

/** 成功を確かめて、記録の ID を返す */
async function saved(
  result: ReturnType<typeof save> | ReturnType<typeof update>,
) {
  const r = await result;
  if (!r.ok) throw new Error(`保存に失敗しました: ${r.error}`);
  return r.data.id;
}

/** 失敗を確かめて、画面に出す文言を返す */
async function failure(
  result: ReturnType<typeof save> | ReturnType<typeof update>,
) {
  const r = await result;
  if (r.ok) throw new Error("保存できてしまいました");
  return r.error;
}

describe("saveEntry", () => {
  it("記録して、記録の ID を返す", async () => {
    const id = await saved(
      save(1, {
        ...valid,
        place: "鼎泰豐",
        amount: "200",
        amountCurrency: "TWD",
        rating: "5",
        note: "熱々",
      }),
    );
    expect(id).toBe(1);

    const entry = await getEntry(t.db, 1);
    expect(entry).toMatchObject({
      title: "小籠包",
      place: "鼎泰豐",
      amountMinor: 20000,
      rating: 5,
      note: "熱々",
      happenedAt: "2026-03-01T12:30",
      authorId: 1,
    });
  });

  it("金額は選んだ通貨の最小単位で保存する", async () => {
    await saved(save(1, { ...valid, amount: "12.34", amountCurrency: "TWD" }));
    expect(await getEntry(t.db, 1)).toMatchObject({
      amountMinor: 1234,
      amountCurrency: "TWD",
    });

    await saved(save(2, { ...valid, amount: "1200" }));
    expect(await getEntry(t.db, 2)).toMatchObject({
      amountMinor: 1200,
      amountCurrency: "JPY",
    });
  });

  it("旅行に登録した通貨をそれぞれ選べる", async () => {
    await saved(save(1, { ...valid, amount: "120", amountCurrency: "THB" }));
    expect(await getEntry(t.db, 1)).toMatchObject({
      amountMinor: 12000,
      amountCurrency: "THB",
    });
  });

  it("旅行に登録していない通貨は受け付けない", async () => {
    expect(
      await failure(
        save(1, { ...valid, amount: "100", amountCurrency: "EUR" }),
      ),
    ).toMatch(/使えない通貨/);
    expect(await getEntry(t.db, 1)).toBeNull();
  });

  it("円は登録していなくても使える", async () => {
    await saved(save(2, { ...valid, amount: "1200", amountCurrency: "jpy" }));
    expect(await getEntry(t.db, 1)).toMatchObject({
      amountMinor: 1200,
      amountCurrency: "JPY",
    });
  });

  it("日本円を選ぶと円のまま保存する", async () => {
    await saved(save(1, { ...valid, amount: "48000", amountCurrency: "JPY" }));
    expect(await getEntry(t.db, 1)).toMatchObject({
      amountMinor: 48000,
      amountCurrency: "JPY",
    });
  });

  it("日本円を選ぶと円の桁数（小数なし）で解釈する", async () => {
    // TWD なら 100.60 -> 10060 だが、円なら 101
    await saved(save(1, { ...valid, amount: "100.6", amountCurrency: "JPY" }));
    expect((await getEntry(t.db, 1))?.amountMinor).toBe(101);
  });

  it("通貨を指定しなければ円として扱う", async () => {
    await saved(save(1, { ...valid, amount: "200" }));
    expect((await getEntry(t.db, 1))?.amountCurrency).toBe("JPY");
    // 画面の「通貨を選べない旅行」は空の通貨を送ることがある
    await saved(save(1, { ...valid, amount: "300", amountCurrency: "" }));
    expect((await getEntry(t.db, 2))?.amountCurrency).toBe("JPY");
  });

  it("金額が空なら通貨も残さない", async () => {
    await saved(save(1, { ...valid, amount: "", amountCurrency: "JPY" }));
    expect(await getEntry(t.db, 1)).toMatchObject({
      amountMinor: null,
      amountCurrency: null,
    });
  });

  it("円で入れた記録を現地通貨に入れ直せる", async () => {
    await saved(save(1, { ...valid, amount: "48000", amountCurrency: "JPY" }));
    await saved(
      update(1, 1, { ...valid, amount: "200", amountCurrency: "TWD" }),
    );
    expect(await getEntry(t.db, 1)).toMatchObject({
      amountMinor: 20000,
      amountCurrency: "TWD",
    });
  });

  it("旅行に無いエリアは受け付けない", async () => {
    expect(await failure(save(1, { ...valid, areaId: "999" }))).toMatch(
      /エリア/,
    );
    expect(await getEntry(t.db, 1)).toBeNull();
  });

  it("エリアを指定しなければ未設定で保存する", async () => {
    await saved(save(1, valid));
    expect((await getEntry(t.db, 1))?.areaId).toBeNull();
    // 画面は「指定しない」を "0" で送る
    await saved(save(1, { ...valid, areaId: "0" }));
    expect((await getEntry(t.db, 2))?.areaId).toBeNull();
  });

  it("旅行のエリアを選べる", async () => {
    const { updateTrip } = await import("@/db/queries");
    await updateTrip(t.db, 1, {
      name: "台湾・タイ旅行",
      currencies: [],
      areas: ["台北", "バンコク"],
    });
    await saved(save(1, { ...valid, areaId: "2" }));
    expect((await getEntry(t.db, 1))?.areaId).toBe(2);
  });

  it("金額と評価は省略できる", async () => {
    await saved(save(1, valid));
    const entry = await getEntry(t.db, 1);
    expect(entry?.amountMinor).toBeNull();
    expect(entry?.rating).toBeNull();
  });

  it("「見た」の記録も残せる", async () => {
    await saved(
      save(1, { ...valid, kind: "sightseeing", title: "九份の夜景" }),
    );
    expect(await getEntry(t.db, 1)).toMatchObject({
      kind: "sightseeing",
      title: "九份の夜景",
    });
    expect(
      (await listEntries(t.db, 1, { kind: "sightseeing" })).map((e) => e.title),
    ).toEqual(["九份の夜景"]);
  });

  it("Google マップの URL を任意で保存する", async () => {
    await saved(
      save(1, { ...valid, mapUrl: " https://maps.app.goo.gl/AbCdEf123 " }),
    );
    expect((await getEntry(t.db, 1))?.mapUrl).toBe(
      "https://maps.app.goo.gl/AbCdEf123",
    );
  });

  it("URL を空にすると地図を外せる", async () => {
    await saved(
      save(1, { ...valid, mapUrl: "https://maps.app.goo.gl/AbCdEf123" }),
    );
    await saved(update(1, 1, { ...valid, mapUrl: "" }));
    expect((await getEntry(t.db, 1))?.mapUrl).toBeNull();
  });

  it("写真を R2 に保存して紐づける", async () => {
    await saved(
      save(1, valid, [
        fakeImage("image/jpeg", 2048, "a.jpg"),
        fakeImage("image/png", 2048, "b.png"),
      ]),
    );

    const entry = await getEntry(t.db, 1);
    expect(entry?.photos).toHaveLength(2);
    expect(entry?.photos[0].key).toMatch(/^trips\/1\//);
    expect(await t.bucket.get(entry!.photos[0].key)).not.toBeNull();
  });

  it("何も選ばずに送られた空のファイルは写真として扱わない", async () => {
    await saved(
      save(1, valid, [new File([], "", { type: "application/octet-stream" })]),
    );
    expect((await getEntry(t.db, 1))?.photos).toHaveLength(0);
  });

  it("対応していない形式の写真は保存しない", async () => {
    const error = await failure(
      save(1, valid, [
        new File([new Uint8Array(10)], "a.pdf", { type: "application/pdf" }),
      ]),
    );
    expect(error).toMatch(/対応していない/);
    // 写真で断るときは、記録も書き込まない（送り直したときに 2 件にならない）
    expect(await listEntries(t.db, 1)).toHaveLength(0);
  });

  it("既存の記録を更新し、写真は追記される", async () => {
    await saved(save(1, valid, [fakeImage("image/jpeg", 2048, "a.jpg")]));
    await saved(
      update(1, 1, { ...valid, title: "小籠包（2 回目）", rating: "4" }, [
        fakeImage("image/jpeg", 2048, "b.jpg"),
      ]),
    );

    const entry = await getEntry(t.db, 1);
    expect(entry?.title).toBe("小籠包（2 回目）");
    expect(entry?.rating).toBe(4);
    expect(entry?.photos).toHaveLength(2);
    expect(await listEntries(t.db, 1)).toHaveLength(1);
  });

  it.each([
    ["タイトルが空", { title: "" }, /入力してください/],
    ["種別が不正", { kind: "drink" }, /kind/],
    ["日時が空", { happenedAt: "" }, /日時を入力/],
    ["日時の形式が不正", { happenedAt: "2026-03-01" }, /日時の形式/],
    ["存在しない日時", { happenedAt: "2026-02-30T12:00" }, /日時の形式/],
    ["金額が数値でない", { amount: "たかい" }, /金額/],
    ["評価が範囲外", { rating: "9" }, /rating/],
    [
      "通貨コードの形が不正",
      { amount: "100", amountCurrency: "TWDD" },
      /通貨コード/,
    ],
    [
      "旅行に無い通貨",
      { amount: "100", amountCurrency: "USD" },
      /使えない通貨/,
    ],
    [
      "地図が Google マップ以外の URL",
      { mapUrl: "https://example.com/maps" },
      /Google マップ/,
    ],
    [
      "地図がリンクにできない文字列",
      { mapUrl: "javascript:alert(1)" },
      /Google マップ/,
    ],
  ])("%s なら保存せずエラーを返す", async (_name, override, pattern) => {
    expect(await failure(save(1, { ...valid, ...override }))).toMatch(pattern);
    expect(await listEntries(t.db, 1)).toHaveLength(0);
  });

  it("存在しない旅行にはぶら下げられない", async () => {
    expect(await failure(save(999, valid))).toMatch(/旅行が見つかりません/);
  });

  it("別の旅行の記録 ID を渡しても更新できない", async () => {
    await saved(save(1, valid));
    expect(await failure(update(2, 1, valid))).toMatch(/記録が見つかりません/);
  });
});

describe("removeEntry", () => {
  it("記録と写真の実体を消す", async () => {
    await saved(save(1, valid, [fakeImage("image/jpeg", 2048, "a.jpg")]));
    const key = (await getEntry(t.db, 1))!.photos[0].key;

    expect(await removeEntry(t.db, 1, 1)).toBe(true);
    expect(await getEntry(t.db, 1)).toBeNull();
    expect(await t.bucket.get(key)).toBeNull();
  });

  it("別の旅行の記録 ID や存在しない ID は何もしない", async () => {
    await saved(save(1, valid));
    expect(await removeEntry(t.db, 2, 1)).toBe(false);
    expect(await removeEntry(t.db, 1, 999)).toBe(false);
    expect(await getEntry(t.db, 1)).not.toBeNull();
  });
});

describe("removePhoto", () => {
  it("写真だけを消す", async () => {
    await saved(
      save(1, valid, [
        fakeImage("image/jpeg", 2048, "a.jpg"),
        fakeImage("image/jpeg", 2048, "b.jpg"),
      ]),
    );

    const before = await getEntry(t.db, 1);
    const removed = before!.photos[0];
    await removePhoto(t.db, 1, removed.id);

    const after = await getEntry(t.db, 1);
    expect(after?.photos.map((p) => p.id)).toEqual([before!.photos[1].id]);
    expect(await t.bucket.get(removed.key)).toBeNull();
  });

  it("存在しない写真 ID は無視する", async () => {
    await expect(removePhoto(t.db, 1, 999)).resolves.toBeUndefined();
  });

  it("別の記録の写真は消せない", async () => {
    await saved(save(1, valid, [fakeImage("image/jpeg", 2048, "a.jpg")]));
    await saved(save(1, valid));
    const [photo] = (await getEntry(t.db, 1))!.photos;

    await removePhoto(t.db, 2, photo.id);
    expect((await getEntry(t.db, 1))?.photos).toHaveLength(1);
    expect(await t.bucket.get(photo.key)).not.toBeNull();
  });
});

describe("makeCover", () => {
  it("選んだ写真を先頭に移す", async () => {
    await saved(
      save(1, valid, [
        fakeImage("image/jpeg", 2048, "a.jpg"),
        fakeImage("image/jpeg", 2048, "b.jpg"),
      ]),
    );

    const before = await getEntry(t.db, 1);
    const second = before!.photos[1];
    await makeCover(t.db, 1, second.id);

    const after = await getEntry(t.db, 1);
    expect(after?.photos.map((p) => p.id)).toEqual([
      second.id,
      before!.photos[0].id,
    ]);
  });

  it("存在しない写真 ID は無視する", async () => {
    await expect(makeCover(t.db, 1, 999)).resolves.toBeUndefined();
  });

  it("別の記録の写真は差し替えない", async () => {
    await saved(
      save(1, valid, [
        fakeImage("image/jpeg", 2048, "a.jpg"),
        fakeImage("image/jpeg", 2048, "b.jpg"),
      ]),
    );
    await saved(save(1, valid));
    const before = await getEntry(t.db, 1);

    await makeCover(t.db, 2, before!.photos[1].id);
    expect((await getEntry(t.db, 1))?.photos.map((p) => p.id)).toEqual(
      before!.photos.map((p) => p.id),
    );
  });
});
