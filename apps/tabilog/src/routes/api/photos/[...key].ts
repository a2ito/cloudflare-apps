import { defineHandler } from "void";
import { getEnv } from "@/lib/cloudflare";
import { PHOTO_KEY_PREFIX } from "@/lib/photos";
import { requireUser } from "@/server/session";

/**
 * 写真を返す。本番は R2 のカスタムドメインから CDN が直に返すため、この経路は使われない
 * （src/lib/photos.ts の photoUrl を参照）。基底 URL を渡し忘れたときと、手元では Miniflare の
 * ローカル R2 に入った写真をカスタムドメインから取れないので、その代わりにここが受ける。
 */
export const GET = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.text("Unauthorized", 401);

  const objectKey = c.req.param("key");
  // バケット内の想定外のパスは辿らせない
  if (!objectKey?.startsWith(PHOTO_KEY_PREFIX)) return c.text("Not Found", 404);

  const env = await getEnv();
  const object = await env.PHOTOS_BUCKET.get(objectKey);
  if (!object) return c.text("Not Found", 404);

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "private, max-age=86400");
  // 保存できるのは画像だけ（validatePhotos）。それでも中身を画像以外として読み替えさせない
  headers.set("x-content-type-options", "nosniff");
  return new Response(object.body, { headers });
});
