import { describe, expect, it } from "vitest";
import {
  formatCompactYen,
  formatPercent,
  formatSignedPercent,
  formatSignedYen,
  formatYen,
  formatYenInput,
  MAX_AMOUNT,
  parseYen,
} from "./money";

describe("parseYen", () => {
  it("空は入れていない（null）", () => {
    expect(parseYen("")).toEqual({ ok: true, value: null });
    expect(parseYen("  ")).toEqual({ ok: true, value: null });
  });

  it.each([
    ["1234567", 1234567],
    ["1,234,567", 1234567],
    ["¥1,234,567", 1234567],
    ["1,234,567円", 1234567],
    ["１２３４", 1234],
    ["-500", -500],
    ["−500", -500],
    ["0", 0],
  ])("%s を %d として読む", (raw, value) => {
    expect(parseYen(raw)).toEqual({ ok: true, value });
  });

  it.each(["12.5", "abc", "1-2", "1e5"])("%s は弾く", (raw) => {
    expect(parseYen(raw).ok).toBe(false);
  });

  it("上限を超える金額は弾く", () => {
    expect(parseYen(String(MAX_AMOUNT)).ok).toBe(true);
    expect(parseYen(String(MAX_AMOUNT + 1)).ok).toBe(false);
  });
});

describe("表示", () => {
  it("円", () => {
    expect(formatYen(1234567)).toBe("¥1,234,567");
    expect(formatYen(-500)).toBe("-¥500");
    expect(formatSignedYen(30000)).toBe("+¥30,000");
    expect(formatSignedYen(-30000)).toBe("-¥30,000");
    expect(formatSignedYen(0)).toBe("±¥0");
    expect(formatYenInput(1234567)).toBe("1,234,567");
    expect(formatYenInput(null)).toBe("");
  });

  it("目盛りは万・億にまるめる", () => {
    expect(formatCompactYen(12_345_678)).toBe("1,235万");
    expect(formatCompactYen(123_456_789)).toBe("1.23億");
    expect(formatCompactYen(5000)).toBe("5,000");
    expect(formatCompactYen(-20_000)).toBe("-2万");
  });

  it("割合", () => {
    expect(formatPercent(0.1234)).toBe("12.3%");
    expect(formatSignedPercent(0.05)).toBe("+5.0%");
    expect(formatSignedPercent(-0.05)).toBe("-5.0%");
  });
});
