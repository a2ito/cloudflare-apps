import type { Db } from "@/db";
import { addAttachments, type NewAttachment } from "@/db/queries";
import {
  attachmentKey,
  checkUpload,
  sanitizeFileName,
  sniffContentType,
} from "@/lib/attachment";
import type { AttachmentType } from "@/lib/attachment-limits";
import { getEnv } from "@/lib/cloudflare";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/** 中身を読んで形式を確かめたファイル。まだどこにも書いていない */
export type PreparedUpload = {
  bytes: ArrayBuffer;
  type: AttachmentType;
  fileName: string;
};

/**
 * 送られたファイルを確かめる。R2 にも D1 にも書く前に全部確かめるので、
 * 1 つでも駄目なら何も保存されない（新規作成で、添付だけ失敗して todo が 2 件できるのを防ぐ）。
 */
export async function prepareUploads(
  files: readonly File[],
  existingCount: number,
): Promise<Result<PreparedUpload[]>> {
  const error = checkUpload(files, existingCount);
  if (error) return { ok: false, error };
  const prepared: PreparedUpload[] = [];
  for (const file of files) {
    const bytes = await file.arrayBuffer();
    const type = sniffContentType(
      new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength)),
    );
    if (!type)
      return {
        ok: false,
        error: `${file.name} は添付できない形式です（画像か PDF のみ）`,
      };
    prepared.push({ bytes, type, fileName: sanitizeFileName(file.name, type) });
  }
  return { ok: true, data: prepared };
}

/**
 * R2 に置いてから D1 に行を足す。D1 で失敗したら、置いた実体を消して投げ直す（行の無い実体を残さない）。
 * 呼ぶ前に todo が持ち主のものか確かめておくこと。
 */
export async function storeUploads(
  db: Db,
  todoId: number,
  uploads: readonly PreparedUpload[],
): Promise<void> {
  if (uploads.length === 0) return;
  const bucket = (await getEnv()).ATTACHMENTS_BUCKET;
  const rows: NewAttachment[] = [];
  try {
    for (const upload of uploads) {
      const key = attachmentKey(todoId, upload.type);
      await bucket.put(key, upload.bytes, {
        httpMetadata: { contentType: upload.type },
      });
      rows.push({
        r2Key: key,
        fileName: upload.fileName,
        contentType: upload.type,
        size: upload.bytes.byteLength,
      });
    }
    await addAttachments(db, todoId, rows);
  } catch (error) {
    await deleteObjects(rows.map((r) => r.r2Key));
    throw error;
  }
}

/**
 * R2 の実体を消す。行を消したあとに呼ぶ（実体が残っても見えないが、行だけ残ると壊れた添付が見える）。
 * 行はもう消えているので、ここで失敗しても操作は失敗にせず、残ったキーをログに出す
 * （バケットは非公開なので漏れはしない。容量が気になったらログのキーで消す）。
 */
export async function deleteObjects(keys: readonly string[]): Promise<void> {
  if (keys.length === 0) return;
  try {
    await (await getEnv()).ATTACHMENTS_BUCKET.delete([...keys]);
  } catch (error) {
    console.error("添付の実体を R2 から消せませんでした", { keys, error });
  }
}
