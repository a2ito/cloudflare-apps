import { describe, expect, it } from "vitest";
import {
  parseCommentInput,
  parseRouteId,
  parseTodoInput,
  readFiles,
} from "./todo-input";

const valid = {
  title: "レビューする",
  body: "",
  priority: "high",
  dueOn: "",
  github: "",
};

describe("parseTodoInput", () => {
  it("空欄は締切なし・GitHub なしにする", () => {
    expect(parseTodoInput(valid)).toEqual({
      ok: true,
      data: {
        title: "レビューする",
        body: "",
        priority: "high",
        dueOn: null,
        github: null,
      },
    });
  });

  it("前後の空行は落とし、行頭の字下げは残す", () => {
    const result = parseTodoInput({ ...valid, body: "\n\n  - a\n  - b\n\n" });
    expect(result.ok && result.data.body).toBe("  - a\n  - b");
  });

  it("GitHub と締切を読む", () => {
    const result = parseTodoInput({
      ...valid,
      dueOn: "2026-12-24",
      github: "o/r",
    });
    expect(result.ok && result.data).toMatchObject({
      dueOn: "2026-12-24",
      github: { owner: "o", repo: "r" },
    });
  });

  it.each([
    [{ title: "  " }, "タイトルを入力してください"],
    [{ title: "a".repeat(201) }, "タイトルは 200 文字までです"],
    [{ priority: "urgent" }, "優先度が正しくありません"],
    [{ dueOn: "2026-02-30" }, "締切の日付が正しくありません"],
    [{ github: "a b" }, "GitHub の組織名が正しくありません"],
  ])("%o は先頭のメッセージを返す", (override, error) => {
    expect(parseTodoInput({ ...valid, ...override })).toEqual({
      ok: false,
      error,
    });
  });
});

describe("parseCommentInput", () => {
  it("前後の空白を落とす", () => {
    expect(parseCommentInput({ body: "  済み \n" })).toEqual({
      ok: true,
      data: "済み",
    });
  });
  it("空は断る", () => {
    expect(parseCommentInput({ body: " " })).toEqual({
      ok: false,
      error: "コメントを入力してください",
    });
  });
});

describe("parseRouteId", () => {
  it.each([
    ["1", 1],
    ["42", 42],
    ["0", null],
    ["01", null],
    ["1abc", null],
    ["-1", null],
    ["99999999999999999", null],
    [undefined, null],
  ])("%s → %s", (raw, expected) => expect(parseRouteId(raw)).toBe(expected));
});

describe("readFiles", () => {
  it("File だけを拾い、空のファイルは除く", () => {
    const file = new File(["x"], "a.png");
    const empty = new File([], "b.png");
    expect(readFiles([file, empty, "x"])).toEqual([file]);
    expect(readFiles(file)).toEqual([file]);
    expect(readFiles(undefined)).toEqual([]);
  });
});
