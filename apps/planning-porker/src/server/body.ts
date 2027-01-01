/**
 * 本文を maxBytes まで読んで文字列にする。超えていたら null。
 * Content-Length は付けずに送れるので当てにせず、読みながら数えて、超えた時点で受け取りをやめる。
 */
export async function readTextWithin(
  request: Request,
  maxBytes: number,
): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** JSON として読めなければ undefined（入力の検証で断る） */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
