import { describe, expect, it } from "vitest";
import { SPECIFIC_FIELD_KEYS } from "@/lib/categories";
import { drinkFormShape, parseDrinkInput } from "@/lib/drink-input";
import { initialDrinkForm } from "@/lib/drink-form";
import type { DrinkView } from "@/lib/drink-view";
import { RATING_AXES, ratingFieldName } from "@/lib/ratings";

const drink: DrinkView = {
  id: 7,
  name: "而今",
  maker: "木屋正酒造",
  category: "sake",
  style: "純米吟醸",
  year: null,
  abv: 16,
  country: "日本",
  region: "三重",
  polishingRate: 50,
  sakeMeterValue: 1.5,
  acidity: null,
  agedYears: null,
  caskType: null,
  ibu: null,
  distillation: null,
  priceMinor: 2200,
  priceCurrency: "USD",
  shop: "酒屋",
  shopUrl: null,
  drunkAt: "2026-09-20",
  ratingOverall: 5,
  ratingAroma: null,
  ratingTaste: 4,
  ratingFinish: null,
  ratingValue: null,
  note: "うまい",
  createdAt: "2026-09-20T00:00:00.000Z",
  updatedAt: "2026-09-20T00:00:00.000Z",
  authorName: "Tester",
  ingredients: [
    { id: 1, name: "山田錦" },
    { id: 2, name: "五百万石" },
  ],
  photos: [],
};

describe("initialDrinkForm", () => {
  it("新規は空欄で、飲んだ日は今日、通貨は円", () => {
    const form = initialDrinkForm(undefined, "2026-10-01");
    expect(form).toMatchObject({
      name: "",
      category: "wine",
      drunkAt: "2026-10-01",
      priceCurrency: "JPY",
      price: "",
      ratingOverall: "0",
      photos: [],
    });
  });

  it("編集は保存済みの値を文字列にして入れる（価格は通貨の桁に合わせて戻す）", () => {
    const form = initialDrinkForm(drink, "2026-10-01");
    expect(form).toMatchObject({
      name: "而今",
      maker: "木屋正酒造",
      category: "sake",
      abv: "16",
      price: "22.00",
      priceCurrency: "USD",
      drunkAt: "2026-09-20",
      ingredients: "山田錦, 五百万石",
      polishingRate: "50",
      sakeMeterValue: "1.5",
      acidity: "",
      ratingOverall: "5",
      ratingAroma: "0",
      ratingTaste: "4",
    });
  });

  it("未開栓（飲んだ日が null）の記録は、編集でも空欄のまま（今日にしない）", () => {
    expect(
      initialDrinkForm({ ...drink, drunkAt: null }, "2026-10-01").drunkAt,
    ).toBe("");
  });

  it("サーバが受け取る欄をすべて持つ（欄の付け忘れで値が黙って落ちない）", () => {
    const form = initialDrinkForm(undefined, "2026-10-01");
    const expected = Object.keys(drinkFormShape.shape);
    expect(Object.keys(form).sort()).toEqual(expected.sort());
    for (const key of SPECIFIC_FIELD_KEYS) expect(form).toHaveProperty(key);
    for (const axis of RATING_AXES)
      expect(form).toHaveProperty(ratingFieldName(axis.key));
  });

  it("編集の初期値をそのまま保存しても、同じ内容で通る", () => {
    const form = initialDrinkForm(drink, "2026-10-01");
    const parsed = parseDrinkInput(form);
    expect(parsed).toMatchObject({
      ok: true,
      data: {
        name: "而今",
        category: "sake",
        priceMinor: 2200,
        priceCurrency: "USD",
        specifics: { polishingRate: 50, sakeMeterValue: 1.5 },
        ingredients: ["山田錦", "五百万石"],
      },
    });
  });
});
