import {
  type AttachmentType,
  formatBytes,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_TODO,
  MAX_FILES_PER_UPLOAD,
  MAX_UPLOAD_TOTAL_BYTES,
} from "@/lib/attachment-limits";

/**
 * 中身の先頭のバイト列から形式を決める。送り手の申告（File.type）は信じない。
 * 申告どおりに配ると、画像と言って HTML を置かれたときにブラウザが HTML として開きうるため。
 */
export function sniffContentType(head: Uint8Array): AttachmentType | null {
  const starts = (...bytes: number[]) => bytes.every((b, i) => head[i] === b);
  const ascii = (offset: number, text: string) =>
    [...text].every((ch, i) => head[offset + i] === ch.charCodeAt(0));

  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))
    return "image/png";
  if (ascii(0, "GIF87a") || ascii(0, "GIF89a")) return "image/gif";
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  if (ascii(0, "%PDF-")) return "application/pdf";
  return null;
}

const EXTENSIONS: Record<AttachmentType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

/** R2 のキー。推測されないよう UUID にし、todo の ID を含めてバケットを見たときに辿れるようにする */
export function attachmentKey(
  todoId: number,
  type: AttachmentType,
  uuid: string = crypto.randomUUID(),
): string {
  return `todos/${todoId}/${uuid}.${EXTENSIONS[type]}`;
}

/** 保存する名前。パスや制御文字を落とし、長すぎる名前は拡張子を残して切る */
export function sanitizeFileName(name: string, type: AttachmentType): string {
  const base =
    (name.split(/[\\/]/).pop() ?? "")
      .replace(/[\u0000-\u001f\u007f"]/g, "")
      .trim() || `attachment.${EXTENSIONS[type]}`;
  if (base.length <= 120) return base;
  const dot = base.lastIndexOf(".");
  const ext = dot > 0 && base.length - dot <= 10 ? base.slice(dot) : "";
  return base.slice(0, 120 - ext.length) + ext;
}

/**
 * Content-Disposition。日本語の名前は filename* で渡し、古い実装向けの filename には ASCII だけを残す。
 */
export function contentDisposition(fileName: string, inline: boolean): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

/** R2 に触れる前に確かめられること（数とサイズ）。形式は中身を読んでから見る */
export function checkUpload(
  files: readonly File[],
  existingCount: number,
): string | null {
  if (files.length > MAX_FILES_PER_UPLOAD)
    return `添付は一度に ${MAX_FILES_PER_UPLOAD} 件までです`;
  if (existingCount + files.length > MAX_ATTACHMENTS_PER_TODO)
    return `添付は 1 件の todo に ${MAX_ATTACHMENTS_PER_TODO} 件までです`;
  if (files.reduce((sum, f) => sum + f.size, 0) > MAX_UPLOAD_TOTAL_BYTES)
    return `一度に送れる添付は合計 ${formatBytes(MAX_UPLOAD_TOTAL_BYTES)} までです`;
  for (const file of files) {
    if (file.size > MAX_ATTACHMENT_BYTES)
      return `${file.name} は大きすぎます（${formatBytes(MAX_ATTACHMENT_BYTES)} まで）`;
  }
  return null;
}
