import { describe, expect, it } from "vitest";
import {
  currentMonth,
  formatMonth,
  formatMonthShort,
  isMonth,
  monthRange,
  monthsBetween,
  shiftMonth,
} from "./month";

describe("isMonth", () => {
  it("YYYY-MM だけ通す", () => {
    expect(isMonth("2026-12")).toBe(true);
    expect(isMonth("2026-01")).toBe(true);
    expect(isMonth("2026-13")).toBe(false);
    expect(isMonth("2026-00")).toBe(false);
    expect(isMonth("2026-1")).toBe(false);
    expect(isMonth("2026-12-01")).toBe(false);
  });
});

describe("currentMonth", () => {
  it("日本時間で決める（UTC では前月の月末でも、日本では翌月）", () => {
    expect(currentMonth(new Date("2026-11-30T15:00:00Z"))).toBe("2026-12");
    expect(currentMonth(new Date("2026-11-30T14:59:59Z"))).toBe("2026-11");
  });
});

describe("shiftMonth / monthsBetween / monthRange", () => {
  it("年をまたいでずらす", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2026-03", -15)).toBe("2024-12");
  });
  it("月の差を数える", () => {
    expect(monthsBetween("2026-11", "2027-02")).toBe(3);
    expect(monthsBetween("2027-02", "2026-11")).toBe(-3);
  });
  it("両端を含む月の並び", () => {
    expect(monthRange("2026-11", "2027-01")).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
    expect(monthRange("2027-01", "2026-11")).toEqual([]);
  });
});

describe("formatMonth", () => {
  it("表示用に直す", () => {
    expect(formatMonth("2026-01")).toBe("2026年1月");
    expect(formatMonthShort("2026-01")).toBe("26/01");
  });
});
