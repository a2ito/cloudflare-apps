import { getDb } from "@/db";
import { readPhotoFiles } from "@/lib/entry-input";
import { saveEntry } from "@/server/entries";
import { type HandlerContext, requireUser } from "@/server/session";

/**
 * 日記の保存アクション（新規・編集で共通）。成功したら詳細画面へ進む。
 * ログインはミドルウェアも見ているが、日記を書き換える操作なので、ここでももう一度確かめる。
 * 入力の誤りは 422 で返す。画面（form.error）はこのメッセージをそのまま出す。
 */
export async function handleSaveEntry(
  c: HandlerContext,
  existingId: number | null,
  body: { happenedAt: string; body: string; photos?: unknown },
): Promise<Response> {
  const user = await requireUser(c);
  if (!user) return c.text("Unauthorized", 401);

  const saved = await saveEntry(
    await getDb(),
    user.id,
    existingId,
    body,
    readPhotoFiles(body.photos),
  );
  if (!saved.ok) return c.text(saved.error, 422);
  return c.redirect(`/entries/${saved.data.id}`);
}
