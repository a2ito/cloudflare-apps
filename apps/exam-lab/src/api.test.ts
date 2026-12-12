import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { choices, examSessions, exams, questions } from "@/db/schema";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const examsRoute = await import("@/routes/api/exams");
const groupsRoute = await import("@/routes/api/categories/groups");
const categoriesRoute = await import("@/routes/api/categories/categories");
const categoryExamsRoute = await import("@/routes/api/categories/exams");
const sessionsRoute = await import("@/routes/api/exam-sessions/index");
const sessionRoute = await import("@/routes/api/exam-sessions/[id]");
const questionsRoute = await import("@/routes/api/questions/index");
const questionRoute = await import("@/routes/api/questions/[id]");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
type Options = Parameters<typeof fakeContext>[0];
const call = async (
  handler: unknown,
  options: Partial<Options> = {},
): Promise<{ status: number; json: unknown }> => {
  const response = (await (handler as Handler)(
    fakeContext({ user: testUser, ...options }) as never,
  )) as Response;
  return {
    status: response.status,
    json: await response.json().catch(() => undefined),
  };
};

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  await t.truncate();
});

const twoChoices = [
  { text: "ア", isCorrect: true },
  { text: "イ", isCorrect: false },
];

/** 試験と日程を 1 件ずつ作る（問題は両方に紐づく） */
async function seedExam() {
  const [exam] = await t.db
    .insert(exams)
    .values({ name: "基本情報技術者試験" })
    .returning();
  const [session] = await t.db
    .insert(examSessions)
    .values({ examId: exam.id, name: "2025年 春期" })
    .returning();
  return { exam, session };
}

describe("未ログイン", () => {
  it.each([
    ["exams GET", examsRoute.GET],
    ["exams POST", examsRoute.POST],
    ["groups GET", groupsRoute.GET],
    ["groups POST", groupsRoute.POST],
    ["categories GET", categoriesRoute.GET],
    ["categories POST", categoriesRoute.POST],
    ["categories/exams GET", categoryExamsRoute.GET],
    ["exam-sessions GET", sessionsRoute.GET],
    ["exam-sessions POST", sessionsRoute.POST],
    ["exam-sessions/:id PUT", sessionRoute.PUT],
    ["exam-sessions/:id DELETE", sessionRoute.DELETE],
    ["questions GET", questionsRoute.GET],
    ["questions POST", questionsRoute.POST],
    ["questions/:id GET", questionRoute.GET],
    ["questions/:id PUT", questionRoute.PUT],
    ["questions/:id DELETE", questionRoute.DELETE],
  ])("%s は 401", async (_name, handler) => {
    expect(await call(handler, { user: null, params: { id: "1" } })).toEqual({
      status: 401,
      json: { error: "Unauthorized" },
    });
  });
});

describe("試験", () => {
  it("登録して一覧に出る", async () => {
    const created = await call(examsRoute.POST, { body: { name: "簿記" } });
    expect(created.status).toBe(201);
    expect(created.json).toMatchObject({ name: "簿記" });

    expect(await call(examsRoute.GET)).toEqual({
      status: 200,
      json: { items: [{ id: 1, name: "簿記" }] },
    });
    expect(await call(categoryExamsRoute.GET)).toMatchObject({
      json: { items: [{ name: "簿記" }] },
    });
  });

  it.each([{}, { name: "" }, { name: 1 }])(
    "名前が不正なら 400 (%j)",
    async (body) => {
      expect(await call(examsRoute.POST, { body })).toEqual({
        status: 400,
        json: { error: "invalid" },
      });
    },
  );

  it("壊れた JSON は 400", async () => {
    expect((await call(examsRoute.POST, { rawBody: "{" })).status).toBe(400);
  });
});

