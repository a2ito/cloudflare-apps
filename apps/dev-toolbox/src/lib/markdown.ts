import DOMPurify from "dompurify";
import { marked } from "marked";

/**
 * Markdown を、画面に差し込んでよい HTML にする。
 * marked は本文に書かれた HTML や javascript: のリンクをそのまま通す。貼られるのは他人が書いた
 * 文章のこともあり、同じオリジンに JWT や鍵を扱う道具があるので、必ず無害化してから返す。
 * サーバー（SSR）には DOM が無く無害化できないので、空を返す（本文はブラウザで読み込む）。
 */
export function renderMarkdown(text: string): string {
  if (!DOMPurify.isSupported) return "";
  return DOMPurify.sanitize(marked.parse(text, { async: false }), {
    USE_PROFILES: { html: true },
    // スクリプトが無くても、画面を覆う偽のログイン欄は作れる。見た目の指定（Tailwind の class を含む）と
    // フォームの部品を落とす。input だけはタスクリストのチェックボックスに要るので残す
    FORBID_TAGS: ["style", "form", "button", "textarea", "select", "dialog"],
    FORBID_ATTR: ["style", "class"],
  });
}
