import { describe, expect, it } from "vitest";
import { linePath, niceTicks } from "./chart";

describe("niceTicks", () => {
  it("きりのよい間隔で範囲を覆う", () => {
    expect(niceTicks(1_230_000, 4_870_000)).toEqual({
      min: 1_000_000,
      max: 5_000_000,
      ticks: [1_000_000, 2_000_000, 3_000_000, 4_000_000, 5_000_000],
    });
  });

  it("負の値も扱う", () => {
    const { min, max } = niceTicks(-300, 700);
    expect(min).toBeLessThanOrEqual(-300);
    expect(max).toBeGreaterThanOrEqual(700);
  });

  it("全部同じ値でも幅を取る", () => {
    const { min, max } = niceTicks(1000, 1000);
    expect(min).toBeLessThan(1000);
    expect(max).toBeGreaterThan(1000);
  });
});

describe("linePath", () => {
  it("null で線を切る", () => {
    expect(
      linePath(
        [1, 2, null, 4],
        (i) => i * 10,
        (v) => v,
      ),
    ).toBe("M0.0 1.0L10.0 2.0M30.0 4.0");
  });
});
