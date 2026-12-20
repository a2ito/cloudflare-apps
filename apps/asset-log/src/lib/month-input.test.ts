import { describe, expect, it } from "vitest";
import { parseMonthEntries } from "./month-input";

const owned = [
  { id: 1, name: "銀行", kind: "cash" as const },
  { id: 2, name: "投信", kind: "fund" as const },
];

describe("parseMonthEntries", () => {
  it("金額を読み、元本は投資の口座だけ持つ", () => {
    expect(
      parseMonthEntries(
        {
          entries: [
            { accountId: 1, amount: "1,000,000", principal: "999" },
            { accountId: 2, amount: "530,000", principal: "500,000" },
          ],
        },
        owned,
      ),
    ).toEqual({
      ok: true,
      data: [
        { accountId: 1, amount: 1000000, principal: null },
        { accountId: 2, amount: 530000, principal: 500000 },
      ],
    });
  });

  it("金額が空の口座は、元本があっても記録しない（null）", () => {
    expect(
      parseMonthEntries(
        { entries: [{ accountId: 2, amount: "", principal: "500,000" }] },
        owned,
      ),
    ).toEqual({
      ok: true,
      data: [{ accountId: 2, amount: null, principal: null }],
    });
  });

  it("誤りは口座の名前を添えて返す", () => {
    expect(
      parseMonthEntries(
        { entries: [{ accountId: 2, amount: "1", principal: "x" }] },
        owned,
      ),
    ).toEqual({
      ok: false,
      error: "投信（元本）: 金額は円の整数で入力してください",
    });
  });

  it("持ち主でない口座や、同じ口座の重複は断る", () => {
    expect(
      parseMonthEntries(
        { entries: [{ accountId: 9, amount: "1", principal: "" }] },
        owned,
      ).ok,
    ).toBe(false);
    expect(
      parseMonthEntries(
        {
          entries: [
            { accountId: 1, amount: "1", principal: "" },
            { accountId: 1, amount: "2", principal: "" },
          ],
        },
        owned,
      ).ok,
    ).toBe(false);
  });
});
