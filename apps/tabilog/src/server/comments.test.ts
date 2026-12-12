import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  createComment,
  createEntry,
  createTrip,
  listComments,
  upsertUser,
} from "@/db/queries";
import { buildThreads } from "@/lib/comments";
import { createTestEnv, type TestEnv } from "@/test/d1";
import { postComment, removeComment } from "./comments";

let t: TestEnv;
beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  await t.truncate();
  const user = await upsertUser(t.db, {
    email: "tester@example.com",
    name: "Tester",
    image: null,
  });
  const trip = await createTrip(
    t.db,
    {
      name: "台湾旅行",
      currencies: [{ code: "TWD", rateToJpy: 4.7 }],
      areas: [],
    },
    user.id,
  );
  await createEntry(
    t.db,
    trip.id,
    { kind: "food", title: "小籠包", happenedAt: "2026-03-01T12:30" },
    user.id,
  );
  // 別の記録（返信先の取り違えを検出するため）
  await createEntry(
    t.db,
    trip.id,
    { kind: "food", title: "牛肉麺", happenedAt: "2026-03-02T12:30" },
    user.id,
  );
});

/** 画面が送る本文。返信先が無いときは null */
const post = (entryId: number, body: string, parentId: number | null = null) =>
  postComment(t.db, 1, 1, entryId, { body, parentId });

describe("postComment", () => {
  it("コメントを投稿して投稿者を残す", async () => {
    const posted = await post(1, "美味しそう");
    expect(posted).toEqual({ ok: true, data: { id: 1 } });

    const [comment] = await listComments(t.db, 1);
    expect(comment).toMatchObject({
      body: "美味しそう",
      authorId: 1,
      parentId: null,
    });
    expect(comment.author.name).toBe("Tester");
  });

  it("返信はスレッドにぶら下がる", async () => {
    await post(1, "親");
    await post(1, "返信", 1);

    const threads = buildThreads(await listComments(t.db, 1));
    expect(threads).toHaveLength(1);
    expect(threads[0].replies.map((r) => r.body)).toEqual(["返信"]);
  });

  it("別の記録のコメントを親に指定してもトップレベルとして扱う", async () => {
    await post(2, "別の記録のコメント");
    await post(1, "迷子の返信", 1);

    const [comment] = await listComments(t.db, 1);
    expect(comment.parentId).toBeNull();
  });

  it.each([
    ["本文が空", "   ", /コメントを入力/],
    ["本文が長すぎる", "あ".repeat(2001), /長すぎます/],
  ])("%s なら投稿しない", async (_name, body, pattern) => {
    const posted = await post(1, body);
    expect(posted.ok).toBe(false);
    if (!posted.ok) expect(posted.error).toMatch(pattern);
    expect(await listComments(t.db, 1)).toHaveLength(0);
  });

  it("存在しない記録にはコメントできない", async () => {
    const posted = await post(999, "やあ");
    expect(posted).toEqual({ ok: false, error: "記録が見つかりません" });
  });

  it("別の旅行の記録にはコメントできない", async () => {
    const posted = await postComment(t.db, 1, 2, 1, {
      body: "やあ",
      parentId: null,
    });
    expect(posted).toEqual({ ok: false, error: "記録が見つかりません" });
  });
});

describe("removeComment", () => {
  it("自分のコメントは返信ごと消せる", async () => {
    await post(1, "親");
    await post(1, "返信", 1);

    expect(await removeComment(t.db, 1, 1, 1)).toEqual({
      ok: true,
      data: null,
    });
    expect(await listComments(t.db, 1)).toHaveLength(0);
  });

  it("他の人のコメントは消せない", async () => {
    const other = await upsertUser(t.db, {
      email: "other@example.com",
      name: "Other",
      image: null,
    });
    await createComment(t.db, { entryId: 1, body: "他人のコメント" }, other.id);

    const removed = await removeComment(t.db, 1, 1, 1);
    expect(removed.ok).toBe(false);
    if (!removed.ok) expect(removed.error).toMatch(/他の人のコメント/);
    expect(await listComments(t.db, 1)).toHaveLength(1);
  });

  it("存在しないコメント ID は無視する", async () => {
    expect(await removeComment(t.db, 1, 1, 999)).toEqual({
      ok: true,
      data: null,
    });
  });

  it("別の記録のコメントは消せない（無視する）", async () => {
    await post(1, "親");
    expect(await removeComment(t.db, 1, 2, 1)).toEqual({
      ok: true,
      data: null,
    });
    expect(await listComments(t.db, 1)).toHaveLength(1);
  });
});
