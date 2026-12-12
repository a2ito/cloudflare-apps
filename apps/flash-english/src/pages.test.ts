import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  createDeck,
  createSentences,
  getSentence,
  listDecksWithStats,
  listSentences,
  upsertUser,
} from "@/db/queries";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));
vi.mock("@/lib/date", async (orig) => ({
  ...(await orig<typeof import("@/lib/date")>()),
  today: () => "2026-10-12",
}));

const home = await import("@/pages/index.server");
const deckPage = await import("@/pages/decks/[id].server");
const editPage = await import("@/pages/sentences/[id]/edit.server");
const practicePage = await import("@/pages/practice.server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
const run = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await (handler as Handler)(c as never)) as Response | undefined;

/** 成功したアクションは何も返さない（Void が 204 にして loader を読み直す。バリデータ付きは 204 を返す） */
const succeeded = (response: Response | undefined) =>
  response === undefined || response.status === 204;

/** loader の戻り値（Response ではなくデータ）を取り出す */
const data = async <T>(handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await run(handler, c)) as unknown as T;

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  await t.truncate();
  await upsertUser(t.db, {
    email: testUser.email,
    name: testUser.name,
    image: null,
  });
});

async function myDeck(name = "章1") {
  const deck = await createDeck(t.db, 1, name);
  if (!deck) throw new Error("セットを作れなかった");
  return deck.id;
}

async function otherUser() {
  return upsertUser(t.db, {
    email: "other@example.com",
    name: null,
    image: null,
  });
}

/** 入れ子の中も含めて、キー名を全部集める */
const keys = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.flatMap(keys)
    : v !== null && typeof v === "object"
      ? Object.entries(v).flatMap(([k, x]) => [k, ...keys(x)])
      : [];
const userIdKeys = (v: unknown) => keys(v).filter((k) => /^user_?id$/i.test(k));

