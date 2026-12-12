import { useId } from "react";
import {
  ATTACHMENT_ACCEPT,
  formatBytes,
  MAX_ATTACHMENT_BYTES,
  MAX_FILES_PER_UPLOAD,
  MAX_UPLOAD_TOTAL_BYTES,
} from "@/lib/attachment-limits";

/**
 * 添付を選ぶ欄。選んだファイルは親（useForm の状態）が持つ。
 * 大きすぎるものはここで外して知らせる（送ってから断られると、ほかの入力ごとやり直しになるため）。
 * 形式は accept で絞るが、最終的にはサーバが中身で確かめる。
 */
export function FilePicker({
  files,
  onChange,
  onReject,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  onReject: (message: string | null) => void;
}) {
  const inputId = useId();

  const add = (selected: File[]) => {
    const tooLarge = selected.filter((f) => f.size > MAX_ATTACHMENT_BYTES);
    const accepted = [
      ...files,
      ...selected.filter((f) => f.size <= MAX_ATTACHMENT_BYTES),
    ];
    // 件数と合計サイズの両方に収まるところまで残す（サーバの checkUpload と同じ上限）
    let total = 0;
    const kept = accepted.slice(0, MAX_FILES_PER_UPLOAD).filter((f) => {
      total += f.size;
      return total <= MAX_UPLOAD_TOTAL_BYTES;
    });
    const messages = [
      ...tooLarge.map(
        (f) =>
          `${f.name} は ${formatBytes(MAX_ATTACHMENT_BYTES)} を超えるので外しました`,
      ),
      ...(accepted.length > kept.length
        ? [
            `一度に付けられるのは ${MAX_FILES_PER_UPLOAD} 件・合計 ${formatBytes(MAX_UPLOAD_TOTAL_BYTES)} までです`,
          ]
        : []),
    ];
    onReject(messages.length > 0 ? messages.join(" / ") : null);
    onChange(kept);
  };

  return (
    <div className="space-y-2">
      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="flex items-center gap-2 rounded-lg bg-zinc-100 px-3 py-2 text-sm dark:bg-zinc-900"
            >
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="shrink-0 text-xs text-zinc-500">
                {formatBytes(file.size)}
              </span>
              <button
                type="button"
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                aria-label={`${file.name} を外す`}
                className="flex h-8 w-8 shrink-0 items-center justify-center text-zinc-500"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <label
        htmlFor={inputId}
        className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-400 px-3 text-sm text-zinc-600 dark:border-zinc-600 dark:text-zinc-300"
      >
        📎 ファイルを選ぶ（画像・PDF、{formatBytes(MAX_ATTACHMENT_BYTES)} まで）
      </label>
      <input
        id={inputId}
        type="file"
        accept={ATTACHMENT_ACCEPT}
        multiple
        className="sr-only"
        onChange={(e) => {
          add([...(e.currentTarget.files ?? [])]);
          // 同じファイルを選び直しても onChange が来るように、選択状態は捨てる
          e.currentTarget.value = "";
        }}
      />
    </div>
  );
}
