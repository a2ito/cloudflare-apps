/**
 * 本文とコメントの中の URL をリンクにするための分割。
 *
 * 本文は Markdown にせず、文字のまま出す（HTML として解釈しないので、書いた内容でスクリプトが動くことはない）。
 * URL だけは、モバイルで長押しして選ばなくても開けるようにリンクにする。
 */

export type TextPart =
  { type: "text"; text: string } | { type: "url"; url: string };

// 文末の句読点や閉じ括弧は URL に含めない（「https://example.com）」の「）」など）
const URL_PATTERN =
  /https?:\/\/[^\s<>"'（）「」、。]+[^\s<>"'（）「」、。.,;:!?)\]]/g;

export function splitUrls(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index;
    if (start > last)
      parts.push({ type: "text", text: text.slice(last, start) });
    parts.push({ type: "url", url: match[0] });
    last = start + match[0].length;
  }
  if (last < text.length) parts.push({ type: "text", text: text.slice(last) });
  return parts;
}
