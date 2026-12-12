import { eq } from "drizzle-orm";
import { defineHandler } from "void";
import { getDb } from "@/db";
import { choices, questions } from "@/db/schema";
import { errorJson, readJsonObject, requireApiUser } from "@/server/api";
import { parseChoices } from "@/server/question-input";

/**
 * GET /api/questions/:id
 * 問題詳細 + 選択肢取得
 */
export const GET = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  try {
    const questionId = Number(c.req.param("id"));
    if (Number.isNaN(questionId)) return errorJson(c, "invalid-id", 400);

    const db = await getDb();

    // ---- 問題本体 ----
    const question = await db
      .select({
        id: questions.id,
        title: questions.title,
        body: questions.body,
        explanation: questions.explanation,
      })
      .from(questions)
      .where(eq(questions.id, questionId))
      .get();

    if (!question) return errorJson(c, "not-found", 404);

    // ---- 選択肢 ----
    const choiceList = await db
      .select({
        id: choices.id,
        text: choices.text,
        isCorrect: choices.isCorrect,
      })
      .from(choices)
      .where(eq(choices.questionId, questionId));

    return c.json({ ...question, choices: choiceList });
  } catch (err) {
    console.error(err);
    return errorJson(c, "internal-server-error", 500);
  }
});

/**
 * PUT /api/questions/:id
 * 問題更新
 */
export const PUT = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  try {
    const questionId = Number(c.req.param("id"));
    if (Number.isNaN(questionId)) return errorJson(c, "invalid-id", 400);

    const body = await readJsonObject(c);
    const title = body?.title;
    const questionBody = body?.body;
    const explanation = body?.explanation;
    const choiceData = parseChoices(body?.choices);

    if (
      typeof title !== "string" ||
      title === "" ||
      typeof questionBody !== "string" ||
      questionBody === "" ||
      choiceData === undefined
    ) {
      return errorJson(c, "invalid-input", 400);
    }

    if (!choiceData.some((choice) => choice.isCorrect))
      return errorJson(c, "no-correct-choice", 400);

    const db = await getDb();

    // ---- 存在確認 ----
    const exists = await db
      .select({ id: questions.id })
      .from(questions)
      .where(eq(questions.id, questionId))
      .get();

    if (!exists) return errorJson(c, "not-found", 404);

    // ---- 問題本体を更新 ----
    await db
      .update(questions)
      .set({
        title,
        body: questionBody,
        explanation:
          typeof explanation === "string" && explanation !== ""
            ? explanation
            : null,
        updatedAt: Date.now(),
      })
      .where(eq(questions.id, questionId));

    // ---- 既存の選択肢を全削除 ----
    await db.delete(choices).where(eq(choices.questionId, questionId));

    // ---- 新しい選択肢を挿入 ----
    if (choiceData.length > 0) {
      await db.insert(choices).values(
        choiceData.map((choice) => ({
          questionId,
          text: choice.text,
          // is_correct は integer カラム。POST 側（api/questions）と同じ扱いにする
          isCorrect: choice.isCorrect ? 1 : 0,
        })),
      );
    }

    return c.json({ ok: true });
  } catch (err) {
    console.error(err);
    return errorJson(c, "internal-server-error", 500);
  }
});

/**
 * DELETE /api/questions/:id
 * 問題削除
 */
export const DELETE = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  try {
    const questionId = Number(c.req.param("id"));
    if (Number.isNaN(questionId)) return errorJson(c, "invalid-id", 400);

    const db = await getDb();

    // ---- 存在確認 ----
    const exists = await db
      .select({ id: questions.id })
      .from(questions)
      .where(eq(questions.id, questionId))
      .get();
    if (!exists) return errorJson(c, "not-found", 404);

    // ---- 子 → 親の順で削除 ----
    // D1 は BEGIN で始まるトランザクションを受け付けない（drizzle の transaction() は BEGIN を送る）。
    // batch() は 1 回のやり取りで全文を原子的に実行する
    await db.batch([
      db.delete(choices).where(eq(choices.questionId, questionId)),
      db.delete(questions).where(eq(questions.id, questionId)),
    ]);

    return c.json({ ok: true });
  } catch (err) {
    console.error(err);
    return errorJson(c, "internal-server-error", 500);
  }
});
