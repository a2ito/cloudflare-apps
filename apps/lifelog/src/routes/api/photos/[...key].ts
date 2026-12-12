import { defineHandler } from "void";
import { getDb } from "@/db";
import { getOwnedPhotoByKey } from "@/db/queries";
import { getEnv } from "@/lib/cloudflare";
import { PHOTO_KEY_PREFIX } from "@/lib/photos";
import { requireUser } from "@/server/session";

/**
 * 日記の写真を返す。R2 を公開せず、ここで持ち主かどうかを確かめる
 * （src/lib/photos.ts の photoUrl を参照）。
 */
export const GET = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.text("Unauthorized", 401);

  const objectKey = c.req.param("key");
  // バケット内の想定外のパスは辿らせない
  if (!objectKey?.startsWith(PHOTO_KEY_PREFIX)) return c.text("Not Found", 404);

  // 他人の写真は、あるかどうかも知らせないよう 404 にそろえる
  const photo = await getOwnedPhotoByKey(await getDb(), user.id, objectKey);
  if (!photo) return c.text("Not Found", 404);

  const env = await getEnv();
  const object = await env.PHOTOS_BUCKET.get(objectKey);
  if (!object) return c.text("Not Found", 404);

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  // キーは UUID で中身は入れ替わらないので長く持たせてよい。ただし共有キャッシュには載せない
  headers.set("cache-control", "private, max-age=31536000, immutable");
  // 保存できるのは画像だけ（validatePhotos）。それでも中身を画像以外として読み替えさせない
  headers.set("x-content-type-options", "nosniff");
  return new Response(object.body, { headers });
});
