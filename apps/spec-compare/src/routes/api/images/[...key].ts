import { defineHandler } from "void";
import { getEnv } from "@/lib/cloudflare";
import { requireUser } from "@/server/session";

/**
 * 開発用の画像配信。本番は R2 のカスタムドメインから CDN が直に返すため、この経路は
 * 使われない（src/lib/image-url.ts の imageUrl を参照）。手元では Miniflare のローカル
 * R2 に入った画像をカスタムドメインから取れないので、その代わりにここが受ける。
 * 未ログインは、旧版と同じく 401（ミドルウェアが先に断る。ここでも確かめる）。
 */
export const GET = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.text("Unauthorized", 401);

  const objectKey = c.req.param("key");
  if (!objectKey?.startsWith("products/")) return c.text("Not Found", 404);

  const env = await getEnv();
  const object = await env.IMAGES_BUCKET.get(objectKey);
  if (!object) return c.text("Not Found", 404);

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "private, max-age=86400");
  // 保存できるのは画像だけ（storeImage）。それでも中身を画像以外として読み替えさせない
  headers.set("x-content-type-options", "nosniff");
  return new Response(object.body, { headers });
});