describe("分類", () => {
  it("大分類・小分類を登録し、親で絞って取れる", async () => {
    const { exam } = await seedExam();
    const group = await call(groupsRoute.POST, {
      body: { examId: exam.id, name: "テクノロジ系" },
    });
    expect(group.status).toBe(201);
    const groupId = (group.json as { id: number }).id;
    expect(
      (
        await call(categoriesRoute.POST, {
          body: { groupId, name: "基礎理論" },
        })
      ).status,
    ).toBe(201);

    expect(
      await call(groupsRoute.GET, { query: { examId: String(exam.id) } }),
    ).toMatchObject({ json: { items: [{ name: "テクノロジ系" }] } });
    expect(
      await call(categoriesRoute.GET, { query: { groupId: String(groupId) } }),
    ).toMatchObject({ json: { items: [{ name: "基礎理論" }] } });
    // 別の親には出ない。親の指定が無い・数でないときは空
    expect(
      await call(groupsRoute.GET, { query: { examId: "999" } }),
    ).toMatchObject({ json: { items: [] } });
    expect(await call(groupsRoute.GET)).toMatchObject({ json: { items: [] } });
  });

  it("必須項目が無ければ 400", async () => {
    expect((await call(groupsRoute.POST, { body: { name: "x" } })).status).toBe(
      400,
    );
    expect(
      (await call(categoriesRoute.POST, { body: { groupId: 1 } })).status,
    ).toBe(400);
  });
});

describe("試験日程", () => {
  it("examId が無い一覧は 400", async () => {
    expect(await call(sessionsRoute.GET)).toEqual({
      status: 400,
      json: { error: "examId-required" },
    });
  });

  it("登録・更新・削除。更新は名前・試験・メモだけを書き換える", async () => {
    const { exam, session } = await seedExam();
    const created = await call(sessionsRoute.POST, {
      body: { examId: exam.id, name: "2025年 秋期", note: "メモ" },
    });
    expect(created.status).toBe(201);
    const id = (created.json as { id: number }).id;

    // id を書き換えようとしても無視される
    expect(
      await call(sessionRoute.PUT, {
        params: { id: String(id) },
        body: { id: session.id, name: "改名" },
      }),
    ).toEqual({ status: 200, json: { ok: true } });
    const listed = await call(sessionsRoute.GET, {
      query: { examId: String(exam.id) },
    });
    expect(listed.json).toMatchObject({
      items: [
        { id: session.id, name: "2025年 春期" },
        { id, name: "改名", note: "メモ" },
      ],
    });

    // 書き換えるものが無ければ 400
    expect(
      (
        await call(sessionRoute.PUT, {
          params: { id: String(id) },
          body: { id: 1 },
        })
      ).status,
    ).toBe(400);

    await call(sessionRoute.DELETE, { params: { id: String(id) } });
    expect(
      (await t.db.select().from(examSessions)).map((row) => row.id),
    ).toEqual([session.id]);

    // 数でない ID は 400（問題の API と揃える）
    expect(
      await call(sessionRoute.PUT, {
        params: { id: "abc" },
        body: { name: "改名" },
      }),
    ).toEqual({ status: 400, json: { error: "invalid-id" } });
    expect(await call(sessionRoute.DELETE, { params: { id: "abc" } })).toEqual({
      status: 400,
      json: { error: "invalid-id" },
    });
  });
});

