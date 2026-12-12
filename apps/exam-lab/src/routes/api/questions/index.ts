import { desc, eq } from "drizzle-orm";
import { defineHandler } from "void";
import { getDb } from "@/db";
import {
  categories,
  choices,
  examSessions,
  exams,
  groups,
  questions,
} from "@/db/schema";
import { errorJson, readJsonObject, requireApiUser } from "@/server/api";
import { parseChoices } from "@/server/question-input";

/** 登録 */
export const POST = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  try {
    const body = await readJsonObject(c);
    const title = body?.title;
    const questionBody = body?.body;
    const explanation = body?.explanation;
    const choiceList = parseChoices(body?.choices);

    // ---- validation ----
    if (
      typeof title !== "string" ||
      title === "" ||
      typeof questionBody !== "string" ||
      questionBody === "" ||
      choiceList === undefined
    ) {
      return errorJson(c, "invalid-request", 400);
    }

    if (choiceList.length < 2) return errorJson(c, "choices-too-few", 400);

    if (choiceList.filter((choice) => choice.isCorrect).length !== 1)
      return errorJson(c, "invalid-correct-answer-count", 400);

    // 省略したときは列の既定値（1）になる。null などの不正な値は 400 で断る
    // （旧版は NOT NULL 制約に当たって 500 になっていた）
    const examId = optionalId(body?.examId);
    const examSessionId = optionalId(body?.examSessionId);
    if (examId === null || examSessionId === null)
      return errorJson(c, "invalid-request", 400);

    // ---- 仮データ（後で差し替え）----
    const categoryId = 1;
    const createdBy = "system";

    const db = await getDb();
    const [question] = await db
      .insert(questions)
      .values({
        title,
        body: questionBody,
        explanation: typeof explanation === "string" ? explanation : undefined,
        categoryId,
        examId,
        examSessionId,
        createdBy,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      })
      .returning({ id: questions.id });

    await db.insert(choices).values(
      choiceList.map((choice) => ({
        questionId: question.id,
        text: choice.text,
        isCorrect: choice.isCorrect ? 1 : 0,
      })),
    );

    return c.json({ id: question.id }, 201);
  } catch (err) {
    console.error(err);
    return errorJson(c, "internal-server-error", 500);
  }
});

/** 省略なら undefined、正の整数ならその値、それ以外は null */
function optionalId(value: unknown): number | undefined | null {
  if (value === undefined) return undefined;
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : null;
}

/**
 * GET /api/questions
 * 問題一覧取得
 */
export const GET = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  try {
    const items = await (
      await getDb()
    )
      .select({
        id: questions.id,
        title: questions.title,
        categoryId: questions.categoryId,
        createdAt: questions.createdAt,
        categoryName: categories.name,
        groupName: groups.name,
        examName: exams.name,
        examSession: examSessions.name,
      })
      .from(questions)
      .innerJoin(exams, eq(questions.examId, exams.id))
      .innerJoin(examSessions, eq(questions.examSessionId, examSessions.id))
      .leftJoin(categories, eq(questions.categoryId, categories.id))
      .leftJoin(groups, eq(categories.groupId, groups.id))
      .orderBy(desc(questions.createdAt))
      .limit(50);

    return c.json({ items });
  } catch (err) {
    console.error(err);
    return errorJson(c, "internal-server-error", 500);
  }
});
