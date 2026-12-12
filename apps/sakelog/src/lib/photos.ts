import { getEnv, readEnvString } from "./cloudflare";
import {
  isAllowedPhotoType,
  MAX_PHOTO_BYTES,
  MAX_PHOTOS_PER_DRINK,
} from "./photo-limits";

const CACHE_CONTROL = "public, max-age=31536000, immutable";

/** 写真の置き場所。/api/photos はこの接頭辞の外を辿らせない */
export const PHOTO_KEY_PREFIX = "drinks/";

export const PHOTO_LIMITS = {
  maxBytes: MAX_PHOTO_BYTES,
  maxCount: MAX_PHOTOS_PER_DRINK,
} as const;

function extensionFor(type: string): string {
  switch (type) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "jpg";
  }
}

export type StoredPhoto = { key: string; contentType: string };

/** 中身の無い file input（何も選ばずに送信したとき）を除く */
export function nonEmptyFiles(files: readonly File[]): File[] {
  return files.filter((f) => f && f.size > 0);
}

/**
 * 保存してよい写真か。記録を書き込む前に確かめるため、R2 に触れずに判定する
 * （写真が駄目なのに記録だけ保存されると、送り直したときに同じ記録が 2 件になる）。
 */
export function validatePhotos(files: readonly File[]): string | null {
  if (files.length > MAX_PHOTOS_PER_DRINK)
    return `写真は一度に ${MAX_PHOTOS_PER_DRINK} 枚までです`;
  for (const file of files) {
    if (!isAllowedPhotoType(file.type))
      return `対応していない画像形式です: ${file.type || "不明"}`;
    if (file.size > MAX_PHOTO_BYTES)
      return "画像サイズは 5MB 以下にしてください";
  }
  return null;
}

/** 写真を R2 に保存してキーを返す。呼ぶ前に validatePhotos で確かめておくこと */
export async function storePhotos(
  files: readonly File[],
  drinkId: number,
): Promise<StoredPhoto[]> {
  if (files.length === 0) return [];
  const env = await getEnv();
  const stored: StoredPhoto[] = [];
  for (const file of files) {
    const key = `${PHOTO_KEY_PREFIX}${drinkId}/${crypto.randomUUID()}.${extensionFor(file.type)}`;
    await env.PHOTOS_BUCKET.put(key, await file.arrayBuffer(), {
      // キーは UUID で、同じキーの中身が入れ替わることはない。CDN とブラウザに
      // 恒久的にキャッシュさせてよい。
      httpMetadata: { contentType: file.type, cacheControl: CACHE_CONTROL },
    });
    stored.push({ key, contentType: file.type });
  }
  return stored;
}

export async function deletePhotos(keys: readonly string[]): Promise<void> {
  if (keys.length === 0) return;
  const env = await getEnv();
  await env.PHOTOS_BUCKET.delete([...keys]);
}

/**
 * 写真の配信 URL。基底 URL があれば R2 のカスタムドメインを直に指すので Worker を経由しない。
 *
 * /api/photos 経由だと写真 1 枚につき Worker が 1 回起動し、そのすべて
 * で better-auth のセッション復号が走る。CDN から直に返せば Worker は起動しない。
 *
 * 引き換えに、写真は URL を知っていれば認証なしで取得できる。キーが UUID v4 で
 * 推測できないことに依存している。バケットの一覧は公開されないため列挙もできない。
 * 記録の中身は D1 にあり、今まで通り認証の内側にある。
 *
 * 基底 URL が無いときは /api/photos へ落とす。手元では写真が Miniflare のローカル
 * R2 に入り、カスタムドメインからは取れないためこの経路が要る。本番でも渡し忘れた
 * ときは CPU 削減が効かないだけで写真は出る。
 */
export function photoUrl(base: string | undefined, key: string): string {
  if (base) return `${base.replace(/\/+$/, "")}/${key}`;
  return `/api/photos/${key}`;
}

/** 写真の配信の基底 URL（Worker の var PHOTOS_BASE_URL。void.config.ts が Build variable から入れる） */
export async function getPhotoBaseUrl(): Promise<string | undefined> {
  return readEnvString(await getEnv(), "PHOTOS_BASE_URL");
}
