/**
 * 添付の受け入れ条件。画面（選んだときの確認）とサーバ（保存前の検証）の両方で使うため、
 * Cloudflare の env に触れないここに置く。
 */

/** 1 ファイルの上限 */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/** 1 回の送信で付けられる数。Worker のメモリに全部載せてから R2 へ送るので抑える */
export const MAX_FILES_PER_UPLOAD = 5;

/**
 * 1 回の送信の合計。multipart を読んだ分と arrayBuffer の分が同時にメモリに載るので、
 * Worker のメモリ（128MB）に収まるよう 10MB × 5 件より小さく抑える
 */
export const MAX_UPLOAD_TOTAL_BYTES = 25 * 1024 * 1024;

/** 1 件の todo に付けられる数 */
export const MAX_ATTACHMENTS_PER_TODO = 20;

/** 保存できる形式。サーバは申告の MIME ではなく中身の先頭で判定する（src/lib/attachment.ts） */
export const ATTACHMENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
] as const;
export type AttachmentType = (typeof ATTACHMENT_TYPES)[number];

/** <input type="file"> の accept */
export const ATTACHMENT_ACCEPT = ATTACHMENT_TYPES.join(",");

export function isImageType(type: string): boolean {
  return type.startsWith("image/");
}

/** 人が読めるサイズ表記 */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}
