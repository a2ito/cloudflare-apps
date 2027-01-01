import { describe, expect, it } from "vitest";
import { voteOf } from "./votes";

describe("voteOf", () => {
  it("票があれば値、無ければ undefined", () => {
    expect(voteOf({ alice: 5 }, "alice")).toBe(5);
    expect(voteOf({ alice: 5 }, "bob")).toBeUndefined();
  });

  it.each(["__proto__", "constructor", "toString"])(
    "オブジェクトが継承している値は票として扱わない: %s",
    (name) => {
      expect(voteOf({}, name)).toBeUndefined();
    },
  );
});
