import { defineHandler } from "void";
import { getEnv } from "@/lib/cloudflare";
import { imageObjectKey } from "@/lib/images";
import { requireUser } from "@/server/session";

/**
 * 開発用の画像配信。本番は R2 のカスタムドメインから CDN が直に返すため、この経路は
 * 使われない（src/lib/image-url.ts の imageUrl を参照）。手元では Miniflare のローカル
 * R2 に入った画像をカスタムドメインから取れないので、その代わりにここが受ける。
 *
 * 未ログインは、ログイン画面へのリダイレクトではなく 401 で断る（旧版と同じ応答。
 * ミドルウェアが /api/ 配下をそう扱うが、ここでもう一度確かめる）。
 */
export const GET = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.text("Unauthorized", 401);

  const objectKey = imageObjectKey(new URL(c.req.url).pathname);
  if (objectKey === null) return c.text("Not Found", 404);

  const env = await getEnv();
  const object = await env.IMAGES_BUCKET.get(objectKey);
  if (!object) return c.text("Not Found", 404);

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "private, max-age=86400");
  return new Response(object.body, { headers });
});