describe("セット（/）", () => {
  it("セットを作る。前後の空白は取る", async () => {
    const response = await run(
      home.actions.addDeck,
      fakeContext({ user: testUser, body: { name: " 章1 " } }),
    );
    expect(succeeded(response)).toBe(true);
    expect(
      (await listDecksWithStats(t.db, 1, "2026-10-12")).map((d) => d.name),
    ).toEqual(["章1"]);
  });

  it("同じ名前は断る", async () => {
    await myDeck("章1");
    const response = await run(
      home.actions.addDeck,
      fakeContext({ user: testUser, body: { name: "章1" } }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("「章1」は既にあります");
  });

  it("空の名前は断る", async () => {
    const response = await run(
      home.actions.addDeck,
      fakeContext({ user: testUser, body: { name: "" } }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("セット名を入力してください");
  });

  it("未ログインなら 401 で、作らない", async () => {
    const response = await run(
      home.actions.addDeck,
      fakeContext({ user: null, body: { name: "章1" } }),
    );
    expect(response?.status).toBe(401);
    expect(await listDecksWithStats(t.db, 1, "2026-10-12")).toEqual([]);
  });

  describe("loader", () => {
    it("自分のセットだけを、文の数と今日の数つきで返す", async () => {
      const mine = await myDeck("章1");
      await createSentences(
        t.db,
        1,
        mine,
        [
          { ja: "あ", en: "a" },
          { ja: "い", en: "i" },
        ],
        "2026-10-12",
      );
      const other = await otherUser();
      await createDeck(t.db, other.id, "他人");

      const result = await data<{ decks: unknown[] }>(
        home.loader,
        fakeContext({ user: testUser }),
      );
      expect(result.decks).toEqual([
        { id: mine, name: "章1", total: 2, due: 2 },
      ]);
    });

    it("戻り値のどこにも userId を含めない（入れ子も含む。ブラウザに渡るため）", async () => {
      await myDeck();
      const result = await run(home.loader, fakeContext({ user: testUser }));
      expect(keys(result)).toContain("name"); // 空の戻り値で素通りしていないこと
      expect(userIdKeys(result)).toEqual([]);
    });

    it("未ログインなら /login へ送り、セットは渡さない", async () => {
      const response = await run(home.loader, fakeContext({ user: null }));
      expect(response).toBeInstanceOf(Response);
      expect(response?.headers.get("location")).toBe("/login");
    });
  });
});

describe("セットの画面（/decks/[id]）", () => {
  const ctx = (
    deckId: number,
    options: { body?: unknown; user?: typeof testUser | null } = {},
  ) =>
    fakeContext({
      user: options.user === undefined ? testUser : options.user,
      params: { id: String(deckId) },
      body: options.body,
    });

  describe("addSentence", () => {
    it("1 文を登録する。空のメモは null にする", async () => {
      const deckId = await myDeck();
      const response = await run(
        deckPage.actions.addSentence,
        ctx(deckId, {
          body: { ja: "私は学生です。", en: "I am a student.", note: "" },
        }),
      );
      expect(succeeded(response)).toBe(true);
      expect(await listSentences(t.db, 1, deckId)).toMatchObject([
        {
          ja: "私は学生です。",
          en: "I am a student.",
          note: null,
          dueOn: "2026-10-12",
        },
      ]);
    });

    it.each([
      [{ ja: " " }, "日本文を入力してください"],
      [{ en: "" }, "英文を入力してください"],
      [{ en: "a".repeat(501) }, "英文は 500 文字までです"],
    ])(
      "不正な入力 %o は登録せず、422 でメッセージを返す",
      async (override, error) => {
        const deckId = await myDeck();
        const response = await run(
          deckPage.actions.addSentence,
          ctx(deckId, { body: { ja: "あ", en: "a", note: "", ...override } }),
        );
        expect(response?.status).toBe(422);
        expect(await response?.text()).toBe(error);
        expect(await listSentences(t.db, 1, deckId)).toEqual([]);
      },
    );

    it("他人のセットには登録できない", async () => {
      const other = await otherUser();
      const theirs = await createDeck(t.db, other.id, "他人");
      const response = await run(
        deckPage.actions.addSentence,
        ctx(theirs!.id, { body: { ja: "あ", en: "a", note: "" } }),
      );
      expect(response?.status).toBe(422);
      expect(await response?.text()).toBe("セットが見つかりません");
      expect(await listSentences(t.db, other.id, theirs!.id)).toEqual([]);
    });

    it("未ログインなら 401 で、登録しない", async () => {
      const deckId = await myDeck();
      const response = await run(
        deckPage.actions.addSentence,
        ctx(deckId, { user: null, body: { ja: "あ", en: "a", note: "" } }),
      );
      expect(response?.status).toBe(401);
      expect(await listSentences(t.db, 1, deckId)).toEqual([]);
    });
  });

  describe("addBulk", () => {
    it("まとめて登録する。崩れた行があれば何も登録しない", async () => {
      const deckId = await myDeck();
      const broken = await run(
        deckPage.actions.addBulk,
        ctx(deckId, { body: { text: "あ\tA\nい" } }),
      );
      expect(broken?.status).toBe(422);
      expect(await broken?.text()).toBe(
        "2 行目: 日本文と英文をタブで区切ってください",
      );
      expect(await listSentences(t.db, 1, deckId)).toEqual([]);

      const ok = await run(
        deckPage.actions.addBulk,
        ctx(deckId, { body: { text: "あ\tA\nい\tI" } }),
      );
      expect(succeeded(ok)).toBe(true);
      expect((await listSentences(t.db, 1, deckId)).map((s) => s.en)).toEqual([
        "A",
        "I",
      ]);
    });

    it("他人のセットには登録できない", async () => {
      const other = await otherUser();
      const theirs = await createDeck(t.db, other.id, "他人");
      const response = await run(
        deckPage.actions.addBulk,
        ctx(theirs!.id, { body: { text: "あ\tA" } }),
      );
      expect(response?.status).toBe(422);
      expect(await response?.text()).toBe("セットが見つかりません");
    });
  });

  describe("rename", () => {
    it("名前を変える", async () => {
      const id = await myDeck();
      const response = await run(
        deckPage.actions.rename,
        ctx(id, { body: { name: "Lesson 1" } }),
      );
      expect(succeeded(response)).toBe(true);
      expect(
        (await listDecksWithStats(t.db, 1, "2026-10-12")).map((d) => d.name),
      ).toEqual(["Lesson 1"]);
    });

    it("同じ名前のセットがあれば断る", async () => {
      await myDeck("章1");
      const id = await myDeck("章2");
      const response = await run(
        deckPage.actions.rename,
        ctx(id, { body: { name: "章1" } }),
      );
      expect(response?.status).toBe(422);
      expect(await response?.text()).toBe("「章1」は既にあります");
    });
  });

  describe("deleteDeck", () => {
    it("消して一覧へ戻る", async () => {
      const id = await myDeck();
      const response = await run(deckPage.actions.deleteDeck, ctx(id));
      expect(response?.headers.get("location")).toBe("/");
      expect(await listDecksWithStats(t.db, 1, "2026-10-12")).toEqual([]);
    });

    it("他人のセットは消さない", async () => {
      const other = await otherUser();
      const theirs = await createDeck(t.db, other.id, "他人");
      await run(deckPage.actions.deleteDeck, ctx(theirs!.id));
      expect(
        await listDecksWithStats(t.db, other.id, "2026-10-12"),
      ).toHaveLength(1);
    });

    it("未ログインなら 401 で、消さない", async () => {
      const id = await myDeck();
      const response = await run(
        deckPage.actions.deleteDeck,
        ctx(id, { user: null }),
      );
      expect(response?.status).toBe(401);
      expect(await listDecksWithStats(t.db, 1, "2026-10-12")).toHaveLength(1);
    });
  });

  describe("deleteSentence", () => {
    it("消す", async () => {
      const deckId = await myDeck();
      await createSentences(
        t.db,
        1,
        deckId,
        [{ ja: "あ", en: "a" }],
        "2026-10-12",
      );
      const [s] = await listSentences(t.db, 1, deckId);
      const response = await run(
        deckPage.actions.deleteSentence,
        ctx(deckId, { body: { id: s.id } }),
      );
      expect(succeeded(response)).toBe(true);
      expect(await listSentences(t.db, 1, deckId)).toEqual([]);
    });

    it("他人の文は消さない", async () => {
      const other = await otherUser();
      const theirs = await createDeck(t.db, other.id, "他人");
      await createSentences(
        t.db,
        other.id,
        theirs!.id,
        [{ ja: "あ", en: "a" }],
        "2026-10-12",
      );
      const [s] = await listSentences(t.db, other.id, theirs!.id);
      const deckId = await myDeck();
      await run(
        deckPage.actions.deleteSentence,
        ctx(deckId, { body: { id: s.id } }),
      );
      expect(await listSentences(t.db, other.id, theirs!.id)).toHaveLength(1);
    });

    it.each([{ id: "abc" }, { id: 0 }])("不正な ID %o は 400", async (body) => {
      const deckId = await myDeck();
      const response = await run(
        deckPage.actions.deleteSentence,
        ctx(deckId, { body }),
      );
      expect(response?.status).toBe(400);
    });

    it("未ログインなら 401 で、消さない", async () => {
      const deckId = await myDeck();
      await createSentences(
        t.db,
        1,
        deckId,
        [{ ja: "あ", en: "a" }],
        "2026-10-12",
      );
      const [s] = await listSentences(t.db, 1, deckId);
      const response = await run(
        deckPage.actions.deleteSentence,
        ctx(deckId, { user: null, body: { id: s.id } }),
      );
      expect(response?.status).toBe(401);
      expect(await listSentences(t.db, 1, deckId)).toHaveLength(1);
    });
  });

  describe("loader", () => {
    it("セットと文を返す。今日の日付も決めて渡す", async () => {
      const deckId = await myDeck("章1");
      await createSentences(
        t.db,
        1,
        deckId,
        [{ ja: "あ", en: "a", note: "メモ" }],
        "2026-10-12",
      );
      const result = await data<{
        deck: { id: number; name: string };
        sentences: { ja: string; note: string | null }[];
        todayStr: string;
      }>(deckPage.loader, ctx(deckId));
      expect(result.deck).toEqual({ id: deckId, name: "章1" });
      expect(result.sentences).toMatchObject([{ ja: "あ", note: "メモ" }]);
      expect(result.todayStr).toBe("2026-10-12");
    });

    it("戻り値のどこにも userId を含めない（入れ子も含む。ブラウザに渡るため）", async () => {
      const deckId = await myDeck();
      await createSentences(
        t.db,
        1,
        deckId,
        [{ ja: "あ", en: "a" }],
        "2026-10-12",
      );
      const result = await run(deckPage.loader, ctx(deckId));
      expect(keys(result)).toContain("ja"); // 空の戻り値で素通りしていないこと
      expect(userIdKeys(result)).toEqual([]);
    });

    it("他人のセット・無いセット・不正な ID は 404", async () => {
      const other = await otherUser();
      const theirs = await createDeck(t.db, other.id, "他人");
      for (const id of [String(theirs!.id), "999", "abc"]) {
        const response = await run(
          deckPage.loader,
          fakeContext({ user: testUser, params: { id } }),
        );
        expect(response?.status).toBe(404);
      }
    });

    it("未ログインなら /login へ送る", async () => {
      const deckId = await myDeck();
      const response = await run(deckPage.loader, ctx(deckId, { user: null }));
      expect(response?.headers.get("location")).toBe("/login");
    });
  });
});

describe("文の編集（/sentences/[id]/edit）", () => {
  async function mySentence(deckId: number) {
    await createSentences(
      t.db,
      1,
      deckId,
      [{ ja: "あ", en: "a" }],
      "2026-10-12",
    );
    const [s] = await listSentences(t.db, 1, deckId);
    return s;
  }
  const ctx = (
    id: number,
    options: { body?: unknown; user?: typeof testUser | null } = {},
  ) =>
    fakeContext({
      user: options.user === undefined ? testUser : options.user,
      params: { id: String(id) },
      body: options.body,
    });

  it("直してセットの画面へ戻る", async () => {
    const deckId = await myDeck();
    const s = await mySentence(deckId);
    const response = await run(
      editPage.actions.update,
      ctx(s.id, {
        body: { deckId: String(deckId), ja: "あ", en: "A", note: "大文字" },
      }),
    );
    expect(response?.headers.get("location")).toBe(`/decks/${deckId}`);
    expect(await getSentence(t.db, 1, s.id)).toMatchObject({
      en: "A",
      note: "大文字",
    });
  });

  it("別の自分のセットへ移せる", async () => {
    const from = await myDeck("章1");
    const to = await myDeck("章2");
    const s = await mySentence(from);
    const response = await run(
      editPage.actions.update,
      ctx(s.id, {
        body: { deckId: String(to), ja: "あ", en: "a", note: "" },
      }),
    );
    expect(response?.headers.get("location")).toBe(`/decks/${to}`);
    expect(await getSentence(t.db, 1, s.id)).toMatchObject({ deckId: to });
  });

  it("他人のセットへは移せない", async () => {
    const other = await otherUser();
    const theirs = await createDeck(t.db, other.id, "他人");
    const deckId = await myDeck();
    const s = await mySentence(deckId);
    const response = await run(
      editPage.actions.update,
      ctx(s.id, {
        body: { deckId: String(theirs!.id), ja: "あ", en: "a", note: "" },
      }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("文かセットが見つかりません");
    expect(await getSentence(t.db, 1, s.id)).toMatchObject({ deckId });
  });

  it("不正な入力は直さず、422 でメッセージを返す", async () => {
    const deckId = await myDeck();
    const s = await mySentence(deckId);
    const response = await run(
      editPage.actions.update,
      ctx(s.id, {
        body: { deckId: String(deckId), ja: "", en: "a", note: "" },
      }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("日本文を入力してください");
  });

  it("未ログインなら 401 で、直さない", async () => {
    const deckId = await myDeck();
    const s = await mySentence(deckId);
    const response = await run(
      editPage.actions.update,
      ctx(s.id, {
        user: null,
        body: { deckId: String(deckId), ja: "い", en: "a", note: "" },
      }),
    );
    expect(response?.status).toBe(401);
    expect(await getSentence(t.db, 1, s.id)).toMatchObject({ ja: "あ" });
  });

  describe("loader", () => {
    it("文と、移し先に選べる自分のセットを返す。userId は含めない", async () => {
      const deckId = await myDeck("章1");
      await myDeck("章2");
      const other = await otherUser();
      await createDeck(t.db, other.id, "他人");
      const s = await mySentence(deckId);
      const result = await data<{
        sentence: { id: number; deckId: number };
        decks: { name: string }[];
      }>(editPage.loader, ctx(s.id));
      expect(result.sentence).toMatchObject({ id: s.id, deckId });
      expect(result.decks.map((d) => d.name)).toEqual(["章1", "章2"]);
      expect(userIdKeys(result)).toEqual([]);
    });

    it("他人の文・無い文・不正な ID は 404", async () => {
      const other = await otherUser();
      const theirs = await createDeck(t.db, other.id, "他人");
      await createSentences(
        t.db,
        other.id,
        theirs!.id,
        [{ ja: "あ", en: "a" }],
        "2026-10-12",
      );
      const [s] = await listSentences(t.db, other.id, theirs!.id);
      for (const id of [String(s.id), "999", "abc"]) {
        const response = await run(
          editPage.loader,
          fakeContext({ user: testUser, params: { id } }),
        );
        expect(response?.status).toBe(404);
      }
    });

    it("未ログインなら /login へ送る", async () => {
      const response = await run(
        editPage.loader,
        fakeContext({ user: null, params: { id: "1" } }),
      );
      expect(response?.headers.get("location")).toBe("/login");
    });
  });
});

describe("練習（/practice）", () => {
  async function seed() {
    const deckId = await myDeck();
    await createSentences(
      t.db,
      1,
      deckId,
      [{ ja: "あ", en: "a" }],
      "2026-10-12",
    );
    const [s] = await listSentences(t.db, 1, deckId);
    return { deckId, id: s.id };
  }

  describe("review", () => {
    it("○×を今日の日付で記録する", async () => {
      const { id } = await seed();
      const response = await run(
        practicePage.actions.review,
        fakeContext({ user: testUser, body: { id, correct: true } }),
      );
      expect(succeeded(response)).toBe(true);
      expect(await getSentence(t.db, 1, id)).toMatchObject({
        streak: 1,
        dueOn: "2026-10-13",
        lastReviewedOn: "2026-10-12",
      });
    });

    it.each([
      ["1", true],
      [1, "true"],
      [-1, true],
    ])(
      "ブラウザから不正な値（%o, %o）で呼ばれたら記録しない",
      async (id, correct) => {
        const seeded = await seed();
        const response = await run(
          practicePage.actions.review,
          fakeContext({ user: testUser, body: { id, correct } }),
        );
        expect(response?.status).toBe(422);
        expect(await response?.text()).toBe("記録する内容が不正です");
        expect(await getSentence(t.db, 1, seeded.id)).toMatchObject({
          streak: 0,
        });
      },
    );

    it("無い文なら失敗を知らせる", async () => {
      const response = await run(
        practicePage.actions.review,
        fakeContext({ user: testUser, body: { id: 999, correct: true } }),
      );
      expect(response?.status).toBe(422);
      expect(await response?.text()).toBe("文が見つかりません");
    });

    it("他人の文は記録しない", async () => {
      const other = await otherUser();
      const theirs = await createDeck(t.db, other.id, "他人");
      await createSentences(
        t.db,
        other.id,
        theirs!.id,
        [{ ja: "あ", en: "a" }],
        "2026-10-12",
      );
      const [s] = await listSentences(t.db, other.id, theirs!.id);
      const response = await run(
        practicePage.actions.review,
        fakeContext({ user: testUser, body: { id: s.id, correct: true } }),
      );
      expect(response?.status).toBe(422);
      expect(await getSentence(t.db, other.id, s.id)).toMatchObject({
        streak: 0,
      });
    });

    it("未ログインなら 401 で、記録しない", async () => {
      const { id } = await seed();
      const response = await run(
        practicePage.actions.review,
        fakeContext({ user: null, body: { id, correct: true } }),
      );
      expect(response?.status).toBe(401);
      expect(await getSentence(t.db, 1, id)).toMatchObject({ streak: 0 });
    });
  });

  describe("loader", () => {
    it("自分の文から出題する。userId は含めない", async () => {
      await seed();
      const other = await otherUser();
      const theirs = await createDeck(t.db, other.id, "他人");
      await createSentences(
        t.db,
        other.id,
        theirs!.id,
        [{ ja: "他人の文", en: "x" }],
        "2026-10-12",
      );
      const result = await data<{
        deck: unknown;
        questions: { ja: string }[];
      }>(practicePage.loader, fakeContext({ user: testUser }));
      expect(result.deck).toBeNull();
      expect(result.questions.map((q) => q.ja)).toEqual(["あ"]);
      expect(userIdKeys(result)).toEqual([]);
    });

    it("?deck= でセットを絞る。ID として読めなければ全セット", async () => {
      const { deckId } = await seed();
      const second = await myDeck("章2");
      await createSentences(
        t.db,
        1,
        second,
        [{ ja: "い", en: "i" }],
        "2026-10-12",
      );

      const only = await data<{
        deck: { id: number; name: string } | null;
        questions: { ja: string }[];
      }>(
        practicePage.loader,
        fakeContext({ user: testUser, query: { deck: String(deckId) } }),
      );
      expect(only.deck).toEqual({ id: deckId, name: "章1" });
      expect(only.questions.map((q) => q.ja)).toEqual(["あ"]);

      const all = await data<{ questions: unknown[] }>(
        practicePage.loader,
        fakeContext({ user: testUser, query: { deck: "abc" } }),
      );
      expect(all.questions).toHaveLength(2);
    });

    it("他人のセット・無いセットは 404", async () => {
      const other = await otherUser();
      const theirs = await createDeck(t.db, other.id, "他人");
      for (const deck of [String(theirs!.id), "999"]) {
        const response = await run(
          practicePage.loader,
          fakeContext({ user: testUser, query: { deck } }),
        );
        expect(response?.status).toBe(404);
      }
    });

    it("未ログインなら /login へ送る", async () => {
      const response = await run(
        practicePage.loader,
        fakeContext({ user: null }),
      );
      expect(response?.headers.get("location")).toBe("/login");
    });
  });
});