describe("問題", () => {
  const base = (examId: number, examSessionId: number) => ({
    title: "問題 1",
    body: "本文",
    explanation: "解説",
    choices: twoChoices,
    examId,
    examSessionId,
  });

  it("登録して、一覧と詳細で読める", async () => {
    const { exam, session } = await seedExam();
    const created = await call(questionsRoute.POST, {
      body: base(exam.id, session.id),
    });
    expect(created.status).toBe(201);
    const id = (created.json as { id: number }).id;

    await t.d1.exec("INSERT INTO groups (exam_id, name) VALUES (1, 'g')");
    const list = await call(questionsRoute.GET);
    expect(list.json).toMatchObject({
      items: [
        {
          id,
          title: "問題 1",
          examName: "基本情報技術者試験",
          examSession: "2025年 春期",
        },
      ],
    });

    // 作成者（createdBy）などの内部の列はブラウザに返さない
    expect(JSON.stringify(list.json)).not.toMatch(/createdBy|userId|uid/);
    expect(
      JSON.stringify(
        (await call(questionRoute.GET, { params: { id: String(id) } })).json,
      ),
    ).not.toMatch(/createdBy|userId|uid/);

    expect(
      await call(questionRoute.GET, { params: { id: String(id) } }),
    ).toMatchObject({
      status: 200,
      json: {
        id,
        title: "問題 1",
        body: "本文",
        explanation: "解説",
        choices: [
          { text: "ア", isCorrect: 1 },
          { text: "イ", isCorrect: 0 },
        ],
      },
    });
  });

  it.each([
    [{ title: "" }, "invalid-request"],
    [{ body: "" }, "invalid-request"],
    [{ choices: "x" }, "invalid-request"],
    [{ choices: [{ text: 1, isCorrect: true }] }, "invalid-request"],
    [{ choices: [twoChoices[0]] }, "choices-too-few"],
    [
      {
        choices: [
          { text: "ア", isCorrect: true },
          { text: "イ", isCorrect: true },
        ],
      },
      "invalid-correct-answer-count",
    ],
    [
      {
        choices: [
          { text: "ア", isCorrect: false },
          { text: "イ", isCorrect: false },
        ],
      },
      "invalid-correct-answer-count",
    ],
    [{ examSessionId: null }, "invalid-request"],
  ])("入力が不正なら 400 (%j)", async (patch, error) => {
    const { exam, session } = await seedExam();
    expect(
      await call(questionsRoute.POST, {
        body: { ...base(exam.id, session.id), ...patch },
      }),
    ).toEqual({ status: 400, json: { error } });
    expect(await t.db.select().from(questions)).toEqual([]);
  });

  it("更新は選択肢を入れ替える。解説が空なら null", async () => {
    const { exam, session } = await seedExam();
    const created = await call(questionsRoute.POST, {
      body: base(exam.id, session.id),
    });
    const id = (created.json as { id: number }).id;

    const updated = await call(questionRoute.PUT, {
      params: { id: String(id) },
      body: {
        title: "改題",
        body: "新本文",
        explanation: "",
        choices: [
          { text: "A", isCorrect: false },
          { text: "B", isCorrect: false },
          { text: "C", isCorrect: true },
        ],
      },
    });
    expect(updated).toEqual({ status: 200, json: { ok: true } });

    const detail = await call(questionRoute.GET, {
      params: { id: String(id) },
    });
    expect(detail.json).toMatchObject({
      title: "改題",
      body: "新本文",
      explanation: null,
    });
    expect(
      (detail.json as { choices: { text: string }[] }).choices.map(
        (c) => c.text,
      ),
    ).toEqual(["A", "B", "C"]);
  });

  it("更新は、正解が無ければ 400、無い問題なら 404", async () => {
    const noCorrect = {
      title: "t",
      body: "b",
      choices: [{ text: "A", isCorrect: false }],
    };
    expect(
      await call(questionRoute.PUT, { params: { id: "1" }, body: noCorrect }),
    ).toEqual({ status: 400, json: { error: "no-correct-choice" } });
    expect(
      await call(questionRoute.PUT, {
        params: { id: "999" },
        body: { ...noCorrect, choices: twoChoices },
      }),
    ).toEqual({ status: 404, json: { error: "not-found" } });
  });

  it("削除は問題と選択肢を消す。無ければ 404、ID が数でなければ 400", async () => {
    const { exam, session } = await seedExam();
    const created = await call(questionsRoute.POST, {
      body: base(exam.id, session.id),
    });
    const id = (created.json as { id: number }).id;

    expect(
      await call(questionRoute.DELETE, { params: { id: String(id) } }),
    ).toEqual({ status: 200, json: { ok: true } });
    expect(await t.db.select().from(questions)).toEqual([]);
    expect(await t.db.select().from(choices)).toEqual([]);

    expect(
      await call(questionRoute.DELETE, { params: { id: String(id) } }),
    ).toEqual({ status: 404, json: { error: "not-found" } });
    expect(await call(questionRoute.GET, { params: { id: "abc" } })).toEqual({
      status: 400,
      json: { error: "invalid-id" },
    });
  });
});
