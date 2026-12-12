import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { getDrink, listDrinks, upsertUser } from "@/db/queries";
import { createTestEnv, fakeImage, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/lib/cloudflare", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/env-string")>(
      "@/lib/env-string",
    );
  return { ...actual, getEnv: () => Promise.resolve(t.env) };
});
const { makeCover, removeDrink, removePhoto, saveDrink } =
  await import("./drinks");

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

const valid = { name: "シャトー・マルゴー", category: "wine" };

/** 画面が送る本文を、写真つきで保存する（持ち主は 1 番のユーザ） */
const create = (body: Record<string, unknown>, files: File[] = []) =>
  saveDrink(t.db, 1, null, body, files);
const update = (id: number, body: Record<string, unknown>) =>
  saveDrink(t.db, 1, id, body, []);

/** 成功を確かめて、記録の ID を返す */
async function created(body: Record<string, unknown>, files: File[] = []) {
  const saved = await create(body, files);
  if (!saved.ok) throw new Error(`保存に失敗しました: ${saved.error}`);
  return saved.data.id;
}

/** 失敗を確かめて、画面に出す文言を返す */
async function failure(
  saved: ReturnType<typeof create> | ReturnType<typeof update>,
) {
  const result = await saved;
  if (result.ok) throw new Error("保存できてしまいました");
  return result.error;
}

