import { describe, expect, it } from "vitest";
import {
  parseCreateGroup,
  parseCurrency,
  parseExpense,
  parseMemberId,
  parseMemberName,
  parseRateUpdate,
  parseRenameMember,
} from "./group-input";
import { UserError } from "./user-error";

const messageOf = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    if (error instanceof UserError) return error.message;
    throw error;
  }
  throw new Error("投げられなかった");
};

describe("parseCreateGroup", () => {
  it("名前の前後の空白を除き、外貨を受け取る", () => {
    expect(
      parseCreateGroup({
        name: "  沖縄旅行  ",
        currency: "JPY",
        currencies: ["USD", "KRW"],
      }),
    ).toEqual({
      name: "沖縄旅行",
      currency: "JPY",
      currencies: ["USD", "KRW"],
    });
  });

  it.each([
    [
      { name: "  ", currency: "JPY", currencies: [] },
      "グループ名を入力してください",
    ],
    [{ name: "a", currency: "XXX", currencies: [] }, "対応していない通貨です"],
    [
      { name: "a", currency: "JPY", currencies: ["XXX"] },
      "対応していない通貨です",
    ],
    [
      {
        name: "a",
        currency: "JPY",
        currencies: ["USD", "EUR", "GBP", "KRW", "CNY", "TWD", "THB", "VND"],
      },
      "外貨は 7 つまでです",
    ],
    [undefined, "入力が不正です"],
    [{ name: 1, currency: "JPY", currencies: [] }, "入力が不正です"],
  ])(
    "不正な入力 %o は、画面に出すメッセージの UserError にする",
    (body, message) => {
      expect(messageOf(() => parseCreateGroup(body))).toBe(message);
    },
  );
});

describe("メンバー・通貨・レート", () => {
  it("メンバー名は空にできない", () => {
    expect(messageOf(() => parseMemberName({ name: " " }))).toBe(
      "名前を入力してください",
    );
    expect(parseMemberName({ name: " 太郎 " })).toEqual({ name: "太郎" });
  });

  it("名前変更とメンバー ID", () => {
    expect(parseRenameMember({ memberId: "m1", name: "花子" })).toEqual({
      memberId: "m1",
      name: "花子",
    });
    expect(messageOf(() => parseMemberId({ memberId: "" }))).toBe(
      "メンバーが指定されていません",
    );
  });

  it("通貨とレート", () => {
    expect(parseCurrency({ currency: "USD" })).toEqual({ currency: "USD" });
    expect(messageOf(() => parseCurrency({ currency: "XXX" }))).toBe(
      "対応していない通貨です",
    );
    expect(
      messageOf(() => parseRateUpdate({ currency: "USD", rate: "" })),
    ).toBe("レートを入力してください");
  });
});

describe("parseExpense", () => {
  const base = {
    payerId: "m1",
    amount: "3000",
    currency: "JPY",
    description: " 夕食 ",
    participantIds: ["m1", "m2"],
  };

  it("傾斜をつけなければ全員 1 倍（均等割り）。倍率の入力が残っていても使わない", () => {
    expect(
      parseExpense({ ...base, weighted: false, weights: { m1: "3" } }),
    ).toEqual({
      payerId: "m1",
      amount: "3000",
      currency: "JPY",
      description: "夕食",
      participants: [
        { memberId: "m1", weight: 10 },
        { memberId: "m2", weight: 10 },
      ],
    });
  });

  it("傾斜をつけたときは倍率を 10 倍した整数で持つ", () => {
    const parsed = parseExpense({
      ...base,
      weighted: true,
      weights: { m1: "2", m2: "1.5" },
    });
    expect(parsed.participants).toEqual([
      { memberId: "m1", weight: 20 },
      { memberId: "m2", weight: 15 },
    ]);
  });

  it("倍率が範囲外・刻み違い・未入力なら断る", () => {
    for (const weights of [
      { m1: "11", m2: "1" },
      { m1: "1.2", m2: "1" },
      { m1: "1" },
    ])
      expect(
        messageOf(() => parseExpense({ ...base, weighted: true, weights })),
      ).toBe("傾斜は 0.5 から 10 までの 0.5 刻みで入力してください");
  });

  it.each([
    [{ payerId: "" }, "支払った人を選択してください"],
    [{ amount: "" }, "金額を入力してください"],
    [{ currency: "XXX" }, "対応していない通貨です"],
    [{ participantIds: [] }, "割り勘対象を1人以上選択してください"],
  ])("不正な入力 %o は断る", (override, message) => {
    expect(messageOf(() => parseExpense({ ...base, ...override }))).toBe(
      message,
    );
  });
});
