import { VoidActionError } from "void/pages-client";
import { describe, expect, it } from "vitest";
import { errorMessage } from "./use-mutation";

const thrown = (status: number) =>
  new VoidActionError({ body: null, status, statusText: "", url: "/trees/1" });

describe("errorMessage", () => {
  it("401（ログイン切れ）はログインし直しを促す", () => {
    expect(errorMessage(thrown(401))).toContain("ログインし直して");
  });

  it("403・5xx・通信の失敗は、通信の失敗として出す", () => {
    for (const error of [thrown(403), thrown(500), new TypeError("fetch")])
      expect(errorMessage(error)).toContain("通信に失敗しました");
  });
});
