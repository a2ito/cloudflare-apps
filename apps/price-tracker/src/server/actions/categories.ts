import { eq } from "drizzle-orm";
import { z } from "zod";
import { fail, succeed, type ActionResult } from "@/lib/action-result";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { isUniqueViolation } from "@/lib/errors";
import { idFromForm, parseForm } from "@/lib/form";

const nameSchema = z
  .string()
  .trim()
  .min(1, "カテゴリ名を入力してください")
  .max(50);

export async function createCategory(
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(z.object({ name: nameSchema }), formData);
  if (!parsed.ok) return fail(parsed.error);

  const db = await getDb();
  try {
    await db.insert(categories).values({ name: parsed.data.name });
  } catch (e) {
    if (isUniqueViolation(e))
      return fail(`「${parsed.data.name}」は既に存在します`);
    throw e;
  }
  return succeed();
}

export async function renameCategory(
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(
    z.object({ id: idFromForm, name: nameSchema }),
    formData,
  );
  if (!parsed.ok) return fail(parsed.error);

  const db = await getDb();
  try {
    await db
      .update(categories)
      .set({ name: parsed.data.name })
      .where(eq(categories.id, parsed.data.id));
  } catch (e) {
    if (isUniqueViolation(e))
      return fail(`「${parsed.data.name}」は既に存在します`);
    throw e;
  }
  return succeed();
}

export async function deleteCategory(
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(z.object({ id: idFromForm }), formData);
  if (!parsed.ok) return fail(parsed.error);

  const db = await getDb();
  // products.category_id は ON DELETE SET NULL なので商品は残る
  await db.delete(categories).where(eq(categories.id, parsed.data.id));
  return succeed();
}