describe("saveDrink", () => {
  it("記録して ID を返す", async () => {
    const id = await created({
      ...valid,
      maker: "Château Margaux",
      style: "赤",
      year: "2018",
      abv: "13.5",
      ingredients: "カベルネ・ソーヴィニヨン, メルロー",
      price: "12000",
      shop: "エノテカ 銀座店",
      drunkAt: "2026-09-20",
      ratingOverall: "5",
      ratingAroma: "4",
      note: "30 分で開く",
    });
    expect(id).toBe(1);

    const drink = await getDrink(t.db, 1);
    expect(drink).toMatchObject({
      name: "シャトー・マルゴー",
      maker: "Château Margaux",
      category: "wine",
      style: "赤",
      year: 2018,
      abv: 13.5,
      priceMinor: 12000,
      priceCurrency: "JPY",
      drunkAt: "2026-09-20",
      ratingOverall: 5,
      authorId: 1,
    });
    expect(drink?.ingredients.map((i) => i.name)).toEqual([
      "カベルネ・ソーヴィニヨン",
      "メルロー",
    ]);
  });

  it("銘柄と種類だけでも保存できる", async () => {
    await created(valid);
    expect(await getDrink(t.db, 1)).toMatchObject({
      name: "シャトー・マルゴー",
      drunkAt: null,
      priceMinor: null,
    });
  });

  it("画面が送る形（空欄も含めてすべて文字列）でも保存できる", async () => {
    await created({
      name: "A",
      maker: "",
      category: "wine",
      style: "",
      year: "",
      abv: "",
      ingredients: "",
      country: "",
      region: "",
      price: "",
      priceCurrency: "JPY",
      shop: "",
      shopUrl: "",
      drunkAt: "",
      ratingOverall: "0",
      ratingAroma: "0",
      ratingTaste: "0",
      ratingFinish: "0",
      ratingValue: "0",
      note: "",
      polishingRate: "",
      sakeMeterValue: "",
      acidity: "",
      agedYears: "",
      caskType: "",
      ibu: "",
      distillation: "",
    });
    expect(await getDrink(t.db, 1)).toMatchObject({
      name: "A",
      year: null,
      priceMinor: null,
      priceCurrency: null,
      ratingOverall: null,
    });
  });

  it("知らない種類は受け付けない", async () => {
    expect(await failure(create({ ...valid, category: "juice" }))).toBeTruthy();
    expect(await getDrink(t.db, 1)).toBeNull();
  });

  describe("種類ごとの項目", () => {
    it("その種類の項目を保存する", async () => {
      await created({
        name: "而今",
        category: "sake",
        style: "純米吟醸",
        polishingRate: "50",
        sakeMeterValue: "+1.5",
        acidity: "1.4",
      });
      expect(await getDrink(t.db, 1)).toMatchObject({
        polishingRate: 50,
        sakeMeterValue: 1.5,
        acidity: 1.4,
      });
    });

    it("その種類で意味を持たない項目は捨てる（種類をまたいで値が残らない）", async () => {
      await created({
        name: "よなよな",
        category: "beer",
        ibu: "45",
        polishingRate: "50",
      });
      expect(await getDrink(t.db, 1)).toMatchObject({
        ibu: 45,
        polishingRate: null,
      });
    });

    it("範囲の外や数値でない値は弾く", async () => {
      expect(
        await failure(
          create({ name: "A", category: "sake", polishingRate: "150" }),
        ),
      ).toMatch(/精米歩合/);
      expect(
        await failure(
          create({ name: "A", category: "beer", ibu: "とても苦い" }),
        ),
      ).toMatch(/IBU/);
      expect(
        await failure(
          create({ name: "A", category: "sake", polishingRate: "50.5" }),
        ),
      ).toMatch(/整数/);
      expect(await getDrink(t.db, 1)).toBeNull();
    });

    it("選択肢の項目は候補にある値だけ通す", async () => {
      expect(
        await failure(
          create({ name: "A", category: "shochu", distillation: "超高圧" }),
        ),
      ).toMatch(/蒸留/);

      await created({ name: "A", category: "shochu", distillation: "常圧" });
      expect(await getDrink(t.db, 1)).toMatchObject({ distillation: "常圧" });
    });
  });

  it("年を持たない種類では年を保存しない", async () => {
    await created({ name: "よなよな", category: "beer", year: "2026" });
    expect(await getDrink(t.db, 1)).toMatchObject({ year: null });
  });

  it("将来や大昔の年は打ち間違いとして弾く", async () => {
    const future = String(new Date().getFullYear() + 1);
    expect(await failure(create({ ...valid, year: future }))).toMatch(
      /ヴィンテージ/,
    );
    expect(
      await failure(create({ ...valid, category: "whisky", year: "1800" })),
    ).toMatch(/蒸留年/);
    expect(await getDrink(t.db, 1)).toBeNull();
  });

  it("度数は 0〜100 の範囲で受ける", async () => {
    expect(await failure(create({ ...valid, abv: "120" }))).toMatch(/度数/);
    await created({ ...valid, abv: "13.5" });
    expect(await getDrink(t.db, 1)).toMatchObject({ abv: 13.5 });
  });

  it("価格は選んだ通貨の最小単位で保存する", async () => {
    await created({ ...valid, price: "12.34", priceCurrency: "eur" });
    expect(await getDrink(t.db, 1)).toMatchObject({
      priceMinor: 1234,
      priceCurrency: "EUR",
    });
  });

  it("価格が無ければ通貨も残さない（意味の無い値を残さない）", async () => {
    await created({ ...valid, priceCurrency: "EUR" });
    expect(await getDrink(t.db, 1)).toMatchObject({
      priceMinor: null,
      priceCurrency: null,
    });
  });

  it("評価の 0 は「未評価」として null で保存する", async () => {
    await created({ ...valid, ratingOverall: 0, ratingTaste: 3 });
    expect(await getDrink(t.db, 1)).toMatchObject({
      ratingOverall: null,
      ratingTaste: 3,
    });
  });

  it("銘柄が空なら保存しない", async () => {
    expect(await failure(create({ ...valid, name: "  " }))).toBeTruthy();
    expect(await getDrink(t.db, 1)).toBeNull();
  });

  it("https 以外の店の URL は弾く（リンクとして出すため）", async () => {
    expect(
      await failure(create({ ...valid, shopUrl: "javascript:alert(1)" })),
    ).toMatch(/https/);
    expect(await getDrink(t.db, 1)).toBeNull();
  });

  it("日付として読めない飲んだ日は弾く", async () => {
    expect(await failure(create({ ...valid, drunkAt: "2026-02-30" }))).toMatch(
      /飲んだ日/,
    );
  });

  it("既存の記録を更新する（新しい行を作らない）", async () => {
    await created({ ...valid, ingredients: "メルロー" });
    const saved = await update(1, {
      ...valid,
      name: "別の銘柄",
      ingredients: "シラー",
    });
    expect(saved).toEqual({ ok: true, data: { id: 1 } });

    expect(await listDrinks(t.db)).toHaveLength(1);
    const drink = await getDrink(t.db, 1);
    expect(drink?.name).toBe("別の銘柄");
    expect(drink?.ingredients.map((i) => i.name)).toEqual(["シラー"]);
  });

  it("無い記録の更新は保存しない", async () => {
    expect(await failure(update(999, valid))).toMatch(/見つかりません/);
  });

  it("写真を R2 に置き、キーを DB に残す", async () => {
    await created(valid, [fakeImage()]);

    const drink = await getDrink(t.db, 1);
    expect(drink?.photos).toHaveLength(1);
    expect(drink?.photos[0].key).toMatch(/^drinks\/1\//);
    expect(await t.bucket.get(drink!.photos[0].key)).not.toBeNull();
  });

  it("何も選ばずに送られた空のファイルは写真にしない", async () => {
    await created(valid, [fakeImage("image/jpeg", 0, "")]);
    expect((await getDrink(t.db, 1))?.photos).toHaveLength(0);
  });

  it("写真が駄目なら記録も保存しない（送り直したときに 2 件にならない）", async () => {
    expect(
      await failure(create(valid, [fakeImage("application/pdf")])),
    ).toMatch(/対応していない画像形式/);
    expect(
      await failure(
        create(valid, [fakeImage("image/jpeg", 5 * 1024 * 1024 + 1)]),
      ),
    ).toMatch(/5MB/);
    expect(
      await failure(
        create(
          valid,
          Array.from({ length: 9 }, () => fakeImage()),
        ),
      ),
    ).toMatch(/8 枚/);
    expect(await listDrinks(t.db)).toHaveLength(0);
  });
});

describe("removeDrink", () => {
  it("記録と R2 の写真を消す", async () => {
    await created(valid, [fakeImage()]);
    const key = (await getDrink(t.db, 1))!.photos[0].key;

    await removeDrink(t.db, 1);
    expect(await getDrink(t.db, 1)).toBeNull();
    // 外部キーの cascade では R2 は消えないので、こちらで消せているかを見る
    expect(await t.bucket.get(key)).toBeNull();
  });
});

describe("写真の操作", () => {
  async function seedTwoPhotos() {
    await created(valid, [
      fakeImage("image/jpeg", 1024, "1.jpg"),
      fakeImage("image/jpeg", 1024, "2.jpg"),
    ]);
    return (await getDrink(t.db, 1))!.photos;
  }

  it("サムネにした写真が先頭へ来る", async () => {
    const photos = await seedTwoPhotos();
    await makeCover(t.db, 1, photos[1].id);
    expect((await getDrink(t.db, 1))?.photos[0].id).toBe(photos[1].id);
  });

  it("別の記録の写真は、サムネにも削除にも使えない", async () => {
    const photos = await seedTwoPhotos();
    await created({ name: "別の記録", category: "beer" });

    await makeCover(t.db, 2, photos[1].id);
    await removePhoto(t.db, 2, photos[0].id);

    const after = (await getDrink(t.db, 1))!.photos;
    expect(after.map((p) => p.id)).toEqual(photos.map((p) => p.id));
    expect(await t.bucket.get(photos[0].key)).not.toBeNull();
  });

  it("写真を消すと R2 の実体も消える", async () => {
    const photos = await seedTwoPhotos();
    await removePhoto(t.db, 1, photos[0].id);

    expect((await getDrink(t.db, 1))?.photos.map((p) => p.id)).toEqual([
      photos[1].id,
    ]);
    expect(await t.bucket.get(photos[0].key)).toBeNull();
  });
});
