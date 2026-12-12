import { describe, expect, it } from "vitest";
import { expenseBodyFromForm } from "./expense-form";

function form(entries: [string, string][]): FormData {
  const fd = new FormData();
  for (const [key, value] of entries) fd.append(key, value);
  return fd;
}

describe("expenseBodyFromForm", () => {
  it("均等割りは傾斜の入力を送らない", () => {
    const body = expenseBodyFromForm(
      form([
        ["description", "夕食"],
        ["payerId", "m1"],
        ["currency", "JPY"],
        ["amount", "3000"],
        ["participantIds", "m1"],
        ["participantIds", "m2"],
        // 傾斜のチェックが外れていても欄の値は残りうる
        ["weight:m1", "2"],
      ]),
    );
    expect(body).toEqual({
      description: "夕食",
      payerId: "m1",
      currency: "JPY",
      amount: "3000",
      participantIds: ["m1", "m2"],
      weighted: false,
      weights: {},
    });
  });

  it("傾斜をつけたときは、割り勘対象の人の倍率だけを送る", () => {
    const body = expenseBodyFromForm(
      form([
        ["payerId", "m1"],
        ["currency", "JPY"],
        ["amount", "3000"],
        ["participantIds", "m1"],
        ["participantIds", "m2"],
        ["weighted", "on"],
        ["weight:m1", "2"],
        ["weight:m2", "1.5"],
        ["weight:m3", "9"],
      ]),
    );
    expect(body.weighted).toBe(true);
    expect(body.weights).toEqual({ m1: "2", m2: "1.5" });
  });
});
