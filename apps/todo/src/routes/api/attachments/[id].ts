import { defineHandler } from "void";
import { getDb } from "@/db";
import { getAttachment } from "@/db/queries";
import { contentDisposition } from "@/lib/attachment";
import { isImageType } from "@/lib/attachment-limits";
import { getEnv } from "@/lib/cloudflare";
import { parseRouteId } from "@/lib/todo-input";
import { requireUser } from "@/server/session";

/**
 * 添付を返す。仕事の資料が入りうるので公開ドメインには置かず、毎回ログインと持ち主を確かめてから R2 から読む。
 * /api/attachments はログインのガードの内側（src/server/guard.ts）。ここでも確かめ直す。
 */
export const GET = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.text("Unauthorized", 401);
  const id = parseRouteId(c.req.param("id"));
  if (id === null) return c.text("Not Found", 404);

  const attachment = await getAttachment(await getDb(), user.id, id);
  if (!attachment) return c.text("Not Found", 404);

  const env = await getEnv();
  const object = await env.ATTACHMENTS_BUCKET.get(attachment.r2Key, {
    onlyIf: c.req.raw.headers,
  });
  if (!object) return c.text("Not Found", 404);

  const headers = new Headers({
    // 形式は保存時に中身から決めたもの。R2 のメタデータや送り手の申告は使わない
    "content-type": attachment.contentType,
    "content-disposition": contentDisposition(attachment.fileName, true),
    etag: object.httpEtag,
    // 確かめずに使い回させると、ログアウトした後もブラウザに残った添付が見られる。
    // 毎回ここを通して持ち主かどうかを確かめ、変わっていなければ 304 で済ませる
    "cache-control": "private, no-cache",
    "x-content-type-options": "nosniff",
  });
  // 画像を直に開いたときも、ページとしては何も動かさない（PDF は Chrome のビューアが動かなくなるので付けない）
  if (isImageType(attachment.contentType))
    headers.set(
      "content-security-policy",
      "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    );

  // onlyIf の条件に合わなかった（If-None-Match が一致した）ときは本文が無い
  if (!("body" in object)) return new Response(null, { status: 304, headers });
  return new Response(object.body, { headers });
});
