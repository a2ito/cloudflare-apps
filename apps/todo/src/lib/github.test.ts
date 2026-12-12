import { describe, expect, it } from "vitest";
import { formatGithubRef, githubUrl, parseGithubRef } from "./github";

describe("parseGithubRef", () => {
  it.each([
    ["", null],
    ["   ", null],
    ["my-org", { owner: "my-org", repo: null }],
    ["my-org/my-repo", { owner: "my-org", repo: "my-repo" }],
    [" my-org/my.repo_1 ", { owner: "my-org", repo: "my.repo_1" }],
    ["my-org/", { owner: "my-org", repo: null }],
    ["https://github.com/my-org/my-repo", { owner: "my-org", repo: "my-repo" }],
    [
      "https://github.com/my-org/my-repo/issues/12",
      { owner: "my-org", repo: "my-repo" },
    ],
    [
      "https://github.com/my-org/my-repo.git",
      { owner: "my-org", repo: "my-repo" },
    ],
    ["github.com/my-org", { owner: "my-org", repo: null }],
    [
      "https://github.com/my-org/my-repo?tab=readme#x",
      { owner: "my-org", repo: "my-repo" },
    ],
  ])("%j → %j", (input, expected) => {
    expect(parseGithubRef(input)).toEqual({ ok: true, value: expected });
  });

  it.each([
    ["-org", "GitHub の組織名が正しくありません"],
    ["my org", "GitHub の組織名が正しくありません"],
    ["a".repeat(40), "GitHub の組織名が正しくありません"],
    ["my-org/re po", "GitHub のリポジトリ名が正しくありません"],
    ["my-org/..", "GitHub のリポジトリ名が正しくありません"],
    ["my-org/repo/extra", "GitHub は「組織/リポジトリ」の形で入力してください"],
    [
      "https://gitlab.com/my-org/repo",
      "GitHub の URL か「組織/リポジトリ」で入力してください",
    ],
  ])("%j は弾く", (input, error) => {
    expect(parseGithubRef(input)).toEqual({ ok: false, error });
  });
});

describe("formatGithubRef / githubUrl", () => {
  it("組織だけ・リポジトリ付きの両方を表示と URL にする", () => {
    expect(formatGithubRef({ owner: "o", repo: null })).toBe("o");
    expect(formatGithubRef({ owner: "o", repo: "r" })).toBe("o/r");
    expect(githubUrl({ owner: "o", repo: null })).toBe("https://github.com/o");
    expect(githubUrl({ owner: "o", repo: "r.js" })).toBe(
      "https://github.com/o/r.js",
    );
  });
});
