import { describe, expect, it } from "vitest";
import { getCurrency, isCurrencyCode } from "./currency";

describe("isCurrencyCode", () => {
  it("定義した通貨だけを通す", () => {
    expect(isCurrencyCode("JPY")).toBe(true);
    expect(isCurrencyCode("XXX")).toBe(false);
  });

  it.each(["constructor", "toString", "__proto__", "hasOwnProperty"])(
    "オブジェクトが継承している名前は通さない: %s",
    (name) => {
      expect(isCurrencyCode(name)).toBe(false);
      // すでに保存されている行があっても、画面が落ちないよう円として扱う
      expect(getCurrency(name).code).toBe("JPY");
    },
  );
});
