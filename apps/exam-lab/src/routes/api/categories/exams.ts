import { defineHandler } from "void";
import { getDb } from "@/db";
import { exams } from "@/db/schema";
import { requireApiUser } from "@/server/api";

/** 資格（試験）の一覧。カテゴリ管理画面の最初の選択肢 */
export const GET = defineHandler(async (c) => {
  const user = await requireApiUser(c);
  if (user instanceof Response) return user;

  const items = await (await getDb()).select().from(exams);
  return c.json({ items });
});
