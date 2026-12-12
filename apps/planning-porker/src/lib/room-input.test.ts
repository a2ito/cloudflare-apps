import { describe, expect, it } from "vitest";
import { parseJoin, parseName, parseVote } from "./room-input";

describe("parseJoin", () => {
  it("名前の前後の空白を取る", () => {
    expect(parseJoin({ name: "  alice " })).toEqual({
      ok: true,
      data: { name: "alice" },
    });
  });

  it.each([{}, { name: "   " }, { name: 1 }, null, "alice"])(
    "名前が無い・空・文字列でないものは断る: %j",
    (body) => {
      expect(parseJoin(body).ok).toBe(false);
    },
  );
});

describe("parseName", () => {
  it("名前はそのまま使う（空白は取らない）", () => {
    expect(parseName({ name: " bob" })).toEqual({
      ok: true,
      data: { name: " bob" },
    });
  });

  it("空の名前は断る", () => {
    expect(parseName({ name: "" }).ok).toBe(false);
  });
});

describe("parseVote", () => {
  it("名前と整数の値を受ける", () => {
    expect(parseVote({ name: "alice", value: 13 })).toEqual({
      ok: true,
      data: { name: "alice", value: 13 },
    });
  });

  it.each([
    { name: "alice" },
    { name: "alice", value: "3" },
    { name: "alice", value: 2.5 },
    { name: "alice", value: Number.NaN },
    { value: 3 },
  ])("名前が無い・値が整数でないものは断る: %j", (body) => {
    expect(parseVote(body).ok).toBe(false);
  });
});
