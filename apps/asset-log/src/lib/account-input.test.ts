import { describe, expect, it } from "vitest";
import { MAX_NAME_LENGTH } from "./account-fields";
import { parseAccountInput } from "./account-input";

const form = {
  name: " 楽天証券 ",
  kind: "fund",
  monthlyContribution: "30,000",
  debitAccountId: "2",
};

describe("parseAccountInput", () => {
  it("投資の口座は積立額と引き落とし口座を持つ", () => {
    expect(parseAccountInput(form)).toEqual({
      ok: true,
      data: {
        name: "楽天証券",
        kind: "fund",
        monthlyContribution: 30000,
        debitAccountId: 2,
      },
    });
  });

  it("積立額が空なら、引き落とし口座も持たない", () => {
    expect(parseAccountInput({ ...form, monthlyContribution: "" })).toEqual({
      ok: true,
      data: {
        name: "楽天証券",
        kind: "fund",
        monthlyContribution: null,
        debitAccountId: null,
      },
    });
  });

  it("投資でない口座は積立を捨てる", () => {
    expect(parseAccountInput({ ...form, kind: "cash" })).toEqual({
      ok: true,
      data: {
        name: "楽天証券",
        kind: "cash",
        monthlyContribution: null,
        debitAccountId: null,
      },
    });
  });

  it.each([
    [{ name: "  " }, "口座の名前を入力してください"],
    [
      { name: "あ".repeat(MAX_NAME_LENGTH + 1) },
      `口座の名前は ${MAX_NAME_LENGTH} 文字までです`,
    ],
    [{ kind: "gold" }, "種別が正しくありません"],
    [
      { monthlyContribution: "abc" },
      "積立額: 金額は円の整数で入力してください",
    ],
    [{ monthlyContribution: "0" }, "積立額は 1 円以上で入力してください"],
    [{ debitAccountId: "x" }, "引き落とし口座が正しくありません"],
  ])("%o は「%s」で断る", (overrides, error) => {
    expect(parseAccountInput({ ...form, ...overrides })).toEqual({
      ok: false,
      error,
    });
  });
});
