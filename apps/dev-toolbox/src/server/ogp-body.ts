/**
 * 取得先の本文を、先頭から maxBytes までだけ読む。
 * 取得先は利用者が選べるので、終わらない・巨大な本文でメモリを使い切られないようにする。
 * OGP のタグは head にあるので、先頭だけで足りる（上限は呼ぶ側が決める）。
 */
export async function readTextPrefix(
  response: Response,
  maxBytes: number,
): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let remaining = maxBytes;
  while (remaining > 0) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    const chunk = value.subarray(0, remaining);
    remaining -= chunk.byteLength;
    text += decoder.decode(chunk, { stream: true });
  }
  await reader.cancel();
  return text;
}
