import { describe, expect, it } from "vitest";
import { parseId, searchRecord } from "./params";

describe("parseId", () => {
  it("正の整数だけ読む", () => {
    expect(parseId("12")).toBe(12);
    expect(parseId("0")).toBeNull();
    expect(parseId("-1")).toBeNull();
    expect(parseId("1.5")).toBeNull();
    expect(parseId("abc")).toBeNull();
    expect(parseId(undefined)).toBeNull();
    expect(parseId(["1"])).toBeNull();
  });
});

describe("searchRecord", () => {
  it("同じキーが 1 つなら文字列、複数なら配列にする", () => {
    const sp = new URLSearchParams("sort=price&in_3=a&in_3=b&used=0&used=1");
    expect(searchRecord(sp)).toEqual({
      sort: "price",
      in_3: ["a", "b"],
      used: ["0", "1"],
    });
  });

  it("値が空のキーも残す（外した条件の印として使うため）", () => {
    expect(searchRecord(new URLSearchParams("max_4=&has_5=0"))).toEqual({
      max_4: "",
      has_5: "0",
    });
  });

  it("検索パラメータが無ければ空", () => {
    expect(searchRecord(new URLSearchParams())).toEqual({});
  });
});
